/** Percentuálna bilancia mládežníckych A družstiev za sezónu (prehľad portálu). */

export interface SummaryMatch {
  categoryCode: string;
  teamName: string;
  state: string;
  startAt: Date;
  scoreUs: number | null;
  scoreThem: number | null;
}

export interface TeamSummary {
  code: string;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
}

const DAY = 24 * 3600 * 1000;

export function summarizeSeason(matches: SummaryMatch[], now = new Date()): { teams: TeamSummary[]; missing: number } {
  const teams = new Map<string, TeamSummary>();
  let missing = 0;
  for (const m of matches) {
    // len U kategórie, B družstvá sa do štatistiky nezapočítavajú
    if (!/^U\d+$/.test(m.categoryCode) || /\sB$/.test(m.teamName.trim()) || m.state === 'CANCELLED') continue;
    const old = now.getTime() - m.startAt.getTime() > DAY;
    // zápas, ktorý ostal „naživo" viac ako deň, sa už skončil
    const over = m.state === 'FINISHED' || (m.state === 'LIVE' && old);
    if (!over || m.scoreUs === null || m.scoreThem === null) {
      if (old) missing++;
      continue;
    }
    const t = teams.get(m.categoryCode) ?? { code: m.categoryCode, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 };
    if (m.scoreUs > m.scoreThem) t.wins++;
    else if (m.scoreUs < m.scoreThem) t.losses++;
    else t.draws++;
    t.goalsFor += m.scoreUs;
    t.goalsAgainst += m.scoreThem;
    teams.set(m.categoryCode, t);
  }
  return { teams: [...teams.values()].sort((a, b) => Number(a.code.slice(1)) - Number(b.code.slice(1))), missing };
}
