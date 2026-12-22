import type { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { prisma } from '../config/db.js';

const authClient = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
export type AuthRequest = Request;

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const header = req.header('authorization');
    const token = header?.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Sign in to continue.' } });
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data.user) return res.status(401).json({ error: { code: 'INVALID_SESSION', message: 'Your session expired. Please sign in again.' } });
    req.userId = data.user.id;
    req.userEmail = data.user.email ?? null;
    await prisma.user.upsert({
      where: { id: data.user.id },
      create: { id: data.user.id, email: data.user.email ?? null, displayName: (data.user.user_metadata?.full_name ?? data.user.user_metadata?.name ?? null) as string | null },
      update: { email: data.user.email ?? null },
    });
    next();
  } catch (error) { next(error); }
}
