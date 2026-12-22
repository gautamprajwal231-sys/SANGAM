const APPS = ['github', 'lovable', 'bolt'];
const FILLER = 'maile mero ma mai a ai k ke kun kati haru project projects kaam banako banaeko banayeko banaye banyo gareko gare thiyo thiye the chha cha ho what which did do i have made make build built work on in from an of my show me list all account today aja yesterday hijo asti week ago day days'.split(' ');

export function search(projects, text) {
  const clean = text.toLowerCase()
    .replace(/git\s+hub/g, 'github')
    .replace(/(github|lovable|bolt)(\.new|\s*ai\b)?(ma|bata|ko)?\b/g, ' $1 ');
  const words = clean.split(/[^a-z0-9@.-]+/).filter(Boolean);
  const has = (w) => words.includes(w);
  const apps = APPS.filter(has);
  const day = has('today') || has('aja') ? 0 : has('yesterday') || has('hijo') ? 1 : has('asti') ? 2 : null;
  const week = has('week');
  const info = (p) => `${p.name} ${p.type} ${p.files.join(' ')} ${p.acct}`.toLowerCase();
  let terms = words.filter((w) => !APPS.includes(w) && !FILLER.includes(w));
  // In a question about an app or a date, ignore words that match no project.
  if (apps.length || day !== null || week) terms = terms.filter((t) => projects.some((p) => info(p).includes(t)));
  const rows = projects.filter((p) => (!apps.length || apps.includes(p.src))
    && (day === null || p.ago === day) && (!week || p.ago < 7)
    && terms.every((t) => info(p).includes(t)));
  return { rows, apps, day };
}
