import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import type { AuthRequest } from '../middleware/auth.js';
import { httpError, ok } from '../utils/http.js';
import { logActivity } from '../services/activity.js';
import { matchesSearch } from '../services/search.js';

const router = Router();
const includeProject = { gmailAccounts: { include: { gmailAccount: true } }, aiTools: { include: { aiTool: true } }, _count: { select: { workSessions: true, credits: true } } };
const searchIncludeProject = { ...includeProject, workSessions: { select: { title: true, description: true, completed: true, incomplete: true, problems: true, decisions: true, nextTask: true, notes: true } } };
const projectBody = z.object({
  name: z.string().min(2).max(140), description: z.string().max(5000).optional(), category: z.string().max(80).optional(), source: z.string().min(2).max(40).optional(),
  status: z.enum(['PLANNING','NOT_STARTED','IN_PROGRESS','PAUSED','COMPLETED','ARCHIVED']).optional(), priority: z.enum(['LOW','MEDIUM','HIGH','URGENT']).optional(), tags: z.array(z.string().max(40)).max(25).optional(),
  startDate: z.string().datetime().nullable().optional(), expectedCompletionAt: z.string().datetime().nullable().optional(), repositoryUrl: z.string().url().or(z.literal('')).nullable().optional(), deploymentUrl: z.string().url().or(z.literal('')).nullable().optional(), documentationUrl: z.string().url().or(z.literal('')).nullable().optional(),
  gmailAccountIds: z.array(z.string().uuid()).optional(), aiToolIds: z.array(z.string().uuid()).optional(),
});
async function validateRelations(userId: string, gmailIds: string[] = [], toolIds: string[] = []) {
  const [g, t] = await Promise.all([
    prisma.gmailAccount.count({ where: { userId, id: { in: gmailIds } } }),
    prisma.aITool.count({ where: { userId, id: { in: toolIds } } }),
  ]);
  if (g !== new Set(gmailIds).size || t !== new Set(toolIds).size) throw httpError(400, 'One or more linked email accounts or AI tools do not belong to this workspace.');
}
router.get('/', async (req: AuthRequest, res) => {
  const { q, status, source, gmailAccountId, aiToolId, page = '1', limit = '50' } = req.query as Record<string, string>;
  const take = Math.min(Math.max(Number(limit) || 50, 1), 100), skip = (Math.max(Number(page) || 1, 1) - 1) * take;
  const where: any = { userId: req.userId };
  if (status) where.status = status.toUpperCase();
  if (source) where.source = source.toLowerCase();
  if (gmailAccountId) where.gmailAccounts = { some: { gmailAccountId } };
  if (aiToolId) where.aiTools = { some: { aiToolId } };
  let rows = await prisma.project.findMany({ where, include: q?.trim() ? searchIncludeProject : includeProject, orderBy: { lastActivityAt: 'desc' }, ...(q?.trim() ? { take: 1000 } : { take, skip }) });
  if (q?.trim()) rows = rows.filter((p) => matchesSearch(p, q));
  const total = q?.trim() ? rows.length : await prisma.project.count({ where });
  if (q?.trim()) rows = rows.slice(skip, skip + take);
  ok(res, { items: rows, pagination: { page: Math.max(Number(page) || 1, 1), limit: take, total, pages: Math.ceil(total / take) } });
});
router.post('/', async (req: AuthRequest, res) => {
  const body = projectBody.parse(req.body); await validateRelations(req.userId!, body.gmailAccountIds, body.aiToolIds);
  const { gmailAccountIds = [], aiToolIds = [], startDate, expectedCompletionAt, ...fields } = body;
  const data = await prisma.project.create({ data: {
    ...fields, repositoryUrl: fields.repositoryUrl || null, deploymentUrl: fields.deploymentUrl || null, documentationUrl: fields.documentationUrl || null, userId: req.userId!, startDate: startDate ? new Date(startDate) : undefined, expectedCompletionAt: expectedCompletionAt ? new Date(expectedCompletionAt) : undefined,
    gmailAccounts: { create: gmailAccountIds.map((gmailAccountId) => ({ gmailAccountId })) }, aiTools: { create: aiToolIds.map((aiToolId) => ({ aiToolId })) },
  }, include: includeProject });
  await logActivity(req.userId!, 'project_created', `Created ${data.name}`, data.id);
  ok(res, data, 201);
});
router.get('/:id', async (req: AuthRequest, res) => {
  const data = await prisma.project.findFirst({ where: { id: req.params.id, userId: req.userId }, include: { ...includeProject, workSessions: { orderBy: { startedAt: 'desc' }, take: 20, include: { gmailAccount: true, aiTool: true } } } });
  if (!data) throw httpError(404, 'Project not found.'); ok(res, data);
});
router.get('/:id/resume', async (req: AuthRequest, res) => {
  const project = await prisma.project.findFirst({ where: { id: req.params.id, userId: req.userId }, include: { gmailAccounts: { include: { gmailAccount: true } }, aiTools: { include: { aiTool: true } } } });
  if (!project) throw httpError(404, 'Project not found.');
  const last = await prisma.workSession.findFirst({ where: { projectId: project.id, userId: req.userId }, orderBy: { startedAt: 'desc' }, include: { gmailAccount: true, aiTool: true } });
  ok(res, {
    project: { id: project.id, name: project.name, status: project.status },
    lastUsedGmail: last?.gmailAccount?.email ?? project.gmailAccounts[0]?.gmailAccount.email ?? null,
    lastUsedTool: last?.aiTool?.name ?? project.aiTools[0]?.aiTool.name ?? null,
    whatWasWorkingOn: last?.description ?? '', completed: last?.completed ?? '', incomplete: last?.incomplete ?? '', problems: last?.problems ?? '',
    importantDecisions: last?.decisions ?? '', nextTask: last?.nextTask ?? '', notes: last?.notes ?? '', lastSessionDate: last?.startedAt ?? project.lastActivityAt,
    conversationUrl: last?.conversationUrl ?? null, repositoryUrl: last?.repositoryUrl ?? project.repositoryUrl,
  });
});
router.patch('/:id', async (req: AuthRequest, res) => {
  const body = projectBody.partial().parse(req.body);
  const existing = await prisma.project.findFirst({ where: { id: req.params.id, userId: req.userId } }); if (!existing) throw httpError(404, 'Project not found.');
  await validateRelations(req.userId!, body.gmailAccountIds, body.aiToolIds);
  const { gmailAccountIds, aiToolIds, startDate, expectedCompletionAt, ...fields } = body;
  const data = await prisma.project.update({ where: { id: existing.id }, data: {
    ...fields,
    ...(fields.repositoryUrl !== undefined ? { repositoryUrl: fields.repositoryUrl || null } : {}),
    ...(fields.deploymentUrl !== undefined ? { deploymentUrl: fields.deploymentUrl || null } : {}),
    ...(fields.documentationUrl !== undefined ? { documentationUrl: fields.documentationUrl || null } : {}),
    ...(startDate !== undefined ? { startDate: startDate ? new Date(startDate) : null } : {}),
    ...(expectedCompletionAt !== undefined ? { expectedCompletionAt: expectedCompletionAt ? new Date(expectedCompletionAt) : null } : {}),
    ...(gmailAccountIds ? { gmailAccounts: { deleteMany: {}, create: gmailAccountIds.map((gmailAccountId) => ({ gmailAccountId })) } } : {}),
    ...(aiToolIds ? { aiTools: { deleteMany: {}, create: aiToolIds.map((aiToolId) => ({ aiToolId })) } } : {}),
  }, include: includeProject });
  await logActivity(req.userId!, 'project_updated', `Updated ${data.name}`, data.id); ok(res, data);
});
router.delete('/:id', async (req: AuthRequest, res) => {
  const existing = await prisma.project.findFirst({ where: { id: req.params.id, userId: req.userId } }); if (!existing) throw httpError(404, 'Project not found.');
  await prisma.project.delete({ where: { id: existing.id } }); ok(res, { deleted: true });
});
export default router;
