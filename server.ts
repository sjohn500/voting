import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';

const app = express();
const port = Number(process.env.PORT) || 3000;
const distDir = path.resolve(import.meta.dirname, 'dist');

app.get('/healthz', (_req: Request, res: Response) => {
  res.status(200).json({ ok: true });
});

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: 'index.html' }));

  app.get('/{*splat}', (_req: Request, res: Response) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/{*splat}', (_req: Request, res: Response) => {
    res.status(503).send('Build output not found. Run npm run build first.');
  });
}

app.listen(port, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${port}`);
});
