import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import type { AuthRequest } from '../middleware/auth.js';
import { ok, httpError } from '../utils/http.js';
import { logActivity } from '../services/activity.js';

const router = Router();
const schema = z.object({ email: z.string().email().max(254), displayName: z.string().max(100).optional(), description: z.string().max(500).optional(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), notes: z.string().max(2000).optional() });
router.get('/', async (req: AuthRequest, res) => {
  const data = await prisma.gmailAccount.findMany({ where: { userId: req.userId }, orderBy: { createdAt: 'desc' }, include: { _count: { select: { projects: true, sessions: true } } } });
  ok(res, data);
});
router.post('/', async (req: AuthRequest, res) => {
  const body = schema.parse(req.body);
  const data = await prisma.gmailAccount.create({ data: { ...body, userId: req.userId! } });
  await logActivity(req.userId!, 'gmail_account_added', `Added workspace email ${data.email}`);
  ok(res, data, 201);
});
router.patch('/:id', async (req: AuthRequest, res) => {
  const body = schema.partial().extend({ status: z.enum(['ACTIVE','INACTIVE']).optional() }).parse(req.body);
  const existing = await prisma.gmailAccount.findFirst({ where: { id: req.params.id, userId: req.userId } });
  if (!existing) throw httpError(404, 'Email account not found.');
  const data = await prisma.gmailAccount.update({ where: { id: existing.id }, data: body });
  ok(res, data);
});
router.delete('/:id', async (req: AuthRequest, res) => {
  const existing = await prisma.gmailAccount.findFirst({ where: { id: req.params.id, userId: req.userId } });
  if (!existing) throw httpError(404, 'Email account not found.');
  await prisma.gmailAccount.delete({ where: { id: existing.id } });
  ok(res, { deleted: true });
});
export default router;
