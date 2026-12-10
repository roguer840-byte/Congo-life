import type {
  FootballClub,
  FootballFixture,
  FootballLeagueId,
  FootballLeagueState,
  FootballStandingEntry,
} from './types';

export const FOOTBALL_LEAGUES: { id: FootballLeagueId; label: string; shortLabel: string }[] = [
  { id: 'linafoot', label: 'Linafoot Ligue 1', shortLabel: 'Linafoot' },
  { id: 'caf_cl', label: 'CAF Champions League', shortLabel: 'CAF CL' },
  { id: 'coupe_congo', label: 'Coupe du Congo', shortLabel: 'Coupe' },
];

export const FOOTBALL_CLUBS: FootballClub[] = [
  {
    id: 'vita',
    name: 'AS Vita Club',
    shortName: 'VTA',
    city: 'Kinshasa',
    venue: 'Stade des Martyrs',
    league: 'linafoot',
    primaryColor: '#16a34a',
    secondaryColor: '#052e16',
    emblem: 'star',
    attack: 84,
    defense: 80,
  },
  {
    id: 'mazembe',
    name: 'TP Mazembe',
    shortName: 'TPM',
    city: 'Lubumbashi',
    venue: 'Stade TP Mazembe',
    league: 'linafoot',
    primaryColor: '#18181b',
    secondaryColor: '#f8fafc',
    emblem: 'crow',
    attack: 88,
    defense: 85,
  },
  {
    id: 'dcmp',
    name: 'DC Motema Pembe',
    shortName: 'DCM',
    city: 'Kinshasa',
    venue: 'Stade des Martyrs',
    league: 'linafoot',
    primaryColor: '#15803d',
    secondaryColor: '#ffffff',
    emblem: 'shield',
    attack: 81,
    defense: 79,
  },
  {
    id: 'lupopo',
    name: 'FC St-Éloi Lupopo',
    shortName: 'LUP',
    city: 'Lubumbashi',
    venue: 'Stade Kibassa Maliba',
    league: 'linafoot',
    primaryColor: '#eab308',
    secondaryColor: '#1d4ed8',
    emblem: 'stripes',
    attack: 82,
    defense: 80,
  },
  {
    id: 'maniema',
    name: 'AS Maniema Union',
    shortName: 'MAN',
    city: 'Kindu',
    venue: 'Stade Joseph Kabila',
    league: 'linafoot',
    primaryColor: '#10b981',
    secondaryColor: '#facc15',
    emblem: 'diamond',
    attack: 83,
    defense: 81,
  },
  {
    id: 'aigles',
    name: 'Les Aigles du Congo',
    shortName: 'ADC',
    city: 'Kinshasa',
    venue: 'Stade Tata Raphaël',
    league: 'coupe_congo',
    primaryColor: '#2563eb',
    secondaryColor: '#dc2626',
    emblem: 'wings',
    attack: 79,
    defense: 77,
  },
  {
    id: 'sanga',
    name: 'SM Sanga Balende',
    shortName: 'SAN',
    city: 'Mbuji-Mayi',
    venue: 'Stade Kashala Bonzola',
    league: 'coupe_congo',
    primaryColor: '#dc2626',
    secondaryColor: '#facc15',
    emblem: 'chevron',
    attack: 77,
    defense: 75,
  },
  {
    id: 'donbosco',
    name: 'CS Don Bosco',
    shortName: 'DON',
    city: 'Lubumbashi',
    venue: 'Stade TP Mazembe',
    league: 'coupe_congo',
    primaryColor: '#0284c7',
    secondaryColor: '#0f172a',
    emblem: 'cross',
    attack: 78,
    defense: 77,
  },
  {
    id: 'leopards',
    name: 'RD Congo Léopards',
    shortName: 'RDC',
    city: 'Kinshasa',
    venue: 'Stade des Martyrs',
    league: 'caf_cl',
    primaryColor: '#0284c7',
    secondaryColor: '#dc2626',
    emblem: 'leopard',
    attack: 86,
    defense: 83,
  },
  {
    id: 'al_ahly',
    name: 'Al Ahly SC',
    shortName: 'AHL',
    city: 'Cairo',
    venue: 'Cairo Int. Stadium',
    league: 'caf_cl',
    primaryColor: '#b91c1c',
    secondaryColor: '#ffffff',
    emblem: 'crown',
    attack: 87,
    defense: 85,
  },
  {
    id: 'wydad',
    name: 'Wydad AC',
    shortName: 'WAC',
    city: 'Casablanca',
    venue: 'Stade Mohammed V',
    league: 'caf_cl',
    primaryColor: '#dc2626',
    secondaryColor: '#f8fafc',
    emblem: 'star',
    attack: 84,
    defense: 82,
  },
  {
    id: 'mamelodi',
    name: 'Mamelodi Sundowns',
    shortName: 'SUN',
    city: 'Pretoria',
    venue: 'Loftus Versfeld',
    league: 'caf_cl',
    primaryColor: '#facc15',
    secondaryColor: '#15803d',
    emblem: 'sun',
    attack: 86,
    defense: 83,
  },
];

const CLUB_GOALSCORERS: Record<string, string[]> = {
  vita: ['F. Kalala', 'D. Mumbere', 'J. Kabangu', 'P. Mpiana'],
  mazembe: ['G. Mputu', 'F. Fily Traoré', 'O. Koffi', 'C. Luzolo'],
  dcmp: ['K. Bongonga', 'R. Mbele', 'D. Ikoko', 'E. Kanku'],
  lupopo: ['M. Kasongo', 'J. Makusu', 'H. Bola', 'T. Mwamba'],
  maniema: ['J. Kitambala', 'R. Basiala', 'C. Mutombo', 'A. Shabani'],
  aigles: ['S. Bokanga', 'P. Kikwama', 'M. Loko', 'E. Tshibangu'],
  sanga: ['L. Tshibamba', 'J. Kalombo', 'C. Ngandu', 'B. Mpoyi'],
  donbosco: ['N. Kafwimbi', 'C. Mulenga', 'D. Ilunga', 'F. Kabeya'],
  leopards: ['Y. Wissa', 'C. Bakambu', 'C. Mbemba', 'T. Bongonda'],
  al_ahly: ['W. Abou Ali', 'H. El Shahat', 'E. Ashour', 'P. Tau'],
  wydad: ['A. El Hassouni', 'B. Sambou', 'Y. Jabrane', 'M. Ounajem'],
  mamelodi: ['P. Shalulile', 'L. Ribeiro', 'T. Zwane', 'T. Mokoena'],
};

export function getClubById(clubId: string): FootballClub {
  return FOOTBALL_CLUBS.find((c) => c.id === clubId) || FOOTBALL_CLUBS[0];
}

export function getLeagueLabel(league: FootballLeagueId): string {
  return FOOTBALL_LEAGUES.find((l) => l.id === league)?.label || 'Linafoot Ligue 1';
}

export function computeFixtureOdds(home: FootballClub, away: FootballClub): FootballFixture['odds'] {
  const homePower = home.attack * 0.55 + home.defense * 0.45 + 3.5; // +3.5 home pitch boost
  const awayPower = away.attack * 0.55 + away.defense * 0.45;
  const diff = homePower - awayPower;

  const rawHomeProb = 1 / (1 + Math.exp(-diff / 7.5));
  const drawProb = Math.max(0.18, 0.31 - Math.abs(diff) * 0.008);
  const homeProb = Math.max(0.14, (1 - drawProb) * rawHomeProb);
  const awayProb = Math.max(0.14, 1 - drawProb - homeProb);

  const margin = 0.93;
  const clampOdd = (p: number) => Math.max(1.22, Math.min(8.5, Number((margin / p).toFixed(2))));

  const avgAttack = (home.attack + away.attack) / 2;
  const avgDef = (home.defense + away.defense) / 2;
  const overProb = Math.max(0.32, Math.min(0.68, 0.46 + (avgAttack - avgDef) * 0.015));

  return {
    home: clampOdd(homeProb),
    draw: clampOdd(drawProb),
    away: clampOdd(awayProb),
    over25: clampOdd(overProb),
  };
}

export function generateMatchdayFixtures(matchday: number, now = Date.now()): FootballFixture[] {
  const linafootClubs = FOOTBALL_CLUBS.filter((c) => c.league === 'linafoot');
  const coupeClubs = FOOTBALL_CLUBS.filter((c) => c.league === 'coupe_congo');
  const cafClubs = FOOTBALL_CLUBS.filter((c) => c.league === 'caf_cl');

  const pairs: { league: FootballLeagueId; home: FootballClub; away: FootballClub; offsetSec: number }[] = [];

  // 2 Linafoot marquee fixtures
  const lOffset = matchday % linafootClubs.length;
  for (let i = 0; i < 2; i++) {
    const hIdx = (lOffset + i * 2) % linafootClubs.length;
    const aIdx = (lOffset + i * 2 + 1) % linafootClubs.length;
    pairs.push({
      league: 'linafoot',
      home: linafootClubs[hIdx],
      away: linafootClubs[aIdx],
      offsetSec: 90 + i * 35,
    });
  }

  // 2 CAF Champions League fixtures
  const cOffset = matchday % cafClubs.length;
  for (let i = 0; i < 2; i++) {
    const hIdx = (cOffset + i * 2) % cafClubs.length;
    const aIdx = (cOffset + i * 2 + 1) % cafClubs.length;
    pairs.push({
      league: 'caf_cl',
      home: cafClubs[hIdx],
      away: cafClubs[aIdx],
      offsetSec: 150 + i * 40,
    });
  }

  // 2 Coupe du Congo fixtures (mix coupe + linafoot clubs)
  const mixed = [...coupeClubs, linafootClubs[0], linafootClubs[1], linafootClubs[3]];
  const kOffset = matchday % mixed.length;
  for (let i = 0; i < 2; i++) {
    const hIdx = (kOffset + i * 2) % mixed.length;
    let aIdx = (kOffset + i * 2 + 1) % mixed.length;
    if (mixed[hIdx].id === mixed[aIdx].id) {
      aIdx = (aIdx + 1) % mixed.length;
    }
    pairs.push({
      league: 'coupe_congo',
      home: mixed[hIdx],
      away: mixed[aIdx],
      offsetSec: 215 + i * 45,
    });
  }

  return pairs.map((p, idx) => ({
    id: `fix_md${matchday}_${idx + 1}_${p.home.id}_${p.away.id}`,
    matchday,
    league: p.league,
    leagueLabel: getLeagueLabel(p.league),
    homeClubId: p.home.id,
    awayClubId: p.away.id,
    venue: p.home.venue,
    kickoffAt: now + p.offsetSec * 1000,
    status: 'scheduled',
    odds: computeFixtureOdds(p.home, p.away),
  }));
}

export function simulateFixtureResult(
  fixture: FootballFixture,
  now = Date.now(),
): NonNullable<FootballFixture['result']> {
  const home = getClubById(fixture.homeClubId);
  const away = getClubById(fixture.awayClubId);

  const homeEdge = (home.attack - away.defense + 4) / 22;
  const awayEdge = (away.attack - home.defense) / 22;

  const sampleGoals = (edge: number): number => {
    const expected = Math.max(0.65, Math.min(2.6, 1.25 + edge));
    let goals = 0;
    for (let i = 0; i < 4; i++) {
      if (Math.random() < expected / 4.2) goals++;
    }
    if (goals === 0 && Math.random() < 0.25) goals = 1;
    return Math.min(5, goals);
  };

  const homeGoals = sampleGoals(homeEdge);
  const awayGoals = sampleGoals(awayEdge);
  const winner: 'home' | 'draw' | 'away' =
    homeGoals > awayGoals ? 'home' : awayGoals > homeGoals ? 'away' : 'draw';

  const homePool = CLUB_GOALSCORERS[home.id] || ['Mbala'];
  const awayPool = CLUB_GOALSCORERS[away.id] || ['Kanku'];
  const scorers: string[] = [];

  for (let i = 0; i < homeGoals; i++) {
    const min = 8 + Math.floor(Math.random() * 80);
    const name = homePool[i % homePool.length];
    scorers.push(`${name} ${min}' (${home.shortName})`);
  }
  for (let i = 0; i < awayGoals; i++) {
    const min = 10 + Math.floor(Math.random() * 79);
    const name = awayPool[i % awayPool.length];
    scorers.push(`${name} ${min}' (${away.shortName})`);
  }

  return {
    homeGoals,
    awayGoals,
    winner,
    totalGoals: homeGoals + awayGoals,
    scorers: scorers.slice(0, 6),
    settledAt: now,
  };
}

export function createInitialFootballLeagueState(now = Date.now()): FootballLeagueState {
  const standings: Record<string, FootballStandingEntry> = {};
  for (const club of FOOTBALL_CLUBS) {
    standings[club.id] = {
      clubId: club.id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
      form: [],
    };
  }

  // Seed Matchday 1 completed results so Results & Standings tabs are populated immediately
  const md1 = generateMatchdayFixtures(1, now - 120_000).slice(0, 4);
  const finishedSeed: FootballFixture[] = md1.map((fix, idx) => {
    const result = simulateFixtureResult(fix, now - (90_000 - idx * 12_000));
    applyResultToStandings(standings, fix.homeClubId, fix.awayClubId, result.homeGoals, result.awayGoals);
    return {
      ...fix,
      status: 'finished',
      result,
    };
  });

  const md2 = generateMatchdayFixtures(2, now);
  return {
    matchday: 2,
    fixtures: [...finishedSeed, ...md2],
    standings,
    lastSimulatedAt: now,
  };
}

export function applyResultToStandings(
  standings: Record<string, FootballStandingEntry>,
  homeId: string,
  awayId: string,
  homeGoals: number,
  awayGoals: number,
): void {
  const ensure = (id: string): FootballStandingEntry => {
    if (!standings[id]) {
      standings[id] = {
        clubId: id,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
        form: [],
      };
    }
    return standings[id];
  };

  const home = ensure(homeId);
  const away = ensure(awayId);

  home.played += 1;
  away.played += 1;
  home.gf += homeGoals;
  home.ga += awayGoals;
  away.gf += awayGoals;
  away.ga += homeGoals;

  const prependForm = (
    current: ('W' | 'D' | 'L')[],
    res: 'W' | 'D' | 'L',
  ): ('W' | 'D' | 'L')[] => [res, ...current].slice(0, 5);

  if (homeGoals > awayGoals) {
    home.won += 1;
    home.points += 3;
    home.form = prependForm(home.form, 'W');
    away.lost += 1;
    away.form = prependForm(away.form, 'L');
  } else if (awayGoals > homeGoals) {
    away.won += 1;
    away.points += 3;
    away.form = prependForm(away.form, 'W');
    home.lost += 1;
    home.form = prependForm(home.form, 'L');
  } else {
    home.drawn += 1;
    away.drawn += 1;
    home.points += 1;
    away.points += 1;
    home.form = prependForm(home.form, 'D');
    away.form = prependForm(away.form, 'D');
  }
}

export const FOOTBALL_STAKE_CHIPS = [1_000, 5_000, 10_000, 25_000, 50_000, 100_000];
export const MIN_FOOTBALL_STAKE_CDF = 1_000;
export const MAX_FOOTBALL_STAKE_CDF = 5_000_000;
