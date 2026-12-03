import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getHealthPayload,
  handleLowesPricingRequest,
  handleLowesProductLookupRequest,
} from './src/lib/lowesPricingServer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
  const port = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json(getHealthPayload());
  });

  app.post('/api/lowes-pricing', async (req: Request, res: Response) => {
    const result = await handleLowesPricingRequest(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/lowes-product-lookup', async (req: Request, res: Response) => {
    const result = await handleLowesProductLookupRequest(req.body);
    res.status(result.status).json(result.body);
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(indexHtml);
    });
  }

  const host = process.env.HOST?.trim();
  const onListen = () => {
    console.log(`CHYBA Shed Estimator server listening on http://localhost:${port} (${isProd ? 'prod' : 'dev'})`);
  };
  if (host) {
    app.listen(port, host, onListen);
  } else {
    app.listen(port, onListen);
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
