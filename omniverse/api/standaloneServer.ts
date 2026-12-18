import express from 'express';
import { createOmniverseRouter, getOrCreateOmniverseWorker } from './omniverseRouter.ts';

export function createStandaloneOmniverseServer() {
  const app = express();
  app.use('/api/omniverse', createOmniverseRouter());
  app.get('/omniverse', (_req, res) => {
    res.json({
      service: 'FINDIT_OMNIVERSE_ENGINE',
      message: 'Standalone Omniverse API & 24/7 Worker Server active.',
      apiBase: '/api/omniverse',
    });
  });
  return app;
}

const isMain =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.endsWith('standaloneServer.ts');

if (isMain) {
  const port = Number(process.env.OMNIVERSE_PORT || 3100);
  const app = createStandaloneOmniverseServer();
  const worker = getOrCreateOmniverseWorker();
  worker.startDaemon(30_000);

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`FINDIT OMNIVERSE standalone API + worker listening on http://0.0.0.0:${port}`);
  });

  const shutdown = () => {
    worker.stopDaemon();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
