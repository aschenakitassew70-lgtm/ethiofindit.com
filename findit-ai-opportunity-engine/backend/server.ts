import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type Request, type Response } from 'express';

export interface FaioeAppInstance {
  app: Express;
}

interface EngineConfig {
  key: 'fgcx' | 'fgee' | 'fgdan';
  name: string;
  baseUrl: string;
  healthPath: string;
  allowedPrefix: string;
}

function getEngineConfigs(): Record<'fgcx' | 'fgee' | 'fgdan', EngineConfig> {
  return {
    fgcx: {
      key: 'fgcx',
      name: 'FINDIT Global Commerce Exchange (FGCX)',
      baseUrl: (process.env.FGCX_ENGINE_URL || 'http://127.0.0.1:4100').replace(/\/+$/, ''),
      healthPath: '/api/fgcx/health',
      allowedPrefix: '/api/fgcx/',
    },
    fgee: {
      key: 'fgee',
      name: 'FINDIT Global AI Economic Engine (FGEE)',
      baseUrl: (process.env.FGEE_ENGINE_URL || 'http://127.0.0.1:4200').replace(/\/+$/, ''),
      healthPath: '/api/fgee/health',
      allowedPrefix: '/api/fgee/',
    },
    fgdan: {
      key: 'fgdan',
      name: 'FINDIT Global Demand Acquisition Network (FGDAN)',
      baseUrl: (process.env.FGDAN_ENGINE_URL || 'http://127.0.0.1:4300').replace(/\/+$/, ''),
      healthPath: '/api/fgdan/health',
      allowedPrefix: '/api/fgdan/',
    },
  };
}

async function probeEngine(cfg: EngineConfig, timeoutMs = 1600) {
  const checkedAt = new Date().toISOString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`${cfg.baseUrl}${cfg.healthPath}`, {
      method: 'GET',
      signal: controller.signal,
    });
    return {
      key: cfg.key,
      name: cfg.name,
      baseUrl: cfg.baseUrl,
      reachable: resp.ok,
      httpStatus: resp.status,
      checkedAt,
      error: resp.ok ? null : `HTTP ${resp.status}`,
    };
  } catch (err) {
    return {
      key: cfg.key,
      name: cfg.name,
      baseUrl: cfg.baseUrl,
      reachable: false,
      httpStatus: null,
      checkedAt,
      error: err instanceof Error ? err.message : 'Service unreachable',
    };
  } finally {
    clearTimeout(timer);
  }
}

export function createFaioeApp(customBaseUrls?: Partial<Record<'fgcx' | 'fgee' | 'fgdan', string>>): FaioeAppInstance {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const configs = getEngineConfigs();
  if (customBaseUrls?.fgcx) configs.fgcx.baseUrl = customBaseUrls.fgcx.replace(/\/+$/, '');
  if (customBaseUrls?.fgee) configs.fgee.baseUrl = customBaseUrls.fgee.replace(/\/+$/, '');
  if (customBaseUrls?.fgdan) configs.fgdan.baseUrl = customBaseUrls.fgdan.replace(/\/+$/, '');

  let activeTasksCount = 0;
  let lastSuccessAt: string | null = null;
  let lastSuccessSummary: string | null = null;
  let lastError: string | null = null;

  app.get('/api/faioe/status', async (_req: Request, res: Response) => {
    const [fgcx, fgee, fgdan] = await Promise.all([
      probeEngine(configs.fgcx),
      probeEngine(configs.fgee),
      probeEngine(configs.fgdan),
    ]);

    const probes = [fgcx, fgee, fgdan];
    const connectedCount = probes.filter((p) => p.reachable).length;
    const checkedAt = new Date().toISOString();

    let state: 'offline' | 'ready' | 'processing' | 'success' | 'error' = 'offline';
    let label = 'Offline';
    let detail = 'All 3 independent engines are unreachable right now.';

    if (activeTasksCount > 0) {
      state = 'processing';
      label = 'Processing';
      detail = `Executing ${activeTasksCount} active engine operation(s).`;
    } else if (connectedCount === 0) {
      state = 'offline';
      label = 'Offline';
      detail = 'Independent Opportunity Engine services (ports 4100/4200/4300) are not running.';
    } else if (lastError) {
      state = 'error';
      label = 'Attention Required';
      detail = lastError;
    } else if (lastSuccessAt) {
      state = 'success';
      label = 'Last Run Succeeded';
      detail = lastSuccessSummary || `Verified completion across ${connectedCount}/3 active services.`;
    } else {
      state = 'ready';
      label = 'Ready';
      detail = `${connectedCount}/3 independent Opportunity Engine services online and idle.`;
    }

    res.json({
      state,
      label,
      detail,
      checkedAt,
      lastSuccessAt,
      lastSuccessSummary,
      lastError,
      engines: { fgcx, fgee, fgdan },
      connectedCount,
      totalCount: 3,
    });
  });

  // Strict allowlisted proxy to independent engine servers (never modifies existing marketplace files/DB)
  app.all('/api/faioe/bridge/:engine/*', async (req: Request, res: Response) => {
    const engineKey = String(req.params.engine || '').toLowerCase() as 'fgcx' | 'fgee' | 'fgdan';
    const cfg = configs[engineKey];
    if (!cfg) {
      res.status(404).json({ error: 'Unknown target engine.' });
      return;
    }

    const wildcard = String((req.params as Record<string, string>)['0'] || '').replace(/^\/+/, '');
    const targetPath = `/${wildcard}`;
    if (!targetPath.startsWith(cfg.allowedPrefix) || targetPath.includes('..') || targetPath.includes('://')) {
      res.status(403).json({ error: 'Disallowed bridge target path.' });
      return;
    }

    const queryIdx = req.originalUrl.indexOf('?');
    const queryStr = queryIdx >= 0 ? req.originalUrl.slice(queryIdx) : '';
    const targetUrl = `${cfg.baseUrl}${targetPath}${queryStr}`;

    const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
    if (isMutation) activeTasksCount += 1;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: isMutation && req.body ? JSON.stringify(req.body) : undefined,
        signal: controller.signal,
      });

      const rawText = await upstream.text();
      let parsed: unknown = rawText;
      try {
        parsed = rawText ? JSON.parse(rawText) : {};
      } catch {
        parsed = { raw: rawText };
      }

      if (isMutation) {
        if (upstream.ok) {
          lastSuccessAt = new Date().toISOString();
          lastSuccessSummary = `${cfg.key.toUpperCase()} ${req.method} ${targetPath} succeeded (${upstream.status})`;
          lastError = null;
        } else {
          lastError = `${cfg.key.toUpperCase()} ${targetPath} returned HTTP ${upstream.status}`;
        }
      }

      res.status(upstream.status).json(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Target engine offline';
      if (isMutation) {
        lastError = `${cfg.key.toUpperCase()} unreachable: ${msg}`;
      }
      res.status(503).json({
        error: `${cfg.name} is offline or unreachable (${msg}).`,
        engineOffline: true,
      });
    } finally {
      clearTimeout(timer);
      if (isMutation) activeTasksCount = Math.max(0, activeTasksCount - 1);
    }
  });

  app.post('/api/faioe/status/clear-error', (_req: Request, res: Response) => {
    lastError = null;
    res.json({ ok: true });
  });

  const distDir = path.resolve(process.cwd(), 'findit-ai-opportunity-engine/dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app };
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isEntrypoint) {
  const port = Number(process.env.FAIOE_PORT || 4400);
  const { app } = createFaioeApp();
  app.listen(port, () => {
    console.log(`FINDIT AI Opportunity Engine standalone launcher running on http://localhost:${port}`);
  });
}
