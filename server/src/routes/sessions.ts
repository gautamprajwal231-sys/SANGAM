import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import type { AuthRequest } from '../middleware/auth.js';
import { httpError, ok } from '../utils/http.js';
import { logActivity } from '../services/activity.js';

const router = Router();
const sessionSchema = z.object({ projectId: z.string().uuid(), gmailAccountId: z.string().uuid().nullable().optional(), aiToolId: z.string().uuid().nullable().optional(), title: z.string().min(2).max(160), description: z.string().max(5000).optional(), completed: z.string().max(5000).optional(), incomplete: z.string().max(5000).optional(), problems: z.string().max(5000).optional(), decisions: z.string().max(5000).optional(), conversationUrl: z.string().url().or(z.literal('')).nullable().optional(), repositoryUrl: z.string().url().or(z.literal('')).nullable().optional(), startedAt: z.string().datetime().optional(), endedAt: z.string().datetime().nullable().optional(), durationMinutes: z.number().int().min(0).max(100000).optional(), nextTask: z.string().max(3000).optional(), notes: z.string().max(5000).optional() });
async function checkSessionRelations(userId: string, projectId: string, gmailAccountId?: string | null, aiToolId?: string | null) {
  const [project, account, tool] = await Promise.all([
    prisma.project.findFirst({ where: { id: projectId, userId }, select: { id: true } }),
    gmailAccountId ? prisma.gmailAccount.findFirst({ where: { id: gmailAccountId, userId }, select: { id: true } }) : null,
    aiToolId ? prisma.aITool.findFirst({ where: { id: aiToolId, userId }, select: { id: true } }) : null,
  ]);
  if (!project || (gmailAccountId && !account) || (aiToolId && !tool)) throw httpError(400, 'Choose a project, email account and tool from your own workspace.');
}
router.get('/', async (req: AuthRequest, res) => {
  const { projectId, q, page = '1', limit = '30' } = req.query as Record<string, string>;
  const take = Math.min(Math.max(Number(limit) || 30, 1), 100), skip = (Math.max(Number(page) || 1, 1) - 1) * take;
  const where: any = { userId: req.userId, ...(projectId ? { projectId } : {}) };
  if (q) where.OR = [{ title: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }, { nextTask: { contains: q, mode: 'insensitive' } }, { notes: { contains: q, mode: 'insensitive' } }];
  const [items, total] = await Promise.all([prisma.workSession.findMany({ where, include: { project: true, gmailAccount: true, aiTool: true }, orderBy: { startedAt: 'desc' }, take, skip }), prisma.workSession.count({ where })]);
  ok(res, { items, pagination: { page: Number(page), limit: take, total, pages: Math.ceil(total / take) } });
});
router.post('/', async (req: AuthRequest, res) => {
  const body = sessionSchema.parse(req.body); await checkSessionRelations(req.userId!, body.projectId, body.gmailAccountId, body.aiToolId);
  const { startedAt, endedAt, ...rest } = body;
  if (rest.conversationUrl === '') rest.conversationUrl = null;
  if (rest.repositoryUrl === '') rest.repositoryUrl = null;
  const data = await prisma.workSession.create({ data: { ...rest, userId: req.userId!, startedAt: startedAt ? new Date(startedAt) : undefined, endedAt: endedAt ? new Date(endedAt) : null }, include: { gmailAccount: true, aiTool: true, project: true } });
  await prisma.project.update({ where: { id: data.projectId }, data: { lastActivityAt: new Date(), status: 'IN_PROGRESS' } });
  if (data.gmailAccountId) await prisma.gmailAccount.update({ where: { id: data.gmailAccountId }, data: { lastUsedAt: new Date() } });
  await logActivity(req.userId!, 'work_session_saved', `Saved session: ${data.title}`, data.projectId);
  ok(res, data, 201);
});
router.patch('/:id', async (req: AuthRequest, res) => {
  const body = sessionSchema.partial().omit({ projectId: true }).extend({ endedAt: z.string().datetime().nullable().optional() }).parse(req.body);
  const existing = await prisma.workSession.findFirst({ where: { id: req.params.id, userId: req.userId } }); if (!existing) throw httpError(404, 'Work session not found.');
  if ((body.gmailAccountId ?? existing.gmailAccountId) || (body.aiToolId ?? existing.aiToolId)) await checkSessionRelations(req.userId!, existing.projectId, body.gmailAccountId ?? existing.gmailAccountId, body.aiToolId ?? existing.aiToolId);
  const data = await prisma.workSession.update({ where: { id: existing.id }, data: { ...body, ...(body.startedAt ? { startedAt: new Date(body.startedAt) } : {}), conversationUrl: body.conversationUrl === '' ? null : body.conversationUrl, repositoryUrl: body.repositoryUrl === '' ? null : body.repositoryUrl, ...(body.endedAt !== undefined ? { endedAt: body.endedAt ? new Date(body.endedAt) : null } : {}) } });
  ok(res, data);
});
router.delete('/:id', async (req: AuthRequest, res) => {
  const existing = await prisma.workSession.findFirst({ where: { id: req.params.id, userId: req.userId } }); if (!existing) throw httpError(404, 'Work session not found.');
  await prisma.workSession.delete({ where: { id: existing.id } }); ok(res, { deleted: true });
});
export default router;
