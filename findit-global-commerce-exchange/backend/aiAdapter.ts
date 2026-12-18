import { GoogleGenAI } from '@google/genai';
import type { FgcxDatabase } from './db.ts';

export interface StructuredBuyerSpec {
  product_name: string;
  category: string;
  structured_specs: Record<string, string | number | boolean>;
  missing_fields: string[];
  clarification_questions_en: string[];
  clarification_questions_am: string[];
  provider_used: string;
}

export function checkAndConsumeAiQuota(db: FgcxDatabase): { allowed: boolean; used: number; limit: number } {
  const today = new Date().toISOString().slice(0, 10);
  const dateRow = db.prepare("SELECT config_value FROM platform_configuration WHERE config_key = 'daily_ai_quota_date'").get() as
    | { config_value: string }
    | undefined;
  const limitRow = db.prepare("SELECT config_value FROM platform_configuration WHERE config_key = 'daily_ai_quota_limit'").get() as
    | { config_value: string }
    | undefined;
  const usedRow = db.prepare("SELECT config_value FROM platform_configuration WHERE config_key = 'daily_ai_quota_used'").get() as
    | { config_value: string }
    | undefined;

  const limit = Math.max(1, Number(limitRow?.config_value || 250));
  let used = Number(usedRow?.config_value || 0);

  if (!dateRow || dateRow.config_value !== today) {
    used = 0;
    db.prepare(
      `INSERT INTO platform_configuration (config_key, config_value, updated_by, updated_at)
       VALUES ('daily_ai_quota_date', ?, 'quota_guard', datetime('now'))
       ON CONFLICT(config_key) DO UPDATE SET config_value = excluded.config_value, updated_at = datetime('now')`
    ).run(today);
    db.prepare(
      `INSERT INTO platform_configuration (config_key, config_value, updated_by, updated_at)
       VALUES ('daily_ai_quota_used', '0', 'quota_guard', datetime('now'))
       ON CONFLICT(config_key) DO UPDATE SET config_value = '0', updated_at = datetime('now')`
    ).run();
  }

  if (used >= limit) {
    return { allowed: false, used, limit };
  }

  const nextUsed = used + 1;
  db.prepare(
    `INSERT INTO platform_configuration (config_key, config_value, updated_by, updated_at)
     VALUES ('daily_ai_quota_used', ?, 'quota_guard', datetime('now'))
     ON CONFLICT(config_key) DO UPDATE SET config_value = excluded.config_value, updated_at = datetime('now')`
  ).run(String(nextUsed));

  return { allowed: true, used: nextUsed, limit };
}

export async function interpretBuyerRequirement(
  db: FgcxDatabase,
  input: {
    prompt: string;
    language: 'en' | 'am' | string;
    category: string;
    quantity: number;
    budgetAmount?: number | null;
    budgetCurrency: string;
    destinationCity: string;
    deliveryRequirements: string;
    qualityRequirements: string;
    warrantyRequirements: string;
    installationRequirements: string;
  }
): Promise<StructuredBuyerSpec> {
  const promptLower = input.prompt.toLowerCase();
  const missing: string[] = [];
  const qEn: string[] = [];
  const qAm: string[] = [];

  if (!input.budgetAmount || input.budgetAmount <= 0) {
    missing.push('budget_amount');
    qEn.push('What is your target unit or total budget in your preferred currency?');
    qAm.push('የታቀደው በጀት በETB ወይም በUSD ስንት ነው?');
  }
  if (!input.deliveryRequirements.trim()) {
    missing.push('delivery_timeline');
    qEn.push('What is your required delivery deadline and Incoterms (EXW, FOB, CIF, DDP)?');
    qAm.push('እቃው መቼ እና በምን አይነት የማድረስ ሁኔታ (Delivery/Incoterms) መድረስ አለበት?');
  }
  if (!input.qualityRequirements.trim()) {
    missing.push('quality_standard');
    qEn.push('Specify required quality standards, grade, or food/industrial compliance needs.');
    qAm.push('የጥራት ደረጃ ወይም የኢንዱስትሪ መስፈርት ይግለጹ።');
  }
  if (!input.warrantyRequirements.trim()) {
    missing.push('warranty_terms');
    qEn.push('Do you require a minimum manufacturer warranty (e.g., 12 months) and spare parts?');
    qAm.push('የዋስትና ጊዜ (ለምሳሌ 12 ወር) እና መለዋወጫ ያስፈልጋል?');
  }

  // Deterministic extraction of voltage / capacity / phase from prompt
  const voltageMatch = input.prompt.match(/\b(110|220|230|380|400)\s*v\b/i);
  const capacityMatch = input.prompt.match(/\b(\d+(?:\.\d+)?)\s*(kg|kw|hp|liter|l|tons?|units?)\b/i);
  const extractedSpecs: Record<string, string | number | boolean> = {
    quantity: input.quantity,
    destination_city: input.destinationCity,
    currency: input.budgetCurrency,
    ...(voltageMatch ? { voltage: `${voltageMatch[1]}V` } : {}),
    ...(capacityMatch ? { capacity: `${capacityMatch[1]} ${capacityMatch[2]}` } : {}),
    installation_requested: Boolean(input.installationRequirements.trim()),
    three_phase_detected: promptLower.includes('3-phase') || promptLower.includes('three phase'),
  };

  let productName = input.prompt.split(/[.,;\n]/)[0].trim().slice(0, 110) || 'Commercial Procurement Requirement';

  // Optional FGCX Gemini provider when explicitly configured & within zero-budget quota
  const apiKey = process.env.FGCX_GEMINI_API_KEY?.trim();
  if (apiKey && !apiKey.includes('MY_GEMINI')) {
    const quota = checkAndConsumeAiQuota(db);
    if (quota.allowed) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const resp = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: `Extract concise JSON { "product_name": string, "key_specs": object } for this procurement request (${input.language}): ${input.prompt.slice(0, 1000)}`,
        });
        const text = resp.text || '';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as { product_name?: string; key_specs?: Record<string, string | number | boolean> };
          if (parsed.product_name) productName = String(parsed.product_name).slice(0, 120);
          if (parsed.key_specs && typeof parsed.key_specs === 'object') {
            Object.assign(extractedSpecs, parsed.key_specs);
          }
          return {
            product_name: productName,
            category: input.category,
            structured_specs: extractedSpecs,
            missing_fields: missing,
            clarification_questions_en: qEn,
            clarification_questions_am: qAm,
            provider_used: 'gemini-2.5-flash (fgcx-isolated)',
          };
        }
      } catch {
        // Fallback to deterministic specification parser below
      }
    }
  }

  return {
    product_name: productName,
    category: input.category,
    structured_specs: extractedSpecs,
    missing_fields: missing,
    clarification_questions_en: qEn,
    clarification_questions_am: qAm,
    provider_used: 'deterministic-bilingual-parser-v1',
  };
}
