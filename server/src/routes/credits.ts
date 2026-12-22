import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import type { AuthRequest } from '../middleware/auth.js';
import { httpError, ok } from '../utils/http.js';
import { logActivity } from '../services/activity.js';
const router = Router();
const schema = z.object({ projectId: z.string().uuid().nullable().optional(), gmailAccountId: z.string().uuid().nullable().optional(), aiToolId: z.string().uuid().nullable().optional(), creditsUsed: z.number().min(0).max(1e12), estimatedCost: z.number().min(0).max(1e12).optional(), usageDate: z.string().datetime().optional(), notes: z.string().max(2000).optional() });
router.get('/', async (req: AuthRequest, res) => {
 const items = await prisma.creditUsage.findMany({ where: { userId: req.userId }, include: { project: true, gmailAccount: true, aiTool: true }, orderBy: { usageDate: 'desc' }, take: 250 }); ok(res, items);
});
router.post('/', async (req: AuthRequest, res) => {
 const b = schema.parse(req.body);
 const [p,g,t] = await Promise.all([
  b.projectId ? prisma.project.findFirst({ where: { id: b.projectId, userId: req.userId } }) : null,
  b.gmailAccountId ? prisma.gmailAccount.findFirst({ where: { id: b.gmailAccountId, userId: req.userId } }) : null,
  b.aiToolId ? prisma.aITool.findFirst({ where: { id: b.aiToolId, userId: req.userId } }) : null,
 ]);
 if ((b.projectId && !p) || (b.gmailAccountId && !g) || (b.aiToolId && !t)) throw httpError(400, 'A selected project, email account or tool does not belong to this workspace.');
 const data = await prisma.creditUsage.create({ data: { ...b, userId: req.userId!, usageDate: b.usageDate ? new Date(b.usageDate) : undefined } });
 await logActivity(req.userId!, 'credits_recorded', `Recorded ${b.creditsUsed} credits`, b.projectId ?? undefined); ok(res, data, 201);
});
export default router;
