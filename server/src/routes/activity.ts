import { Router } from 'express';
import { prisma } from '../config/db.js';
import type { AuthRequest } from '../middleware/auth.js';
import { ok } from '../utils/http.js';
const router = Router();
router.get('/', async (req: AuthRequest, res) => {
 const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
 const rows = await prisma.activityLog.findMany({ where: { userId: req.userId }, include: { project: true }, orderBy: { createdAt: 'desc' }, take: limit }); ok(res, rows);
});
export default router;
