import crypto from 'node:crypto';
import {
  computeCanonicalHash,
  getOmniverseSetting,
  initOmniverseDatabase,
  logOmniverseAudit,
  omniverseDb,
} from '../db/omniverseDb.ts';
import { runSafeAiGatewayCall } from '../discovery/productDiscoveryService.ts';
import { isSafeExternalHttpUrl } from '../security/omniverseSecurity.ts';

export const PIPELINE_STAGES = [
  'DISCOVERED',
  'VERIFIED',
  'CONTACTED',
  'REPLIED',
  'REGISTERED',
  'LISTED',
  'ACTIVE_SELLER',
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export interface ProspectInput {
  companyName: string;
  industry: string;
  productCategory: string;
  country?: string;
  city?: string;
  contactEmail?: string;
  contactPhone?: string;
  websiteUrl?: string;
  contactSource: string;
  relevanceScore?: number;
}

export function addOrUpdateProspect(
  input: ProspectInput,
  actor = 'seller_acquisition_agent'
): { inserted: boolean; prospectUid: string; id: number } {
  initOmniverseDatabase();
  const companyName = input.companyName.trim().slice(0, 140);
  if (companyName.length < 2) throw new Error('Prospect company name is required.');
  if (input.websiteUrl && !isSafeExternalHttpUrl(input.websiteUrl)) {
    throw new Error('Website URL must be a valid external http/https URL.');
  }

  const email = (input.contactEmail || '').trim().toLowerCase().slice(0, 160);
  const canonicalHash = computeCanonicalHash(companyName, email || input.country || 'Ethiopia');

  const existing = omniverseDb
    .prepare('SELECT id, prospect_uid FROM omniverse_prospects WHERE canonical_hash = ?')
    .get(canonicalHash) as { id: number; prospect_uid: string } | undefined;

  if (existing) {
    return { inserted: false, prospectUid: existing.prospect_uid, id: existing.id };
  }

  const prospectUid = `OMN-PRO-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const res = omniverseDb
    .prepare(
      `INSERT INTO omniverse_prospects (
        prospect_uid, canonical_hash, company_name, industry, product_category,
        country, city, contact_email, contact_phone, website_url, contact_source,
        relevance_score, pipeline_stage
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DISCOVERED')`
    )
    .run(
      prospectUid,
      canonicalHash,
      companyName,
      (input.industry || 'Commerce').slice(0, 100),
      (input.productCategory || 'General').slice(0, 100),
      (input.country || 'Ethiopia').slice(0, 80),
      (input.city || 'Addis Ababa').slice(0, 80),
      email,
      (input.contactPhone || '').trim().slice(0, 50),
      (input.websiteUrl || '').trim().slice(0, 300),
      input.contactSource.slice(0, 160),
      Math.max(0, Math.min(100, Number(input.relevanceScore ?? 70)))
    );

  logOmniverseAudit({
    actor,
    actorRole: 'agent',
    action: 'register_prospect',
    entityType: 'omniverse_prospects',
    entityId: prospectUid,
    details: { companyName, email },
  });

  return { inserted: true, prospectUid, id: Number(res.lastInsertRowid) };
}

export function advanceProspectStage(params: {
  id: number;
  stage: PipelineStage;
  replyClassification?: string;
  actor: string;
}): { ok: boolean } {
  initOmniverseDatabase();
  const res = omniverseDb
    .prepare(
      `UPDATE omniverse_prospects
       SET pipeline_stage = ?,
           reply_classification = COALESCE(?, reply_classification),
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(params.stage, params.replyClassification || null, params.id);

  logOmniverseAudit({
    actor: params.actor,
    actorRole: 'admin',
    action: 'advance_prospect_stage',
    entityType: 'omniverse_prospects',
    entityId: String(params.id),
    details: { stage: params.stage },
  });

  return { ok: res.changes > 0 };
}

export function isEmailSuppressed(email: string): boolean {
  initOmniverseDatabase();
  const clean = email.trim().toLowerCase();
  if (!clean) return true;
  const row = omniverseDb
    .prepare('SELECT id FROM omniverse_suppression_list WHERE email = ?')
    .get(clean);
  return Boolean(row);
}

export function suppressEmailByToken(token: string, reason = 'unsubscribed'): { ok: boolean; email?: string } {
  initOmniverseDatabase();
  const cleanToken = token.trim();
  const camp = omniverseDb
    .prepare('SELECT id, recipient_email, prospect_id FROM omniverse_campaigns WHERE unsubscribe_token = ?')
    .get(cleanToken) as { id: number; recipient_email: string; prospect_id: number | null } | undefined;
  if (!camp) {
    return { ok: false };
  }

  const email = camp.recipient_email.trim().toLowerCase();
  omniverseDb
    .prepare(
      `INSERT OR IGNORE INTO omniverse_suppression_list (email, reason, source_token)
       VALUES (?, ?, ?)`
    )
    .run(email, reason, cleanToken);

  omniverseDb
    .prepare(
      `UPDATE omniverse_campaigns
       SET reply_status = 'unsubscribed', updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(camp.id);

  if (camp.prospect_id) {
    omniverseDb
      .prepare(
        `UPDATE omniverse_prospects
         SET reply_classification = 'unsubscribed', updated_at = datetime('now')
         WHERE id = ?`
      )
      .run(camp.prospect_id);
  }

  logOmniverseAudit({
    actor: email,
    actorRole: 'recipient',
    action: 'email_unsubscribed',
    entityType: 'omniverse_suppression_list',
    entityId: email,
    details: { campaignId: camp.id },
  });

  return { ok: true, email };
}

export async function prepareSellerInvitationCampaign(params: {
  prospectId?: number | null;
  recipientEmail: string;
  recipientName: string;
  productCategory?: string;
  baseUrl?: string;
  actor?: string;
}): Promise<{ ok: boolean; campaignUid?: string; id?: number; error?: string }> {
  initOmniverseDatabase();
  const cleanEmail = params.recipientEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'A valid public business email address is required.' };
  }

  if (isEmailSuppressed(cleanEmail)) {
    return { ok: false, error: `Email ${cleanEmail} is on the unsubscribe/suppression list.` };
  }

  // Prevent duplicate active drafts/sends to same email within 7 days
  const dup = omniverseDb
    .prepare(
      `SELECT id, campaign_uid FROM omniverse_campaigns
       WHERE lower(recipient_email) = ?
         AND status IN ('awaiting_approval', 'approved', 'sent')
         AND created_at >= datetime('now', '-7 days')`
    )
    .get(cleanEmail) as { id: number; campaign_uid: string } | undefined;

  if (dup) {
    return { ok: false, error: `Duplicate prevented: recent campaign ${dup.campaign_uid} already exists for ${cleanEmail}.` };
  }

  const unsubToken = crypto.randomBytes(18).toString('hex');
  const baseUrl = (params.baseUrl || process.env.APP_URL || 'https://findit-ethio.ai.studio').replace(/\/$/, '');
  const unsubUrl = `${baseUrl}/api/omniverse/unsubscribe?token=${unsubToken}`;

  let subject = `Invitation to list your ${params.productCategory || 'catalog'} on FINDIT ETHIO`;
  let bodyText =
    `Hello ${params.recipientName || 'Partner Team'},\n\n` +
    `We noticed your business catalog (${params.productCategory || 'Verified Commerce'}) and invite you to register a free verified merchant storefront on FINDIT ETHIO.\n\n` +
    `Key benefits for your business:\n` +
    `• Free merchant onboarding & upfront ETB/USD catalog exposure\n` +
    `• Direct buyer inquiries, wholesale B2B RFQ requests, and transparent lead tracking\n` +
    `• Bilingual English and Amharic product visibility across Ethiopia and diaspora buyers\n\n` +
    `Register or inquire at: ${baseUrl}/?tab=sell\n\n` +
    `Best regards,\nFINDIT ETHIO Commercial Partnerships\n\n` +
    `To opt out of future business invitations, visit: ${unsubUrl}`;

  const aiDraft = await runSafeAiGatewayCall({
    agentKey: 'email_preparation_agent',
    prompt: `Write a concise, polite, compliant B2B seller invitation email (no fake buyer guarantees, max 130 words) for "${params.recipientName}" specializing in "${params.productCategory || 'commerce'}". Include exact opt-out URL: ${unsubUrl}. Return JSON ONLY: {"subject":"...","body":"..."}`,
  });

  if (aiDraft.ok && aiDraft.text) {
    try {
      const cleaned = aiDraft.text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(cleaned) as { subject?: string; body?: string };
      if (parsed.subject) subject = parsed.subject.slice(0, 180);
      if (parsed.body) {
        bodyText = parsed.body.includes(unsubUrl) ? parsed.body : `${parsed.body}\n\nUnsubscribe: ${unsubUrl}`;
      }
    } catch {
      // keep safe deterministic template
    }
  }

  const campaignUid = `OMN-CMP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const res = omniverseDb
    .prepare(
      `INSERT INTO omniverse_campaigns (
        campaign_uid, prospect_id, recipient_email, recipient_name,
        subject, body_text, unsubscribe_token, channel, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'gmail_oauth', 'awaiting_approval')`
    )
    .run(
      campaignUid,
      params.prospectId || null,
      cleanEmail,
      params.recipientName.trim().slice(0, 120),
      subject,
      bodyText,
      unsubToken
    );

  logOmniverseAudit({
    actor: params.actor || 'email_preparation_agent',
    actorRole: 'agent',
    action: 'prepare_email_campaign',
    entityType: 'omniverse_campaigns',
    entityId: campaignUid,
    details: { recipientEmail: cleanEmail, status: 'awaiting_approval' },
  });

  return { ok: true, campaignUid, id: Number(res.lastInsertRowid) };
}

export async function approveAndSendOmniverseCampaign(params: {
  campaignId: number;
  actor: string;
}): Promise<{
  ok: boolean;
  sent: boolean;
  status: string;
  providerUsed: string;
  message: string;
}> {
  initOmniverseDatabase();
  const camp = omniverseDb
    .prepare('SELECT * FROM omniverse_campaigns WHERE id = ?')
    .get(params.campaignId) as
    | {
        id: number;
        campaign_uid: string;
        prospect_id: number | null;
        recipient_email: string;
        subject: string;
        body_text: string;
        status: string;
      }
    | undefined;

  if (!camp) {
    return { ok: false, sent: false, status: 'not_found', providerUsed: 'none', message: 'Campaign not found.' };
  }

  if (isEmailSuppressed(camp.recipient_email)) {
    omniverseDb
      .prepare(`UPDATE omniverse_campaigns SET status = 'suppressed', updated_at = datetime('now') WHERE id = ?`)
      .run(camp.id);
    return {
      ok: false,
      sent: false,
      status: 'suppressed',
      providerUsed: 'none',
      message: 'Blocked: recipient email is on the unsubscribe/suppression list.',
    };
  }

  // Enforce daily sending cap
  const dailyLimit = Number(getOmniverseSetting('email_daily_send_limit', '15') || 15);
  const sentTodayRow = omniverseDb
    .prepare(`SELECT COUNT(*) as c FROM omniverse_campaigns WHERE status = 'sent' AND date(sent_at) = date('now')`)
    .get() as { c: number };
  if (sentTodayRow.c >= dailyLimit) {
    return {
      ok: false,
      sent: false,
      status: 'daily_limit_reached',
      providerUsed: 'none',
      message: `Daily email sending cap reached (${sentTodayRow.c}/${dailyLimit}). Campaign preserved for tomorrow.`,
    };
  }

  const gmailToken = (process.env.OMNIVERSE_GMAIL_ACCESS_TOKEN || '').trim();
  const gmailFrom = (process.env.OMNIVERSE_GMAIL_FROM || process.env.EMAIL_FROM || '').trim();
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const resendFrom = (process.env.EMAIL_FROM || '').trim();

  // Attempt authorized Gmail API send first if token provided
  if (gmailToken) {
    try {
      const rawMime = [
        `From: ${gmailFrom || 'me'}`,
        `To: ${camp.recipient_email}`,
        `Subject: ${camp.subject}`,
        'Content-Type: text/plain; charset="UTF-8"',
        '',
        camp.body_text,
      ].join('\r\n');
      const encoded = Buffer.from(rawMime).toString('base64url');
      const gRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gmailToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: encoded }),
      });
      if (gRes.ok) {
        const gJson = (await gRes.json()) as { id?: string };
        omniverseDb
          .prepare(
            `UPDATE omniverse_campaigns
             SET status = 'sent', approved_by = ?, approved_at = datetime('now'),
                 sent_at = datetime('now'), provider_message_id = ?, updated_at = datetime('now')
             WHERE id = ?`
          )
          .run(params.actor, gJson.id || 'gmail-sent', camp.id);

        if (camp.prospect_id) {
          omniverseDb
            .prepare(`UPDATE omniverse_prospects SET pipeline_stage = 'CONTACTED', last_contacted_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`)
            .run(camp.prospect_id);
        }

        logOmniverseAudit({
          actor: params.actor,
          actorRole: 'admin',
          action: 'campaign_sent_gmail',
          entityType: 'omniverse_campaigns',
          entityId: camp.campaign_uid,
        });

        return {
          ok: true,
          sent: true,
          status: 'sent',
          providerUsed: 'gmail_oauth',
          message: `Campaign ${camp.campaign_uid} approved and sent via Gmail API.`,
        };
      }
      const errTxt = await gRes.text().catch(() => '');
      return {
        ok: false,
        sent: false,
        status: 'provider_error',
        providerUsed: 'gmail_oauth',
        message: `Gmail API rejected send (${gRes.status}): ${errTxt.slice(0, 140)}`,
      };
    } catch (err) {
      return {
        ok: false,
        sent: false,
        status: 'network_error',
        providerUsed: 'gmail_oauth',
        message: err instanceof Error ? err.message : 'Gmail send error',
      };
    }
  }

  // Fallback to Resend API if configured
  if (resendKey && resendFrom) {
    try {
      const rRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [camp.recipient_email],
          subject: camp.subject,
          text: camp.body_text,
        }),
      });
      if (rRes.ok) {
        const rJson = (await rRes.json()) as { id?: string };
        omniverseDb
          .prepare(
            `UPDATE omniverse_campaigns
             SET status = 'sent', approved_by = ?, approved_at = datetime('now'),
                 sent_at = datetime('now'), provider_message_id = ?, channel = 'resend', updated_at = datetime('now')
             WHERE id = ?`
          )
          .run(params.actor, rJson.id || 'resend-sent', camp.id);
        return {
          ok: true,
          sent: true,
          status: 'sent',
          providerUsed: 'resend',
          message: `Campaign ${camp.campaign_uid} approved and sent via Resend.`,
        };
      }
    } catch {
      // report missing/failed dispatch honestly below
    }
  }

  // Mark owner approval cleanly while remaining honest that credentials are required for external delivery
  omniverseDb
    .prepare(
      `UPDATE omniverse_campaigns
       SET status = 'approved_awaiting_credentials', approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(params.actor, camp.id);

  logOmniverseAudit({
    actor: params.actor,
    actorRole: 'admin',
    action: 'campaign_approved_pending_credentials',
    entityType: 'omniverse_campaigns',
    entityId: camp.campaign_uid,
  });

  return {
    ok: true,
    sent: false,
    status: 'approved_awaiting_credentials',
    providerUsed: 'none',
    message:
      'Campaign approved by owner. Set OMNIVERSE_GMAIL_ACCESS_TOKEN (or RESEND_API_KEY + EMAIL_FROM) on the server to transmit externally.',
  };
}

export function recordCampaignBounceOrReply(params: {
  campaignId: number;
  kind: 'bounce' | 'reply_interested' | 'reply_declined';
  detail?: string;
  actor: string;
}): { ok: boolean } {
  initOmniverseDatabase();
  const camp = omniverseDb
    .prepare('SELECT id, recipient_email, prospect_id FROM omniverse_campaigns WHERE id = ?')
    .get(params.campaignId) as { id: number; recipient_email: string; prospect_id: number | null } | undefined;
  if (!camp) return { ok: false };

  if (params.kind === 'bounce') {
    omniverseDb
      .prepare(`UPDATE omniverse_campaigns SET status = 'bounced', bounce_reason = ?, updated_at = datetime('now') WHERE id = ?`)
      .run((params.detail || 'Hard bounce').slice(0, 200), camp.id);
    omniverseDb
      .prepare(`INSERT OR IGNORE INTO omniverse_suppression_list (email, reason) VALUES (?, 'bounced')`)
      .run(camp.recipient_email.toLowerCase());
  } else {
    omniverseDb
      .prepare(`UPDATE omniverse_campaigns SET reply_status = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(params.kind, camp.id);
    if (camp.prospect_id) {
      omniverseDb
        .prepare(`UPDATE omniverse_prospects SET pipeline_stage = 'REPLIED', reply_classification = ?, updated_at = datetime('now') WHERE id = ?`)
        .run(params.kind, camp.prospect_id);
    }
  }

  logOmniverseAudit({
    actor: params.actor,
    actorRole: 'admin',
    action: `campaign_${params.kind}`,
    entityType: 'omniverse_campaigns',
    entityId: String(camp.id),
  });
  return { ok: true };
}
