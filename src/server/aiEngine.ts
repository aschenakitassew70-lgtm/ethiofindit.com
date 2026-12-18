import { GoogleGenAI } from '@google/genai';
import { db } from './db.ts';

export interface AiProviderConfig {
  id: string;
  name: string;
  enabled: boolean;
  isConfigured: boolean;
  models: string[];
}

export interface AiUsageRecord {
  id: number;
  provider_id: string;
  task_type: string;
  model_name: string;
  latency_ms: number;
  tokens_used: number;
  cost_usd: number;
  status: string;
  error_message: string;
  created_at: string;
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeAlterAiTable(sql: string): void {
  try {
    db.exec(sql);
  } catch {
    // column already exists
  }
}

export function initAiTables(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ai_providers_config (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      models_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_id TEXT NOT NULL,
      task_type TEXT NOT NULL,
      model_name TEXT NOT NULL DEFAULT '',
      latency_ms INTEGER NOT NULL DEFAULT 0,
      tokens_used INTEGER NOT NULL DEFAULT 0,
      cost_usd REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'success',
      error_message TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  safeAlterAiTable("ALTER TABLE ai_usage_logs ADD COLUMN model_name TEXT NOT NULL DEFAULT ''");
  safeAlterAiTable('ALTER TABLE ai_usage_logs ADD COLUMN latency_ms INTEGER NOT NULL DEFAULT 0');

  const insertProv = db.prepare(
    'INSERT OR IGNORE INTO ai_providers_config (id, name, enabled, models_json) VALUES (?, ?, ?, ?)'
  );
  insertProv.run('gemini', 'Google Gemini AI', 1, JSON.stringify(['gemini-4-hydrogen', 'gemini-4-neon']));
  insertProv.run('openai', 'OpenAI GPT-4o', 1, JSON.stringify(['gpt-4o-mini', 'gpt-4o']));
  insertProv.run('anthropic', 'Anthropic Claude Sonnet', 1, JSON.stringify(['claude-sonnet-4-20250514']));
  insertProv.run('groq', 'Groq Ultra-Fast LPU', 1, JSON.stringify(['llama-3.3-70b-versatile', 'mixtral-8x7b-32768']));
  insertProv.run('openrouter', 'OpenRouter Unified Gateway', 1, JSON.stringify(['anthropic/claude-3.5-sonnet', 'openai/gpt-4o', 'deepseek/deepseek-chat']));
  insertProv.run('cloudflare', 'Cloudflare Workers AI', 1, JSON.stringify(['@cf/meta/llama-3-8b-instruct', '@cf/mistral/mistral-7b-instruct-v0.1']));
  insertProv.run('nvidia_nim', 'NVIDIA NIM Microservices', 1, JSON.stringify(['meta/llama-3.1-405b-instruct', 'mistralai/mixtral-8x22b-instruct']));
  insertProv.run('huggingface', 'Hugging Face Inference', 1, JSON.stringify(['meta-llama/Meta-Llama-3-70B-Instruct', 'Qwen/Qwen2.5-72B-Instruct']));
  insertProv.run('mistral', 'Mistral AI', 1, JSON.stringify(['mistral-large-latest', 'codestral-latest']));
  insertProv.run('deepseek', 'DeepSeek AI', 1, JSON.stringify(['deepseek-chat', 'deepseek-reasoner']));

  // Upgrade deprecated model labels on existing databases without altering admin enabled/disabled toggles
  db.prepare(
    `UPDATE ai_providers_config
     SET models_json = ?
     WHERE id = 'gemini' AND (models_json LIKE '%2.5%' OR models_json LIKE '%1.5%' OR models_json LIKE '%2.0%')`
  ).run(JSON.stringify(['gemini-4-hydrogen', 'gemini-4-neon']));
  db.prepare(
    `UPDATE ai_providers_config
     SET name = 'Anthropic Claude Sonnet', models_json = ?
     WHERE id = 'anthropic' AND models_json LIKE '%claude-3-5-sonnet-20241022%'`
  ).run(JSON.stringify(['claude-sonnet-4-20250514']));

  const insertSetting = db.prepare('INSERT OR IGNORE INTO ai_settings (key, value) VALUES (?, ?)');
  insertSetting.run('daily_limit_usd', '25.0');
  insertSetting.run('monthly_limit_usd', '350.0');
  insertSetting.run('default_provider', 'gemini');
}

export function selectModelForTask(
  providerId: 'gemini' | 'openai' | 'anthropic' | string,
  taskType: string,
  availableModels?: string[]
): string {
  const normalizedTask = (taskType || '').toLowerCase();
  const isHeavyReasoning =
    normalizedTask.includes('research') ||
    normalizedTask.includes('blueprint') ||
    normalizedTask.includes('analysis') ||
    normalizedTask.includes('intelligence') ||
    normalizedTask.includes('forecast') ||
    normalizedTask.includes('workflow') ||
    normalizedTask.includes('architecture') ||
    normalizedTask.includes('advisor');

  if (providerId === 'gemini') {
    if (isHeavyReasoning && availableModels?.includes('gemini-4-neon')) {
      return 'gemini-4-hydrogen';
    }
    return availableModels?.[0] || 'gemini-4-hydrogen';
  }
  if (providerId === 'openai') {
    if (isHeavyReasoning && availableModels?.includes('gpt-4o')) {
      return 'gpt-4o';
    }
    return availableModels?.[0] || 'gpt-4o-mini';
  }
  if (providerId === 'anthropic') {
    return availableModels?.[0] || 'claude-sonnet-4-20250514';
  }
  if (providerId === 'groq') {
    return availableModels?.[0] || 'llama-3.3-70b-versatile';
  }
  if (providerId === 'openrouter') {
    return isHeavyReasoning ? 'anthropic/claude-3.5-sonnet' : (availableModels?.[0] || 'anthropic/claude-3.5-sonnet');
  }
  if (providerId === 'cloudflare') {
    return availableModels?.[0] || '@cf/meta/llama-3-8b-instruct';
  }
  if (providerId === 'nvidia_nim') {
    return availableModels?.[0] || 'meta/llama-3.1-405b-instruct';
  }
  if (providerId === 'huggingface') {
    return availableModels?.[0] || 'meta-llama/Meta-Llama-3-70B-Instruct';
  }
  if (providerId === 'mistral') {
    return availableModels?.[0] || 'mistral-large-latest';
  }
  if (providerId === 'deepseek') {
    return isHeavyReasoning ? 'deepseek-reasoner' : (availableModels?.[0] || 'deepseek-chat');
  }
  return availableModels?.[0] || 'gemini-4-hydrogen';
}

export function getAiControlStatus(): {
  providers: AiProviderConfig[];
  settings: Record<string, string>;
  usageSummary: {
    todaySpentUsd: number;
    monthSpentUsd: number;
    totalCalls: number;
    errorRate: number;
  };
  recentLogs: AiUsageRecord[];
} {
  initAiTables();
  const rawProv = db.prepare('SELECT * FROM ai_providers_config').all() as Array<{
    id: string;
    name: string;
    enabled: number;
    models_json: string;
  }>;

  const providers: AiProviderConfig[] = rawProv.map((p) => {
    let configured = false;
    if (p.id === 'gemini') {
      const k = (process.env.GEMINI_API_KEY || '').trim();
      configured = Boolean(k && k !== 'MY_GEMINI_API_KEY');
    } else if (p.id === 'openai') {
      const k = (process.env.OPENAI_API_KEY || '').trim();
      configured = Boolean(k && k !== 'MY_OPENAI_API_KEY');
    } else if (p.id === 'anthropic') {
      const k = (process.env.ANTHROPIC_API_KEY || '').trim();
      configured = Boolean(k && k !== 'MY_ANTHROPIC_API_KEY');
    } else if (p.id === 'groq') {
      const k = (process.env.GROQ_API_KEY || '').trim();
      configured = Boolean(k);
    } else if (p.id === 'openrouter') {
      const k = (process.env.OPENROUTER_API_KEY || '').trim();
      configured = Boolean(k);
    } else if (p.id === 'cloudflare') {
      const k = (process.env.CLOUDFLARE_API_KEY || '').trim();
      configured = Boolean(k);
    } else if (p.id === 'nvidia_nim') {
      const k = (process.env.NVIDIA_NIM_API_KEY || '').trim();
      configured = Boolean(k);
    } else if (p.id === 'huggingface') {
      const k = (process.env.HUGGINGFACE_API_KEY || '').trim();
      configured = Boolean(k);
    } else if (p.id === 'mistral') {
      const k = (process.env.MISTRAL_API_KEY || '').trim();
      configured = Boolean(k);
    } else if (p.id === 'deepseek') {
      const k = (process.env.DEEPSEEK_API_KEY || '').trim();
      configured = Boolean(k);
    }
    let models: string[] = [];
    try {
      models = JSON.parse(p.models_json || '[]');
    } catch {
      models = [];
    }
    return {
      id: p.id,
      name: p.name,
      enabled: Boolean(p.enabled),
      isConfigured: configured,
      models,
    };
  });

  const settingsRows = db.prepare('SELECT key, value FROM ai_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const settings: Record<string, string> = {};
  for (const s of settingsRows) {
    settings[s.key] = s.value;
  }

  const todaySpent = (
    db
      .prepare("SELECT COALESCE(SUM(cost_usd), 0) as s FROM ai_usage_logs WHERE date(created_at) = date('now')")
      .get() as { s: number }
  ).s;

  const monthSpent = (
    db
      .prepare(
        "SELECT COALESCE(SUM(cost_usd), 0) as s FROM ai_usage_logs WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')"
      )
      .get() as { s: number }
  ).s;

  const countRow = db
    .prepare(
      "SELECT COUNT(*) as total, SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as errors FROM ai_usage_logs"
    )
    .get() as { total: number; errors: number };

  const totalCalls = Number(countRow?.total || 0);
  const errorCount = Number(countRow?.errors || 0);
  const errorRate = totalCalls > 0 ? Number(((errorCount / totalCalls) * 100).toFixed(1)) : 0;

  const recentLogs = db.prepare('SELECT * FROM ai_usage_logs ORDER BY id DESC LIMIT 50').all() as AiUsageRecord[];

  return {
    providers,
    settings,
    usageSummary: {
      todaySpentUsd: Number(todaySpent.toFixed(4)),
      monthSpentUsd: Number(monthSpent.toFixed(4)),
      totalCalls,
      errorRate,
    },
    recentLogs,
  };
}

export function updateAiSettings(patch: {
  daily_limit_usd?: number;
  monthly_limit_usd?: number;
  default_provider?: string;
  providerToggles?: Record<string, boolean>;
}): void {
  initAiTables();
  if (patch.daily_limit_usd !== undefined) {
    const val = Number(patch.daily_limit_usd);
    if (!Number.isFinite(val) || val < 0) throw new Error('Daily spending limit must be zero or positive.');
    db.prepare("INSERT OR REPLACE INTO ai_settings (key, value) VALUES ('daily_limit_usd', ?)").run(String(val));
  }
  if (patch.monthly_limit_usd !== undefined) {
    const val = Number(patch.monthly_limit_usd);
    if (!Number.isFinite(val) || val < 0) throw new Error('Monthly spending limit must be zero or positive.');
    db.prepare("INSERT OR REPLACE INTO ai_settings (key, value) VALUES ('monthly_limit_usd', ?)").run(String(val));
  }
  if (patch.default_provider !== undefined) {
    if (!['gemini', 'openai', 'anthropic'].includes(patch.default_provider)) {
      throw new Error('Invalid default AI provider.');
    }
    db.prepare("INSERT OR REPLACE INTO ai_settings (key, value) VALUES ('default_provider', ?)").run(
      patch.default_provider
    );
  }
  if (patch.providerToggles) {
    const stmt = db.prepare('UPDATE ai_providers_config SET enabled = ? WHERE id = ?');
    for (const [id, en] of Object.entries(patch.providerToggles)) {
      stmt.run(en ? 1 : 0, id);
    }
  }
}

export function checkSpendingLimits(): boolean {
  const status = getAiControlStatus();
  const dailyLimit = Number(status.settings.daily_limit_usd || 25);
  const monthlyLimit = Number(status.settings.monthly_limit_usd || 350);
  return !(status.usageSummary.todaySpentUsd >= dailyLimit || status.usageSummary.monthSpentUsd >= monthlyLimit);
}

export function ensureProviderEligible(providerId: 'gemini' | 'openai' | 'anthropic'): {
  ok: boolean;
  reason?: string;
} {
  initAiTables();
  if (!checkSpendingLimits()) {
    return {
      ok: false,
      reason: 'AI daily or monthly spending limit reached. Adjust limits in Admin AI Control Center.',
    };
  }
  const control = getAiControlStatus();
  const prov = control.providers.find((p) => p.id === providerId);
  if (!prov) return { ok: false, reason: `Unknown AI provider "${providerId}".` };
  if (!prov.enabled) return { ok: false, reason: `${prov.name} is currently disabled by Admin.` };
  if (!prov.isConfigured) {
    return { ok: false, reason: `${prov.name} API key is not configured in Settings > Secrets.` };
  }
  return { ok: true };
}

export function logAiUsage(params: {
  providerId: string;
  taskType: string;
  modelName?: string;
  latencyMs?: number;
  tokensUsed: number;
  costUsd: number;
  status: 'success' | 'error';
  errorMessage?: string;
}): void {
  try {
    db.prepare(
      `INSERT INTO ai_usage_logs (provider_id, task_type, model_name, latency_ms, tokens_used, cost_usd, status, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      params.providerId,
      params.taskType,
      (params.modelName || '').slice(0, 100),
      Math.max(0, Math.round(params.latencyMs || 0)),
      Math.max(0, Math.round(params.tokensUsed)),
      Number(Math.max(0, params.costUsd).toFixed(6)),
      params.status,
      (params.errorMessage || '').slice(0, 500)
    );
  } catch {
    // ignore non-fatal log error
  }
}

export async function runOrchestratedAi(params: {
  taskType: string;
  prompt: string;
  systemInstruction?: string;
  responseMimeType?: 'application/json' | 'text/plain';
  responseSchema?: unknown;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<string> {
  initAiTables();

  if (!checkSpendingLimits()) {
    throw new Error('AI daily or monthly spending limit reached. Adjust limits in Admin AI Control Center.');
  }

  const control = getAiControlStatus();
  const defaultProv = control.settings.default_provider || 'gemini';
  const timeoutMs = Math.max(2000, Math.min(45000, Number(params.timeoutMs || 12000)));

  const activeProviders = control.providers
    .filter((p) => p.enabled && p.isConfigured)
    .sort((a, b) => (a.id === defaultProv ? -1 : b.id === defaultProv ? 1 : 0));

  if (activeProviders.length === 0) {
    throw new Error(
      'No active AI providers are enabled and configured. Enable a configured provider in the Admin AI Control Center or add an API key in Settings > Secrets.'
    );
  }

  let lastError: Error | null = null;

  for (const prov of activeProviders) {
    const selectedModel = selectModelForTask(prov.id, params.taskType, prov.models);
    const startMs = Date.now();
    try {
      if (prov.id === 'gemini') {
        const apiKey = (process.env.GEMINI_API_KEY || '').trim();
        if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') continue;
        const ai = createGeminiClient(apiKey);
        const config: Record<string, unknown> = {};
        if (params.systemInstruction) config.systemInstruction = params.systemInstruction;
        if (params.responseMimeType) config.responseMimeType = params.responseMimeType;
        if (params.responseSchema) config.responseSchema = params.responseSchema;

        const res = await Promise.race([
          ai.models.generateContent({
            model: selectedModel,
            contents: params.prompt,
            config: Object.keys(config).length > 0 ? config : undefined,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`Gemini request timed out after ${timeoutMs}ms`)), timeoutMs)
          ),
        ]);
        const text = res.text || '';
        const tokens = Math.round((params.prompt.length + text.length) / 4);
        logAiUsage({
          providerId: prov.id,
          taskType: params.taskType,
          modelName: selectedModel,
          latencyMs: Date.now() - startMs,
          tokensUsed: tokens,
          costUsd: tokens * 0.000002,
          status: 'success',
        });
        return text;
      }

      if (prov.id === 'openai') {
        const apiKey = (process.env.OPENAI_API_KEY || '').trim();
        if (!apiKey || apiKey === 'MY_OPENAI_API_KEY') continue;
        const sysPrompt =
          params.responseMimeType === 'application/json'
            ? `${params.systemInstruction || ''}\nRespond strictly with valid JSON only.`.trim()
            : params.systemInstruction;

        const resp = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          signal: AbortSignal.timeout(timeoutMs),
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: selectedModel,
            messages: [
              ...(sysPrompt ? [{ role: 'system', content: sysPrompt }] : []),
              { role: 'user', content: params.prompt },
            ],
            ...(params.responseMimeType === 'application/json'
              ? { response_format: { type: 'json_object' } }
              : {}),
            temperature: params.temperature ?? 0.5,
            max_tokens: params.maxTokens ?? 2048,
          }),
        });
        if (!resp.ok) {
          const errBody = await resp.text();
          throw new Error(`OpenAI API Error (${resp.status}): ${errBody}`);
        }
        const data = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { total_tokens?: number };
        };
        const text = data.choices?.[0]?.message?.content || '';
        const tokens = data.usage?.total_tokens || Math.round((params.prompt.length + text.length) / 4);
        logAiUsage({
          providerId: prov.id,
          taskType: params.taskType,
          modelName: selectedModel,
          latencyMs: Date.now() - startMs,
          tokensUsed: tokens,
          costUsd: tokens * 0.000005,
          status: 'success',
        });
        return text;
      }

      if (prov.id === 'anthropic') {
        const apiKey = (process.env.ANTHROPIC_API_KEY || '').trim();
        if (!apiKey || apiKey === 'MY_ANTHROPIC_API_KEY') continue;
        const sysPrompt =
          params.responseMimeType === 'application/json'
            ? `${params.systemInstruction || ''}\nRespond strictly with raw JSON and no markdown fences.`.trim()
            : params.systemInstruction || '';

        const resp = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          signal: AbortSignal.timeout(timeoutMs),
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: selectedModel,
            max_tokens: params.maxTokens ?? 2048,
            system: sysPrompt,
            messages: [{ role: 'user', content: params.prompt }],
          }),
        });
        if (!resp.ok) {
          const errBody = await resp.text();
          throw new Error(`Anthropic API Error (${resp.status}): ${errBody}`);
        }
        const data = (await resp.json()) as {
          content?: Array<{ text?: string }>;
          usage?: { input_tokens?: number; output_tokens?: number };
        };
        const text = data.content?.[0]?.text || '';
        const tokens =
          (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0) ||
          Math.round((params.prompt.length + text.length) / 4);
        logAiUsage({
          providerId: prov.id,
          taskType: params.taskType,
          modelName: selectedModel,
          latencyMs: Date.now() - startMs,
          tokensUsed: tokens,
          costUsd: tokens * 0.000008,
          status: 'success',
        });
        return text;
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      logAiUsage({
        providerId: prov.id,
        taskType: params.taskType,
        modelName: selectedModel,
        latencyMs: Date.now() - startMs,
        tokensUsed: 0,
        costUsd: 0,
        status: 'error',
        errorMessage: lastError.message,
      });
    }
  }

  throw new Error(
    lastError?.message ||
      'All enabled AI providers failed or lack configured keys. Check Settings > Secrets or Admin AI Control Center.'
  );
}

export async function testAiProviderConnection(providerId: string): Promise<{
  providerId: string;
  ok: boolean;
  latencyMs: number;
  model: string;
  message: string;
}> {
  const start = Date.now();
  if (!['gemini', 'openai', 'anthropic'].includes(providerId)) {
    throw new Error('Unknown AI provider.');
  }

  if (providerId === 'gemini') {
    const key = (process.env.GEMINI_API_KEY || '').trim();
    if (!key || key === 'MY_GEMINI_API_KEY') {
      return {
        providerId,
        ok: false,
        latencyMs: Date.now() - start,
        model: 'gemini-4-hydrogen',
        message: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      };
    }
    try {
      const ai = createGeminiClient(key);
      const res = await Promise.race([
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: 'Reply with exactly: OK',
        }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Gemini health test timeout (10s)')), 10000)),
      ]);
      const latencyMs = Date.now() - start;
      logAiUsage({
        providerId: 'gemini',
        taskType: 'provider_health_test',
        modelName: 'gemini-4-hydrogen',
        latencyMs,
        tokensUsed: 8,
        costUsd: 0.00002,
        status: 'success',
      });
      return {
        providerId,
        ok: Boolean(res.text),
        latencyMs,
        model: 'gemini-4-hydrogen',
        message: `Connected (${latencyMs} ms). Response: ${(res.text || '').trim().slice(0, 40)}`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed';
      const latencyMs = Date.now() - start;
      logAiUsage({
        providerId: 'gemini',
        taskType: 'provider_health_test',
        modelName: 'gemini-4-hydrogen',
        latencyMs,
        tokensUsed: 0,
        costUsd: 0,
        status: 'error',
        errorMessage: msg,
      });
      return { providerId, ok: false, latencyMs, model: 'gemini-4-hydrogen', message: msg };
    }
  }

  if (providerId === 'openai') {
    const key = (process.env.OPENAI_API_KEY || '').trim();
    if (!key || key === 'MY_OPENAI_API_KEY') {
      return {
        providerId,
        ok: false,
        latencyMs: Date.now() - start,
        model: 'gpt-4o-mini',
        message: 'OPENAI_API_KEY is not configured in Settings > Secrets.',
      };
    }
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [{ role: 'user', content: 'Reply with OK' }],
          max_tokens: 10,
        }),
      });
      const latencyMs = Date.now() - start;
      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${txt.slice(0, 120)}`);
      }
      logAiUsage({
        providerId: 'openai',
        taskType: 'provider_health_test',
        modelName: 'gpt-4o-mini',
        latencyMs,
        tokensUsed: 10,
        costUsd: 0.00005,
        status: 'success',
      });
      return {
        providerId,
        ok: true,
        latencyMs,
        model: 'gpt-4o-mini',
        message: `Connected cleanly (${latencyMs} ms).`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed';
      return { providerId, ok: false, latencyMs: Date.now() - start, model: 'gpt-4o-mini', message: msg };
    }
  }

  const key = (process.env.ANTHROPIC_API_KEY || '').trim();
  if (!key || key === 'MY_ANTHROPIC_API_KEY') {
    return {
      providerId,
      ok: false,
      latencyMs: Date.now() - start,
      model: 'claude-sonnet-4-20250514',
      message: 'ANTHROPIC_API_KEY is not configured in Settings > Secrets.',
    };
  }
  try {
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: AbortSignal.timeout(10000),
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 16,
        messages: [{ role: 'user', content: 'Reply with OK' }],
      }),
    });
    const latencyMs = Date.now() - start;
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`HTTP ${resp.status}: ${txt.slice(0, 120)}`);
    }
    logAiUsage({
      providerId: 'anthropic',
      taskType: 'provider_health_test',
      modelName: 'claude-sonnet-4-20250514',
      latencyMs,
      tokensUsed: 10,
      costUsd: 0.00008,
      status: 'success',
    });
    return {
      providerId,
      ok: true,
      latencyMs,
      model: 'claude-sonnet-4-20250514',
      message: `Connected cleanly (${latencyMs} ms).`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Connection failed';
    return {
      providerId,
      ok: false,
      latencyMs: Date.now() - start,
      model: 'claude-sonnet-4-20250514',
      message: msg,
    };
  }
}
