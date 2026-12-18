import crypto from 'node:crypto';
import {
  getOmniverseSetting,
  initOmniverseDatabase,
  logOmniverseAudit,
  omniverseDb,
  setOmniverseSetting,
  type OmniverseAgentKey,
} from '../db/omniverseDb.ts';
import {
  addOrUpdateProspect,
  advanceProspectStage,
  approveAndSendOmniverseCampaign,
  isEmailSuppressed,
  prepareSellerInvitationCampaign,
} from '../acquisition/acquisitionAndEmailService.ts';
import { computeOmniverseAnalyticsSnapshot } from '../analytics/omniverseAnalyticsService.ts';
import { reconcileUnmetBuyerLeads, syncOpenMarketplaceInquiriesReadOnly } from '../crm/buyerMatchingService.ts';
import {
  inspectDemandGapsReadOnly,
  inspectMarketplaceCategoryGapsReadOnly,
  prepareBilingualListingDrafts,
  runSafeAiGatewayCall,
  scoutPublicProductUrl,
  stageDiscoveredProduct,
} from '../discovery/productDiscoveryService.ts';
import { createZeroDollarRevenueProposal, getOmniverseRevenueSummary } from '../revenue/zeroDollarRevenueEngine.ts';
import { isSafeExternalHttpUrl } from '../security/omniverseSecurity.ts';
import { addOrUpdateSupplier } from '../suppliers/supplierNetworkService.ts';

export interface OmniverseTaskRow {
  id: number;
  task_uid: string;
  dedupe_key: string | null;
  agent_key: OmniverseAgentKey;
  task_type: string;
  title: string;
  priority: number;
  status: string;
  payload_json: string;
  checkpoint_json: string;
  result_json: string;
  error_message: string | null;
  retry_count: number;
  max_retries: number;
  requires_approval: number;
  approval_status: string;
  approved_by: string | null;
  scheduled_for: string;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export function saveTaskCheckpoint(taskId: number, step: string, state: Record<string, unknown>): void {
  omniverseDb
    .prepare(
      `UPDATE omniverse_tasks
       SET checkpoint_json = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(JSON.stringify({ step, ...state, checkpointedAt: new Date().toISOString() }), taskId);
}

function enqueueFollowUpTaskSafe(
  agentKey: OmniverseAgentKey,
  taskType: string,
  title: string,
  dedupeBucket: string,
  priority = 3,
  payload: Record<string, unknown> = {}
): boolean {
  const dedupeKey = `auto_${agentKey}_${taskType}_${dedupeBucket}`;
  const existing = omniverseDb
    .prepare(
      `SELECT id FROM omniverse_tasks
       WHERE dedupe_key = ? AND status IN ('queued', 'running', 'retry_wait', 'awaiting_approval')`
    )
    .get(dedupeKey);
  if (existing) return false;

  const uid = `OMN-TSK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const res = omniverseDb
    .prepare(
      `INSERT OR IGNORE INTO omniverse_tasks (
        task_uid, dedupe_key, agent_key, task_type, title, priority, payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(uid, dedupeKey, agentKey, taskType, title.slice(0, 180), priority, JSON.stringify(payload));
  return res.changes > 0;
}

/**
 * Executes a single queued Omniverse agent task with checkpointing,
 * end-to-end automated pipeline chaining, zero inventory fabrication, and strict approval gating.
 */
export async function executeOmniverseAgentTask(task: OmniverseTaskRow): Promise<{
  outcome: 'completed' | 'awaiting_approval';
  result: Record<string, unknown>;
}> {
  initOmniverseDatabase();
  let payload: Record<string, unknown> = {};
  let checkpoint: Record<string, unknown> = {};
  try {
    payload = JSON.parse(task.payload_json || '{}');
  } catch {
    payload = {};
  }
  try {
    checkpoint = JSON.parse(task.checkpoint_json || '{}');
  } catch {
    checkpoint = {};
  }

  // Test hook for controlled failure recovery / dead-letter testing
  if (payload.simulateFailure === true) {
    throw new Error(String(payload.failureMessage || 'Simulated transient execution failure'));
  }

  const agentKey = task.agent_key;
  const hourBucket = new Date().toISOString().slice(0, 13);
  const autoGrounded = getOmniverseSetting('auto_grounded_discovery', '1') === '1';
  let result: Record<string, unknown> = {};

  switch (agentKey) {
    case 'product_discovery_agent': {
      const targetUrl = String(payload.targetUrl || '').trim();
      if (targetUrl) {
        saveTaskCheckpoint(task.id, 'fetching_public_url', { targetUrl });
        const scouted = await scoutPublicProductUrl(
          targetUrl,
          String(payload.categorySlug || 'electronics-gadgets'),
          'product_discovery_agent'
        );
        if (scouted.ok && !scouted.duplicate) {
          enqueueFollowUpTaskSafe(
            'listing_preparation_agent',
            'prepare_bilingual_listings',
            'Prepare bilingual English/Amharic copy for newly scouted product',
            hourBucket,
            3,
            { limit: 5 }
          );
        }
        result = { mode: 'public_url_scout', ...scouted };
      } else {
        saveTaskCheckpoint(task.id, 'scanning_demand_and_category_gaps', {});
        const gaps = inspectDemandGapsReadOnly();
        const catGaps = inspectMarketplaceCategoryGapsReadOnly();
        let groundedFindingsCount = 0;
        const apiKey = (process.env.GEMINI_API_KEY || '').trim();
        const shouldRunGrounded = Boolean(apiKey) && (payload.enableGroundedSearch === true || autoGrounded);
        const searchTopic = gaps[0]?.query || catGaps[0]?.name_en || '';

        if (shouldRunGrounded && searchTopic) {
          saveTaskCheckpoint(task.id, 'running_grounded_product_discovery', { searchTopic });
          const aiRes = await runSafeAiGatewayCall({
            agentKey,
            taskUid: task.task_uid,
            useGoogleSearch: true,
            prompt: `Search for verifiable public e-commerce product listings matching "${searchTopic}" relevant to Ethiopian or international buyers. Return ONLY valid JSON array of max 3 objects: [{"title":"...","sourceName":"...","sourceUrl":"https://...","categorySlug":"${catGaps[0]?.slug || 'general'}","currency":"USD","listedPrice":null}]. Only include real HTTPS URLs returned from search results. Never invent URLs or prices.`,
          });
          if (aiRes.ok && aiRes.text) {
            try {
              const cleaned = aiRes.text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
              const arr = JSON.parse(cleaned) as Array<Record<string, unknown>>;
              if (Array.isArray(arr)) {
                for (const item of arr.slice(0, 3)) {
                  if (
                    typeof item.title === 'string' &&
                    typeof item.sourceUrl === 'string' &&
                    isSafeExternalHttpUrl(item.sourceUrl)
                  ) {
                    try {
                      const staged = stageDiscoveredProduct({
                        title: item.title,
                        categorySlug: String(item.categorySlug || catGaps[0]?.slug || 'general'),
                        sourceName: String(item.sourceName || 'Verified Web Search'),
                        sourceUrl: item.sourceUrl,
                        listedPrice: typeof item.listedPrice === 'number' ? item.listedPrice : null,
                        currency: String(item.currency || 'USD'),
                        availabilityStatus: 'search_grounded_pending_check',
                      });
                      if (staged.inserted) groundedFindingsCount += 1;
                    } catch {
                      // skip invalid URLs cleanly
                    }
                  }
                }
              }
            } catch {
              // ignore non-JSON outputs cleanly
            }
          }
        }

        if (groundedFindingsCount > 0) {
          enqueueFollowUpTaskSafe(
            'listing_preparation_agent',
            'prepare_bilingual_listings',
            'Generate bilingual listings for newly discovered products',
            hourBucket,
            3,
            { limit: 5 }
          );
        }

        result = {
          mode: 'autonomous_gap_discovery',
          searchTopic: searchTopic || 'none',
          unmetDemandQueries: gaps.slice(0, 5),
          underSuppliedCategories: catGaps.slice(0, 4).map((c) => c.slug),
          groundedFindingsStaged: groundedFindingsCount,
        };
      }
      break;
    }

    case 'listing_preparation_agent': {
      saveTaskCheckpoint(task.id, 'preparing_bilingual_copy', {});
      const prepared = await prepareBilingualListingDrafts(Number(payload.limit || 8));
      result = {
        ...prepared,
        note: 'All prepared listings remain in pending_approval until owner approves.',
      };
      break;
    }

    case 'supplier_research_agent': {
      saveTaskCheckpoint(task.id, 'validating_supplier_input', {});
      if (payload.companyName && payload.contactSource) {
        const res = addOrUpdateSupplier(
          {
            companyName: String(payload.companyName),
            country: String(payload.country || 'Ethiopia'),
            city: String(payload.city || ''),
            specialization: String(payload.specialization || 'General Wholesale'),
            publicEmail: String(payload.publicEmail || ''),
            publicPhone: String(payload.publicPhone || ''),
            websiteUrl: String(payload.websiteUrl || ''),
            contactSource: String(payload.contactSource),
          },
          agentKey
        );
        result = { ...res, mode: 'public_supplier_registered' };
      } else {
        let groundedAdded = 0;
        const apiKey = (process.env.GEMINI_API_KEY || '').trim();
        const catGaps = inspectMarketplaceCategoryGapsReadOnly();
        const topic = catGaps[0]?.name_en || 'Solar power and agricultural equipment';

        if (apiKey && autoGrounded) {
          saveTaskCheckpoint(task.id, 'discovering_public_suppliers', { topic });
          const aiRes = await runSafeAiGatewayCall({
            agentKey,
            taskUid: task.task_uid,
            useGoogleSearch: true,
            prompt: `Search for real, publicly listed wholesale suppliers, manufacturers, or distributors in Ethiopia or exporting to Ethiopia for "${topic}". Return ONLY valid JSON array of max 2 objects: [{"companyName":"...","country":"Ethiopia","city":"Addis Ababa","specialization":"...","websiteUrl":"https://...","contactSource":"https://..."}]. Only include verifiable businesses found in search results; never invent emails or phone numbers.`,
          });
          if (aiRes.ok && aiRes.text) {
            try {
              const cleaned = aiRes.text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
              const arr = JSON.parse(cleaned) as Array<Record<string, unknown>>;
              if (Array.isArray(arr)) {
                for (const item of arr.slice(0, 2)) {
                  if (
                    typeof item.companyName === 'string' &&
                    typeof item.websiteUrl === 'string' &&
                    isSafeExternalHttpUrl(item.websiteUrl)
                  ) {
                    try {
                      const saved = addOrUpdateSupplier(
                        {
                          companyName: item.companyName,
                          country: String(item.country || 'Ethiopia'),
                          city: String(item.city || ''),
                          specialization: String(item.specialization || topic),
                          websiteUrl: item.websiteUrl,
                          contactSource: String(item.contactSource || item.websiteUrl),
                        },
                        agentKey
                      );
                      if (saved.inserted) groundedAdded += 1;
                    } catch {
                      // skip invalid records cleanly
                    }
                  }
                }
              }
            } catch {
              // ignore non-JSON outputs
            }
          }
        }

        if (groundedAdded > 0) {
          enqueueFollowUpTaskSafe(
            'seller_acquisition_agent',
            'sync_suppliers_to_pipeline',
            'Promote newly discovered suppliers into seller acquisition pipeline',
            hourBucket,
            4
          );
        }

        const count = (omniverseDb.prepare('SELECT COUNT(*) as c FROM omniverse_suppliers').get() as { c: number }).c;
        result = {
          mode: 'autonomous_supplier_research',
          groundedSuppliersAdded: groundedAdded,
          trackedSuppliers: count,
        };
      }
      break;
    }

    case 'seller_acquisition_agent': {
      saveTaskCheckpoint(task.id, 'evaluating_prospect_pipeline', {});
      if (payload.companyName && payload.contactSource) {
        const prospect = addOrUpdateProspect(
          {
            companyName: String(payload.companyName),
            industry: String(payload.industry || 'Retail / Wholesale'),
            productCategory: String(payload.productCategory || 'General'),
            country: String(payload.country || 'Ethiopia'),
            city: String(payload.city || 'Addis Ababa'),
            contactEmail: String(payload.contactEmail || ''),
            contactPhone: String(payload.contactPhone || ''),
            websiteUrl: String(payload.websiteUrl || ''),
            contactSource: String(payload.contactSource),
          },
          agentKey
        );
        result = { ...prospect, mode: 'prospect_registered' };
      } else {
        // 1. Sync suppliers with public contact channels into DISCOVERED prospects
        const suppliers = omniverseDb
          .prepare(
            `SELECT company_name, country, city, specialization, public_email, public_phone, website_url, contact_source
             FROM omniverse_suppliers
             WHERE public_email != '' OR website_url != ''
             ORDER BY id DESC LIMIT 20`
          )
          .all() as Array<{
          company_name: string;
          country: string;
          city: string;
          specialization: string;
          public_email: string;
          public_phone: string;
          website_url: string;
          contact_source: string;
        }>;

        let syncedProspects = 0;
        for (const s of suppliers) {
          try {
            const p = addOrUpdateProspect(
              {
                companyName: s.company_name,
                industry: 'Supplier / Wholesale',
                productCategory: s.specialization || 'General',
                country: s.country,
                city: s.city,
                contactEmail: s.public_email,
                contactPhone: s.public_phone,
                websiteUrl: s.website_url,
                contactSource: s.contact_source || 'Omniverse Supplier Network',
              },
              agentKey
            );
            if (p.inserted) syncedProspects += 1;
          } catch {
            // skip invalid
          }
        }

        // 2. Promote DISCOVERED prospects with valid business email to VERIFIED
        const unverifiedWithEmail = omniverseDb
          .prepare(
            `SELECT id FROM omniverse_prospects
             WHERE pipeline_stage = 'DISCOVERED' AND contact_email LIKE '%@%.%'
             LIMIT 10`
          )
          .all() as Array<{ id: number }>;

        let promotedCount = 0;
        for (const row of unverifiedWithEmail) {
          const upd = advanceProspectStage({ id: row.id, stage: 'VERIFIED', actor: agentKey });
          if (upd.ok) promotedCount += 1;
        }

        if (promotedCount > 0) {
          enqueueFollowUpTaskSafe(
            'email_preparation_agent',
            'prepare_verified_invites',
            'Draft seller invitations for verified prospects',
            hourBucket,
            4
          );
        }

        const counts = omniverseDb
          .prepare('SELECT pipeline_stage, COUNT(*) as count FROM omniverse_prospects GROUP BY pipeline_stage')
          .all();
        result = {
          mode: 'autonomous_pipeline_sync',
          syncedProspects,
          promotedToVerified: promotedCount,
          stages: counts,
        };
      }
      break;
    }

    case 'email_preparation_agent': {
      saveTaskCheckpoint(task.id, 'preparing_approved_outreach_draft', {});
      const recipientEmail = String(payload.recipientEmail || '').trim();
      const recipientName = String(payload.recipientName || '').trim();
      if (recipientEmail && recipientName) {
        const draft = await prepareSellerInvitationCampaign({
          prospectId: payload.prospectId ? Number(payload.prospectId) : null,
          recipientEmail,
          recipientName,
          productCategory: String(payload.productCategory || 'Marketplace'),
          baseUrl: String(payload.baseUrl || ''),
          actor: agentKey,
        });
        result = { ...draft };
      } else {
        let preparedDrafts = 0;
        if (getOmniverseSetting('auto_prepare_campaigns', '1') === '1') {
          const eligible = omniverseDb
            .prepare(
              `SELECT p.id, p.company_name, p.contact_email, p.product_category
               FROM omniverse_prospects p
               WHERE p.pipeline_stage = 'VERIFIED'
                 AND p.contact_email LIKE '%@%.%'
                 AND NOT EXISTS (
                   SELECT 1 FROM omniverse_campaigns c
                   WHERE lower(c.recipient_email) = lower(p.contact_email)
                     AND c.created_at >= datetime('now', '-7 days')
                 )
               ORDER BY p.id DESC LIMIT 3`
            )
            .all() as Array<{ id: number; company_name: string; contact_email: string; product_category: string }>;

          for (const p of eligible) {
            if (isEmailSuppressed(p.contact_email)) continue;
            const drafted = await prepareSellerInvitationCampaign({
              prospectId: p.id,
              recipientEmail: p.contact_email,
              recipientName: p.company_name,
              productCategory: p.product_category,
              actor: agentKey,
            });
            if (drafted.ok) preparedDrafts += 1;
          }
        }

        // Only auto-send if owner explicitly opted in AND Gmail/Resend credentials exist
        let autoSent = 0;
        const autoSendEnabled = getOmniverseSetting('auto_send_approved_emails', '0') === '1';
        const hasMailCreds = Boolean(
          (process.env.OMNIVERSE_GMAIL_ACCESS_TOKEN || '').trim() ||
            ((process.env.RESEND_API_KEY || '').trim() && (process.env.EMAIL_FROM || '').trim())
        );

        if (autoSendEnabled && hasMailCreds) {
          const pendingCampaigns = omniverseDb
            .prepare(`SELECT id FROM omniverse_campaigns WHERE status = 'awaiting_approval' ORDER BY id ASC LIMIT 3`)
            .all() as Array<{ id: number }>;
          for (const c of pendingCampaigns) {
            const sent = await approveAndSendOmniverseCampaign({ campaignId: c.id, actor: 'omniverse_auto_sender' });
            if (sent.sent) autoSent += 1;
          }
        }

        const awaiting = (
          omniverseDb.prepare("SELECT COUNT(*) as c FROM omniverse_campaigns WHERE status = 'awaiting_approval'").get() as {
            c: number;
          }
        ).c;

        result = {
          mode: 'autonomous_email_ops',
          preparedDrafts,
          autoSent,
          awaitingApprovalCount: awaiting,
          credentialsReady: hasMailCreds,
        };
      }
      break;
    }

    case 'seo_research_agent': {
      saveTaskCheckpoint(task.id, 'analyzing_search_gaps_and_metadata', {});
      const gaps = inspectDemandGapsReadOnly();
      const catGaps = inspectMarketplaceCategoryGapsReadOnly();

      let upsertedKeywords = 0;
      const upsertSeo = omniverseDb.prepare(`
        INSERT INTO omniverse_seo_opportunities (
          keyword_slug, search_query, demand_count, target_city,
          recommended_title_en, recommended_title_am, content_outline, status
        ) VALUES (?, ?, ?, 'Addis Ababa & Ethiopia', ?, ?, ?, 'proposed')
        ON CONFLICT(keyword_slug) DO UPDATE SET
          demand_count = MAX(omniverse_seo_opportunities.demand_count, excluded.demand_count),
          updated_at = datetime('now')
      `);

      for (const g of gaps.slice(0, 6)) {
        const slug = g.query
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 80);
        if (!slug) continue;
        upsertSeo.run(
          slug,
          g.query,
          g.count,
          `Buy ${g.query} in Ethiopia | Verified Sellers · FINDIT ETHIO`,
          `${g.query} በኢትዮጵያ ይግዙ | የተረጋገጡ ሻጮች · FINDIT ETHIO`,
          `Buyer demand query (${g.count} searches): showcase verified local stock, ETB pricing, and wholesale RFQ options.`
        );
        upsertedKeywords += 1;
      }

      for (const c of catGaps.slice(0, 4)) {
        const slug = `cat-${c.slug}`;
        upsertSeo.run(
          slug,
          c.name_en,
          1,
          `${c.name_en} Suppliers & Prices in Ethiopia | FINDIT ETHIO`,
          `${c.name_am || c.name_en} በኢትዮጵያ | FINDIT ETHIO`,
          `Category expansion opportunity (${c.slug}) identified from marketplace supply audit.`
        );
        upsertedKeywords += 1;
      }

      const missingMeta = (
        omniverseDb
          .prepare("SELECT COUNT(*) as c FROM omniverse_products WHERE seo_title = '' OR description_am = ''")
          .get() as { c: number }
      ).c;

      if (missingMeta > 0) {
        enqueueFollowUpTaskSafe(
          'listing_preparation_agent',
          'prepare_bilingual_listings',
          'Complete missing SEO and Amharic copy for staged products',
          hourBucket,
          3,
          { limit: 8 }
        );
      }

      result = {
        unmetSearchTermsCount: gaps.length,
        seoOpportunitiesUpserted: upsertedKeywords,
        omniverseListingsMissingSeo: missingMeta,
        gscConnected: Boolean((process.env.GOOGLE_SITE_VERIFICATION || '').trim()),
      };
      break;
    }

    case 'buyer_matching_agent': {
      saveTaskCheckpoint(task.id, 'syncing_and_rematching_buyer_leads', {});
      const sync = syncOpenMarketplaceInquiriesReadOnly(20);
      const rematched = reconcileUnmetBuyerLeads(20);
      const totalLeads = (omniverseDb.prepare('SELECT COUNT(*) as c FROM omniverse_leads').get() as { c: number }).c;
      result = {
        newlySyncedInquiries: sync.synced,
        reconciledUnmetLeads: rematched.newlyMatched,
        totalTrackedLeads: totalLeads,
      };
      break;
    }

    case 'revenue_intelligence_agent': {
      saveTaskCheckpoint(task.id, 'auditing_and_staging_revenue_opportunities', {});
      let proposalsStaged = 0;

      if (getOmniverseSetting('auto_stage_revenue_proposals', '1') === '1') {
        // Identify verified/active commercial prospects eligible for Featured Seller onboarding package (projected until paid & verified)
        const eligibleProspects = omniverseDb
          .prepare(
            `SELECT company_name, product_category
             FROM omniverse_prospects
             WHERE pipeline_stage IN ('VERIFIED', 'REPLIED', 'REGISTERED', 'ACTIVE_SELLER')
             ORDER BY id DESC LIMIT 3`
          )
          .all() as Array<{ company_name: string; product_category: string }>;

        for (const p of eligibleProspects) {
          const title = `Featured Seller Placement · ${p.company_name}`;
          const exists = omniverseDb.prepare('SELECT id FROM omniverse_revenue WHERE title = ?').get(title);
          if (!exists) {
            createZeroDollarRevenueProposal({
              streamType: 'featured_seller_service',
              title,
              counterpartyName: p.company_name,
              amountEtb: 1500,
              paymentChannel: 'telebirr_or_cbe_manual',
              notes: `Auto-staged projected offer for ${p.product_category || 'verified catalog'}. Requires owner verification upon actual payment.`,
              actor: agentKey,
            });
            proposalsStaged += 1;
          }
        }
      }

      const rev = getOmniverseRevenueSummary();
      result = {
        proposalsStaged,
        collectedEtb: rev.collectedEtb,
        projectedPendingEtb: rev.projectedPendingEtb,
        operatingCostUsd: rev.operatingCostUsd,
        netCollectedEtb: rev.netCollectedEtb,
        pendingApprovalCount: rev.pendingApprovalCount,
      };
      break;
    }

    case 'business_analytics_agent': {
      saveTaskCheckpoint(task.id, 'computing_omniverse_analytics', {});
      const snap = computeOmniverseAnalyticsSnapshot();
      result = {
        productsTotal: snap.products.total,
        suppliersTotal: snap.suppliers.total,
        prospectsTotal: snap.prospects.total,
        emailsSent: snap.emails.sent_count,
        leadsTotal: snap.leads.total,
        collectedRevenueEtb: snap.revenue.collectedEtb,
      };
      break;
    }

    case 'chief_ai_operations_manager': {
      saveTaskCheckpoint(task.id, 'coordinating_and_reconciling_departments', checkpoint);
      const pendingProducts = (
        omniverseDb.prepare("SELECT COUNT(*) as c FROM omniverse_products WHERE approval_status = 'pending_approval'").get() as {
          c: number;
        }
      ).c;
      const unformattedProducts = (
        omniverseDb
          .prepare("SELECT COUNT(*) as c FROM omniverse_products WHERE description_en = '' OR description_am = '' OR seo_title = ''")
          .get() as { c: number }
      ).c;
      const pendingEmails = (
        omniverseDb.prepare("SELECT COUNT(*) as c FROM omniverse_campaigns WHERE status = 'awaiting_approval'").get() as {
          c: number;
        }
      ).c;
      const verifiedProspectsReady = (
        omniverseDb
          .prepare(
            `SELECT COUNT(*) as c FROM omniverse_prospects p
             WHERE p.pipeline_stage = 'VERIFIED' AND p.contact_email LIKE '%@%.%'
               AND NOT EXISTS (
                 SELECT 1 FROM omniverse_campaigns c
                 WHERE lower(c.recipient_email) = lower(p.contact_email)
                   AND c.created_at >= datetime('now', '-7 days')
               )`
          )
          .get() as { c: number }
      ).c;
      const suppliersReady = (
        omniverseDb
          .prepare("SELECT COUNT(*) as c FROM omniverse_suppliers WHERE public_email != '' OR website_url != ''")
          .get() as { c: number }
      ).c;
      const deadLetterCount = (
        omniverseDb.prepare('SELECT COUNT(*) as c FROM omniverse_dead_letter_queue WHERE resolved = 0').get() as { c: number }
      ).c;
      const pendingRevenue = (
        omniverseDb.prepare("SELECT COUNT(*) as c FROM omniverse_revenue WHERE approval_status = 'pending_owner_approval'").get() as {
          c: number;
        }
      ).c;

      const dispatched: string[] = [];
      if (unformattedProducts > 0) {
        if (
          enqueueFollowUpTaskSafe(
            'listing_preparation_agent',
            'prepare_bilingual_listings',
            'Prepare English/Amharic copy for discovered products',
            hourBucket,
            3,
            { limit: 8 }
          )
        ) {
          dispatched.push('listing_preparation_agent');
        }
      }
      if (suppliersReady > 0) {
        if (
          enqueueFollowUpTaskSafe(
            'seller_acquisition_agent',
            'sync_suppliers_to_pipeline',
            'Advance supplier contacts into acquisition pipeline',
            hourBucket,
            4
          )
        ) {
          dispatched.push('seller_acquisition_agent');
        }
      }
      if (verifiedProspectsReady > 0) {
        if (
          enqueueFollowUpTaskSafe(
            'email_preparation_agent',
            'prepare_verified_invites',
            'Prepare invitation drafts for verified seller prospects',
            hourBucket,
            4
          )
        ) {
          dispatched.push('email_preparation_agent');
        }
      }

      // Auto-record daily reconciliation timestamp once per 24h
      const lastRecon = getOmniverseSetting('last_reconciliation_at', '');
      const needsDailyRecon = !lastRecon || Date.now() - Date.parse(lastRecon) >= 24 * 60 * 60 * 1000;
      if (needsDailyRecon) {
        setOmniverseSetting('last_reconciliation_at', new Date().toISOString());
      }

      result = {
        factoryState: getOmniverseSetting('factory_state', 'running'),
        dispatchedAgents: dispatched,
        autoReconciled: needsDailyRecon,
        pendingOwnerApprovals: {
          products: pendingProducts,
          emailCampaigns: pendingEmails,
          revenueProposals: pendingRevenue,
        },
        unresolvedDeadLetters: deadLetterCount,
        verifiedAt: new Date().toISOString(),
      };
      break;
    }
  }

  omniverseDb
    .prepare(
      `UPDATE omniverse_agents
       SET status = 'idle',
           last_run_at = datetime('now'),
           last_success_at = datetime('now'),
           last_error = NULL,
           total_runs = total_runs + 1,
           successful_runs = successful_runs + 1,
           updated_at = datetime('now')
       WHERE agent_key = ?`
    )
    .run(agentKey);

  logOmniverseAudit({
    actor: agentKey,
    actorRole: 'agent',
    action: `task_executed_${task.task_type}`,
    entityType: 'omniverse_tasks',
    entityId: task.task_uid,
    details: result,
  });

  return {
    outcome: task.requires_approval ? 'awaiting_approval' : 'completed',
    result,
  };
}
