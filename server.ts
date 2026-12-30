import express from 'express';
import { handle } from './server/api';
import { mountGoogleHealth } from './server/googleHealth';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '5mb' }));

for (const [path, route] of [['/api/recipe-import', 'recipe'], ['/api/meal/analyze', 'meal']] as const) {
  app.post(path, async (req, res) => {
    const r = await handle(route, req.body, { ip: req.ip ?? 'onbekend', origin: req.headers.origin, host: req.headers.host });
    res.status(r.status).json(r.body);
  });
}
mountGoogleHealth(app);
app.use('/api', (_req, res) => { res.status(404).json({ error: 'Onbekend adres.' }); });

if (process.env.NODE_ENV === 'production') {
  app.use(express.static('dist'));
  app.use((_req, res) => { res.sendFile('index.html', { root: 'dist' }); });
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
}

app.use((_err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(400).json({ error: 'De aanvraag kon niet gelezen worden.' });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`VYRA draait op http://localhost:${port}`));
