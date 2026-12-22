import type { Response } from 'express';
export const ok = (res: Response, data: unknown, status = 200) => res.status(status).json({ data });
export function httpError(status: number, message: string) { return Object.assign(new Error(message), { status }); }
export async function assertOwned(prisma: any, model: string, id: string, userId: string) {
  const row = await prisma[model].findFirst({ where: { id, userId }, select: { id: true } });
  if (!row) throw httpError(404, 'Record not found.');
  return row;
}
