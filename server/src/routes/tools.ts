import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import type { AuthRequest } from '../middleware/auth.js';
import { ok, httpError } from '../utils/http.js';

const router = Router();
const builtins = [
  ['GitHub','github','https://github.com','Code hosting and collaboration'],
  ['Lovable','lovable','https://lovable.dev','AI app builder'],
  ['Bolt','bolt','https://bolt.new','AI full-stack app builder'],
  ['Google Antigravity','antigravity','https://antigravity.google','AI-powered development environment'],
  ['Replit','replit','https://replit.com','Browser-based development environment'],
  ['v0','v0','https://v0.dev','AI UI and app generation'],
  ['Cursor','cursor','https://cursor.com','AI code editor'],
  ['Windsurf','windsurf','https://windsurf.com','AI development environment'],
  ['ChatGPT','chatgpt','https://chatgpt.com','AI assistant'],
  ['Claude','claude','https://claude.ai','AI assistant'],
  ['Gemini','gemini','https://gemini.google.com','AI assistant'],
];
export async function ensureDefaultTools(userId: string) {
  for (const [name, slug, websiteUrl, description] of builtins) {
    await prisma.aITool.upsert({ where: { userId_slug: { userId, slug } }, create: { userId, name, slug, websiteUrl, description }, update: {} });
  }
}
const schema = z.object({ name: z.string().min(2).max(80), websiteUrl: z.string().url().optional().or(z.literal('')), logoUrl: z.string().url().optional().or(z.literal('')), description: z.string().max(500).optional(), category: z.string().max(80).optional(), status: z.enum(['ACTIVE','INACTIVE']).optional() });
router.get('/', async (req: AuthRequest, res) => {
  await ensureDefaultTools(req.userId!);
  ok(res, await prisma.aITool.findMany({ where: { userId: req.userId }, orderBy: [{ status: 'asc' }, { name: 'asc' }], include: { _count: { select: { projects: true, sessions: true } } } }));
});
router.post('/', async (req: AuthRequest, res) => {
  const body = schema.parse(req.body); const slug = body.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const data = await prisma.aITool.create({ data: { ...body, websiteUrl: body.websiteUrl || null, logoUrl: body.logoUrl || null, slug, userId: req.userId! } });
  ok(res, data, 201);
});
router.patch('/:id', async (req: AuthRequest, res) => {
  const body = schema.partial().parse(req.body);
  const existing = await prisma.aITool.findFirst({ where: { id: req.params.id, userId: req.userId } });
  if (!existing) throw httpError(404, 'AI tool not found.');
  const data = await prisma.aITool.update({ where: { id: existing.id }, data: { ...body, websiteUrl: body.websiteUrl === '' ? null : body.websiteUrl, logoUrl: body.logoUrl === '' ? null : body.logoUrl } });
  ok(res, data);
});
router.delete('/:id', async (req: AuthRequest, res) => {
  const existing = await prisma.aITool.findFirst({ where: { id: req.params.id, userId: req.userId } });
  if (!existing) throw httpError(404, 'AI tool not found.');
  await prisma.aITool.delete({ where: { id: existing.id } }); ok(res, { deleted: true });
});
export default router;
