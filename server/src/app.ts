import 'express-async-errors';
import express from 'express';
import path from 'node:path';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import accounts from './routes/accounts.js';
import tools from './routes/tools.js';
import projects from './routes/projects.js';
import sessions from './routes/sessions.js';
import credits from './routes/credits.js';
import dashboard from './routes/dashboard.js';
import activity from './routes/activity.js';
import integrations from './routes/integrations.js';
import { ok } from './utils/http.js';
import type { AuthRequest } from './middleware/auth.js';

export const app = express();
// Render and other reverse-proxy hosts forward the original client address.
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: env.NODE_ENV === 'production' ? undefined : false }));
app.use(cors({ origin: env.WEB_ORIGIN.split(',').map((x) => x.trim()), credentials: true, methods: ['GET','POST','PATCH','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization'] }));
app.use(express.json({ limit: '1mb' }));
app.use(pinoHttp({ logger }));
app.use('/api/', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));

const openApi = {
  openapi: '3.0.3', info: { title: 'Trihub Workspace API', version: '2.0.0', description: 'Private workspace API. Supply a Supabase access token as a Bearer token.' },
  servers: [{ url: '/api/v1' }], security: [{ bearerAuth: [] }], components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: {
    '/health': { get: { summary: 'API health check', security: [], responses: { '200': { description: 'Healthy' } } } },
    '/me': { get: { summary: 'Current signed-in user' } },
    '/dashboard': { get: { summary: 'Private workspace analytics' } },
    '/gmail-accounts': { get: { summary: 'List workspace email identities' }, post: { summary: 'Add workspace email identity' } },
    '/ai-tools': { get: { summary: 'List AI tools' }, post: { summary: 'Add custom AI tool' } },
    '/projects': { get: { summary: 'Search and list projects' }, post: { summary: 'Create project' } },
    '/projects/{id}/resume': { get: { summary: 'Continue where you left off' } },
    '/work-sessions': { get: { summary: 'Work session history' }, post: { summary: 'Save work session' } },
    '/credits': { get: { summary: 'Credit history' }, post: { summary: 'Record usage' } },
    '/integrations/github/sync': { post: { summary: 'Import repositories using a temporary GitHub OAuth token' } },
  },
};
app.get('/api/v1/health', (_req, res) => ok(res, { status: 'ok', service: 'trihub-api', version: '2.0.0' }));
app.get('/api/v1/openapi.json', (_req, res) => res.json(openApi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApi, { explorer: true }));
app.use('/api/v1', requireAuth);
app.get('/api/v1/me', async (req: AuthRequest, res) => ok(res, { id: req.userId, email: req.userEmail }));
app.use('/api/v1/gmail-accounts', accounts);
app.use('/api/v1/ai-tools', tools);
app.use('/api/v1/projects', projects);
app.use('/api/v1/work-sessions', sessions);
app.use('/api/v1/credits', credits);
app.use('/api/v1/dashboard', dashboard);
app.use('/api/v1/activity', activity);
app.use('/api/v1/integrations', integrations);

// Runtime browser configuration: only public Supabase project values are exposed.
// Never add database URLs, service-role keys, OAuth client secrets, or other server secrets here.
app.get('/config.js', (_req, res) => {
  const publicConfig = {
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  };
  res.type('application/javascript').set('Cache-Control', 'no-store').send(
    `window.__TRIHUB_CONFIG__ = ${JSON.stringify(publicConfig)};`,
  );
});

// In production the same Node service serves the built React application and API.
// This keeps /api requests and browser authentication on one origin.
const webRoot = path.resolve(process.cwd(), 'dist');
app.use(express.static(webRoot, { index: false, maxAge: env.NODE_ENV === 'production' ? '1h' : 0 }));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(webRoot, 'index.html'), (error) => {
    if (error) next(error);
  });
});

app.use(notFound);
app.use(errorHandler);
