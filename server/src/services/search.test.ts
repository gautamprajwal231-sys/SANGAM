import { describe, expect, it } from 'vitest';
import { matchesSearch, parseNaturalQuery } from './search.js';

describe('natural project search', () => {
  it('understands a common Nepali/Hinglish yesterday query across the three platforms', () => {
    const parsed = parseNaturalQuery('maile hijo lovable ya bolt ya github ma kun project banako');
    expect(parsed.platforms).toEqual(['github', 'lovable', 'bolt']);
    expect(parsed.day).toBe('yesterday');
    expect(parsed.tokens).toEqual([]);
  });

  it('normalizes Bolt.new and Git Hub aliases', () => {
    expect(parseNaturalQuery('Git Hub ma Bolt.new project').platforms).toEqual(['github', 'bolt']);
  });

  it('matches date phrases using Asia/Kathmandu day boundaries', () => {
    const project = { source: 'lovable', name: 'Portfolio builder', lastActivityAt: '2026-12-21T10:00:00.000Z', tags: [], gmailAccounts: [], aiTools: [] };
    const now = new Date('2026-12-22T12:00:00.000Z');
    expect(matchesSearch(project, 'hijo lovable ma kun project banako', now)).toBe(true);
    expect(matchesSearch(project, 'aaja lovable project', now)).toBe(false);
  });

  it('searches associated AI tool names as well as the project source', () => {
    const project = { source: 'github', name: 'Workspace dashboard', description: '', category: 'Web app', tags: [], repositoryUrl: '', deploymentUrl: '', lastActivityAt: new Date(), gmailAccounts: [], aiTools: [{ aiTool: { name: 'Lovable' } }] };
    expect(matchesSearch(project, 'Lovable project')).toBe(true);
  });
});
