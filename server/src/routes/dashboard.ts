import { Router } from 'express';
import { prisma } from '../config/db.js';
import type { AuthRequest } from '../middleware/auth.js';
import { ok } from '../utils/http.js';
const router = Router();
router.get('/', async (req: AuthRequest, res) => {
 const uid = req.userId!;
 const [projects, accounts, tools, sessions, completed, active, paused, credits, recentProjects, recentActivity, recentSessions] = await Promise.all([
  prisma.project.count({ where: { userId: uid } }), prisma.gmailAccount.count({ where: { userId: uid } }), prisma.aITool.count({ where: { userId: uid } }), prisma.workSession.count({ where: { userId: uid } }),
  prisma.project.count({ where: { userId: uid, status: 'COMPLETED' } }), prisma.project.count({ where: { userId: uid, status: 'IN_PROGRESS' } }), prisma.project.count({ where: { userId: uid, status: 'PAUSED' } }),
  prisma.creditUsage.aggregate({ where: { userId: uid }, _sum: { creditsUsed: true, estimatedCost: true } }),
  prisma.project.findMany({ where: { userId: uid }, orderBy: { lastActivityAt: 'desc' }, take: 5, include: { gmailAccounts: { include: { gmailAccount: true } }, aiTools: { include: { aiTool: true } }, _count: { select: { workSessions: true } } } }),
  prisma.activityLog.findMany({ where: { userId: uid }, orderBy: { createdAt: 'desc' }, take: 8, include: { project: true } }),
  prisma.workSession.findMany({ where: { userId: uid }, orderBy: { startedAt: 'desc' }, take: 5, include: { project: true, gmailAccount: true, aiTool: true } }),
 ]);
 const sourceGroups = await prisma.project.groupBy({ by: ['source'], where: { userId: uid }, _count: { _all: true } });
 const statusGroups = await prisma.project.groupBy({ by: ['status'], where: { userId: uid }, _count: { _all: true } });
 ok(res, { totals: { projects, accounts, tools, sessions, completed, active, paused, credits: credits._sum.creditsUsed ?? 0, estimatedCost: credits._sum.estimatedCost ?? 0 }, projectsBySource: sourceGroups.map(x => ({ source: x.source, count: x._count._all })), projectsByStatus: statusGroups.map(x => ({ status: x.status, count: x._count._all })), recentProjects, recentActivity, recentSessions });
});
export default router;
