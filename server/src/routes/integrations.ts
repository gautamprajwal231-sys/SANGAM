import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import type { AuthRequest } from '../middleware/auth.js';
import { httpError, ok } from '../utils/http.js';
import { logActivity } from '../services/activity.js';
const router = Router();
const syncSchema = z.object({ providerToken: z.string().min(20).max(5000), gmailAccountId: z.string().uuid().nullable().optional() });

function detectSource(repo: any) {
  const text = `${repo.name ?? ''} ${repo.description ?? ''} ${(repo.topics ?? []).join(' ')}`.toLowerCase();
  if (/\blovable\b/.test(text)) return 'lovable';
  if (/\bbolt(?:\.new)?\b/.test(text) || (repo.topics ?? []).includes('bolt')) return 'bolt';
  return 'github';
}
function detectCategory(repo: any) {
  const text = `${repo.name} ${repo.description ?? ''} ${(repo.topics ?? []).join(' ')}`.toLowerCase();
  if (/mobile|android|ios|react-native|flutter/.test(text)) return 'Mobile app';
  if (/api|backend|server/.test(text)) return 'Backend / API';
  if (/dashboard|admin|analytics/.test(text)) return 'Dashboard';
  if (/website|web|landing/.test(text)) return 'Website';
  return repo.language ? `${repo.language} project` : 'Software project';
}
router.post('/github/sync', async (req: AuthRequest, res) => {
  const { providerToken, gmailAccountId } = syncSchema.parse(req.body);
  if (gmailAccountId) {
    const account = await prisma.gmailAccount.findFirst({ where: { id: gmailAccountId, userId: req.userId }, select: { id: true } });
    if (!account) throw httpError(400, 'Selected Gmail identity is not in this workspace.');
  }
  const gh = async (path: string) => {
    const r = await fetch(`https://api.github.com${path}`, { headers: { Authorization: `Bearer ${providerToken}`, 'User-Agent': 'Trihub-Workspace', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
    if (!r.ok) throw httpError(r.status === 401 ? 401 : 502, r.status === 401 ? 'GitHub connection expired. Reconnect GitHub.' : `GitHub returned ${r.status}. Please try again later.`);
    return r.json() as Promise<any>;
  };
  const me = await gh('/user');
  const repos = await gh('/user/repos?sort=pushed&per_page=100&affiliation=owner,collaborator,organization_member');
  let imported = 0;
  for (const repo of repos) {
    const pushed = repo.pushed_at ? new Date(repo.pushed_at) : new Date(repo.updated_at);
    const source = detectSource(repo);
    const data: any = {
      name: repo.name, description: repo.description ?? '', category: detectCategory(repo), source,
      status: 'IN_PROGRESS', priority: 'MEDIUM', tags: [...(repo.topics ?? []), ...(repo.language ? [repo.language.toLowerCase()] : [])].slice(0, 25),
      repositoryUrl: repo.html_url, deploymentUrl: repo.homepage || null, lastActivityAt: pushed, externalId: `github:${repo.id}`,
    };
    const existing = await prisma.project.findFirst({ where: { userId: req.userId, externalId: data.externalId }, select: { id: true } });
    const project = existing
      ? await prisma.project.update({ where: { id: existing.id }, data })
      : await prisma.project.create({ data: { ...data, userId: req.userId! } });

    const platformTool = await prisma.aITool.findFirst({ where: { userId: req.userId, slug: source }, select: { id: true } });
    if (platformTool) await prisma.projectAITool.upsert({
      where: { projectId_aiToolId: { projectId: project.id, aiToolId: platformTool.id } },
      create: { projectId: project.id, aiToolId: platformTool.id }, update: {},
    });
    if (gmailAccountId) await prisma.projectGmailAccount.upsert({
      where: { projectId_gmailAccountId: { projectId: project.id, gmailAccountId } },
      create: { projectId: project.id, gmailAccountId }, update: {},
    });
    imported += 1;
  }
  await logActivity(req.userId!, 'github_synced', `Imported ${imported} repositories from GitHub (${me.login})`);
  ok(res, { imported, githubUsername: me.login, message: `Synced ${imported} repositories. Lovable/Bolt projects are classified when their repository metadata identifies the builder.` });
});
export default router;
