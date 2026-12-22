const stopWords = new Set([
  'maile','mero','ma','kun','kuna','ke','k','project','projects','banako','banayeko','banaye','banaeko','baneko','banyo','gareko','gare','garya','thiyo','samma','aile','aajai','this','last','samma','kaam','mero','the','chha','cha','ho','hijo','aja','aaja','asti','paila','ahile','show','me','my','which','what','did','do','i','have','made','make','built','build','work','on','in','from','the','all','list','of','please','any','apps','app','platform','ya','ra','ani','ko','bata','lai','mero','kati','haru','garya','thiyo','samma','aile','aajai','this','last','samma','kaam','mero'
]);
const aliases: Record<string, string> = { 'git hub':'github', 'github':'github', 'lovable ai':'lovable', 'lovable':'lovable', 'bolt ai':'bolt', 'bolt.new':'bolt', 'bolt':'bolt', 'antigravity':'antigravity' };

export function parseNaturalQuery(raw: string) {
  let q = raw.toLowerCase().replace(/[?.,!]/g, ' ').replace(/\s+/g, ' ').trim();
  q = q.replace(/git\s+hub/g, 'github').replace(/bolt\s*\.\s*new/g, 'bolt').replace(/lovable\s+ai/g, 'lovable').replace(/bolt\s+ai/g, 'bolt');
  const platforms = ['github','lovable','bolt','antigravity'].filter((p) => new RegExp(`\\b${p}\\b`).test(q));
  const day = /\b(today|aja|aaja)\b/.test(q) ? 'today' : /\b(yesterday|hijo)\b/.test(q) ? 'yesterday' : /\b(asti|day before yesterday)\b/.test(q) ? 'twoDaysAgo' : null;
  const lastWeek = /\b(last week|this week|week)\b/.test(q);
  const tokens = q.split(/[^a-z0-9@._-]+/).filter(Boolean).filter((w) => !stopWords.has(w) && !platforms.includes(w) && !['today','aja','aaja','yesterday','hijo','asti','week','last'].includes(w));
  return { platforms, day, lastWeek, tokens };
}

function kathmanduDay(value: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(value);
  const get = (type: string) => Number(parts.find((x) => x.type === type)?.value || 0);
  return Date.UTC(get('year'), get('month') - 1, get('day'));
}

export function matchesSearch(project: any, raw: string, now = new Date()) {
  const parsed = parseNaturalQuery(raw);
  const linkedPlatforms = [String(project.source).toLowerCase(), ...(project.aiTools ?? []).map((x: any) => String(x.aiTool?.slug ?? x.aiTool?.name ?? '').toLowerCase())];
  if (parsed.platforms.length && !parsed.platforms.some((platform) => linkedPlatforms.some((value) => value === platform || value.includes(platform)))) return false;
  const fields = [project.name, project.description, project.category, project.repositoryUrl, project.deploymentUrl, ...(project.tags ?? []), ...(project.gmailAccounts ?? []).map((x: any) => x.gmailAccount?.email), ...(project.aiTools ?? []).map((x: any) => x.aiTool?.name), ...(project.workSessions ?? []).flatMap((x: any) => [x.title, x.description, x.completed, x.incomplete, x.problems, x.decisions, x.nextTask, x.notes])].filter(Boolean).join(' ').toLowerCase();
  if (!parsed.tokens.every((token) => fields.includes(token))) return false;
  const last = project.lastActivityAt ? new Date(project.lastActivityAt) : new Date(project.updatedAt);
  const days = Math.floor((kathmanduDay(now) - kathmanduDay(last)) / 86400000);
  if (parsed.day === 'today' && days !== 0) return false;
  if (parsed.day === 'yesterday' && days !== 1) return false;
  if (parsed.day === 'twoDaysAgo' && days !== 2) return false;
  if (parsed.lastWeek && days > 7) return false;
  return true;
}
