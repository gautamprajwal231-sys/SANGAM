import { prisma } from '../config/db.js';
import { Prisma } from '@prisma/client';
export async function logActivity(userId: string, action: string, detail: string, projectId?: string, metadata: Prisma.InputJsonValue = {}) {
  return prisma.activityLog.create({ data: { userId, action, detail, projectId, metadata } });
}
