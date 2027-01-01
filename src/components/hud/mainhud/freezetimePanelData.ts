import type {
  LiveGsiTelemetry,
  MapHistoryRecord,
  MatchConfig,
  MatchHistoryDatabase,
} from '../../../types/stagex';
import type { NormalizedPlayer, NormalizedTeamView } from '../../../utils/gsiDataHandler';
import { normalizeMapKey } from '../../../utils/stagexLogic';

export interface MainOpenerPanelData {
  leftDuelsLabel: string;
  rightDuelsLabel: string;
  leftKillConvPct: number;
  rightKillConvPct: number;
  leftDeathRecPct: number;
  rightDeathRecPct: number;
}

export interface MainTeamScoreboardRow {
  steamId64: string;
  name: string;
  kills: number;
  deaths: number;
  adr: number;
  isAlive: boolean;
}

export interface MainTopOfScoreboardData {
  steamId64: string;
  name: string;
  teamName: string;
  avatarUrl?: string;
  teamLogoUrl?: string;
  kills: number;
  deaths: number;
  assists: number;
  adr: number;
  clutchWinPct: number;
  tradePct: number;
}

function resolveActiveMapRecord(
  matchHistory: MatchHistoryDatabase,
  matchConfig: MatchConfig,
  live: LiveGsiTelemetry,
): MapHistoryRecord | null {
  if (matchHistory.activeMatchId && matchHistory.maps[matchHistory.activeMatchId]) {
    return matchHistory.maps[matchHistory.activeMatchId];
  }
  const liveMapKey = normalizeMapKey(live.map.name || matchConfig.currentMapName || '');
  const maps = Object.values(matchHistory.maps ?? {});
  if (!maps.length) return null;
  const matching = maps
    .filter((m) => {
      const samePair =
        (m.teamAId === matchConfig.teamAId && m.teamBId === matchConfig.teamBId) ||
        (m.teamAId === matchConfig.teamBId && m.teamBId === matchConfig.teamAId);
      if (!samePair) return false;
      if (liveMapKey && normalizeMapKey(m.mapName) !== liveMapKey) return false;
      return true;
    })
    .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  return matching[0] ?? null;
}

function resolveSlot(
  teamId: string | null | undefined,
  steamId: string | null | undefined,
  leftTeamId: string,
  rightTeamId: string,
  leftSteamIds: Set<string>,
  rightSteamIds: Set<string>,
): 'left' | 'right' | null {
  if (teamId) {
    if (teamId === leftTeamId) return 'left';
    if (teamId === rightTeamId) return 'right';
  }
  if (steamId) {
    if (leftSteamIds.has(steamId)) return 'left';
    if (rightSteamIds.has(steamId)) return 'right';
  }
  return null;
}

export function buildMainOpenerPanelData(params: {
  matchHistory: MatchHistoryDatabase;
  matchConfig: MatchConfig;
  live: LiveGsiTelemetry;
  leftTeam: NormalizedTeamView;
  rightTeam: NormalizedTeamView;
  isDemoMode: boolean;
}): MainOpenerPanelData {
  if (params.isDemoMode) {
    return {
      leftDuelsLabel: '12/12',
      rightDuelsLabel: '12/12',
      leftKillConvPct: 90,
      rightKillConvPct: 90,
      leftDeathRecPct: 10,
      rightDeathRecPct: 10,
    };
  }

  const activeMap = resolveActiveMapRecord(params.matchHistory, params.matchConfig, params.live);
  const rounds = activeMap ? Object.values(activeMap.rounds ?? {}) : [];

  const leftTeamId = params.leftTeam.meta.id;
  const rightTeamId = params.rightTeam.meta.id;
  const leftSteamIds = new Set(params.leftTeam.players.map((p) => p.steamId64));
  const rightSteamIds = new Set(params.rightTeam.players.map((p) => p.steamId64));

  let leftOpk = 0;
  let rightOpk = 0;
  let leftOpd = 0;
  let rightOpd = 0;
  let leftOpkWins = 0;
  let rightOpkWins = 0;
  let leftOpdWins = 0;
  let rightOpdWins = 0;

  for (const round of rounds) {
    const openerSlot = resolveSlot(
      round.openingKillTeamId,
      round.openingKillSteamId,
      leftTeamId,
      rightTeamId,
      leftSteamIds,
      rightSteamIds,
    );
    const deathSlot = resolveSlot(
      round.openingDeathTeamId,
      round.openingDeathSteamId,
      leftTeamId,
      rightTeamId,
      leftSteamIds,
      rightSteamIds,
    );
    const winnerSlot = resolveSlot(
      round.winnerTeamId,
      null,
      leftTeamId,
      rightTeamId,
      leftSteamIds,
      rightSteamIds,
    );

    if (openerSlot === 'left') {
      leftOpk += 1;
      if (winnerSlot === 'left') leftOpkWins += 1;
    } else if (openerSlot === 'right') {
      rightOpk += 1;
      if (winnerSlot === 'right') rightOpkWins += 1;
    }

    if (deathSlot === 'left') {
      leftOpd += 1;
      if (winnerSlot === 'left') leftOpdWins += 1;
    } else if (deathSlot === 'right') {
      rightOpd += 1;
      if (winnerSlot === 'right') rightOpdWins += 1;
    }
  }

  const totalDuels = Math.max(leftOpk + rightOpk, leftOpd + rightOpd);

  return {
    leftDuelsLabel: `${leftOpk}/${totalDuels}`,
    rightDuelsLabel: `${rightOpk}/${totalDuels}`,
    leftKillConvPct: leftOpk > 0 ? Math.round((leftOpkWins / leftOpk) * 100) : 0,
    rightKillConvPct: rightOpk > 0 ? Math.round((rightOpkWins / rightOpk) * 100) : 0,
    leftDeathRecPct: leftOpd > 0 ? Math.round((leftOpdWins / leftOpd) * 100) : 0,
    rightDeathRecPct: rightOpd > 0 ? Math.round((rightOpdWins / rightOpd) * 100) : 0,
  };
}

export function buildMainTeamScoreboardRows(
  players: ReadonlyArray<NormalizedPlayer>,
  isDemoMode: boolean,
): MainTeamScoreboardRow[] {
  const sorted = [...players].sort((a, b) => {
    if (b.kills !== a.kills) return b.kills - a.kills;
    if (b.adr !== a.adr) return b.adr - a.adr;
    return a.deaths - b.deaths;
  });

  const rows: MainTeamScoreboardRow[] = sorted.slice(0, 5).map((p, idx) => ({
    steamId64: p.steamId64,
    name: (p.alias || 'PLAYER').toUpperCase(),
    kills: p.kills > 0 || !isDemoMode ? Math.max(0, Math.round(p.kills)) : Math.max(6, 22 - idx * 3),
    deaths: p.deaths > 0 || !isDemoMode ? Math.max(0, Math.round(p.deaths)) : 10 + idx * 2,
    adr: p.adr > 0 || !isDemoMode ? Math.max(0, Math.round(p.adr)) : Math.max(54, 108 - idx * 11),
    isAlive: p.isAlive,
  }));

  while (rows.length < 5) {
    rows.push({
      steamId64: `empty-${rows.length}`,
      name: '—',
      kills: 0,
      deaths: 0,
      adr: 0,
      isAlive: false,
    });
  }

  return rows;
}

export function buildMainTopOfScoreboardData(params: {
  matchHistory: MatchHistoryDatabase;
  matchConfig: MatchConfig;
  live: LiveGsiTelemetry;
  leftTeam: NormalizedTeamView;
  rightTeam: NormalizedTeamView;
  isDemoMode: boolean;
}): MainTopOfScoreboardData {
  const allCandidates: Array<{ player: NormalizedPlayer; team: NormalizedTeamView }> = [
    ...params.leftTeam.players.map((player) => ({ player, team: params.leftTeam })),
    ...params.rightTeam.players.map((player) => ({ player, team: params.rightTeam })),
  ];

  if (allCandidates.length === 0) {
    return {
      steamId64: 'none',
      name: 'PLAYER',
      teamName: (params.leftTeam.meta.name || params.leftTeam.meta.shortName || 'TEAM').toUpperCase(),
      teamLogoUrl: params.leftTeam.meta.logoUrl,
      kills: 0,
      deaths: 0,
      assists: 0,
      adr: 0,
      clutchWinPct: 0,
      tradePct: 0,
    };
  }

  const activeMap = params.isDemoMode
    ? null
    : resolveActiveMapRecord(params.matchHistory, params.matchConfig, params.live);
  const rounds = activeMap ? Object.values(activeMap.rounds ?? {}) : [];

  const aggBySteam = new Map<
    string,
    {
      kills: number;
      deaths: number;
      assists: number;
      damage: number;
      rounds: number;
      tradeKills: number;
      clutchAttempts: number;
      clutchWins: number;
    }
  >();

  for (const round of rounds) {
    for (const pRec of Object.values(round.players ?? {})) {
      const cur = aggBySteam.get(pRec.steamId64) ?? {
        kills: 0,
        deaths: 0,
        assists: 0,
        damage: 0,
        rounds: 0,
        tradeKills: 0,
        clutchAttempts: 0,
        clutchWins: 0,
      };
      cur.kills += pRec.kills;
      cur.deaths += pRec.deaths;
      cur.assists += pRec.assists;
      cur.damage += pRec.damage;
      cur.rounds += 1;
      cur.tradeKills += pRec.tradeKills ?? 0;
      if (pRec.clutchEntered1v1) cur.clutchAttempts += 1;
      if (pRec.clutchWon1v1 || pRec.clutchWonAny) cur.clutchWins += 1;
      aggBySteam.set(pRec.steamId64, cur);
    }

    if (round.clutchAttemptSteamId) {
      const cur = aggBySteam.get(round.clutchAttemptSteamId) ?? {
        kills: 0,
        deaths: 0,
        assists: 0,
        damage: 0,
        rounds: 0,
        tradeKills: 0,
        clutchAttempts: 0,
        clutchWins: 0,
      };
      cur.clutchAttempts += 1;
      if (round.clutchWon) cur.clutchWins += 1;
      aggBySteam.set(round.clutchAttemptSteamId, cur);
    }
  }

  const ranked = allCandidates
    .map(({ player, team }) => {
      const acc = aggBySteam.get(player.steamId64);
      const kills = Math.max(player.kills, acc?.kills ?? 0);
      const deaths = Math.max(player.deaths, acc?.deaths ?? 0);
      const assists = Math.max(player.assists, acc?.assists ?? 0);
      const adr =
        player.adr > 0
          ? Math.round(player.adr)
          : acc && acc.rounds > 0
            ? Math.round(acc.damage / acc.rounds)
            : 0;
      const clutchWinPct =
        acc && acc.clutchAttempts > 0
          ? Math.min(100, Math.round((acc.clutchWins / acc.clutchAttempts) * 100))
          : 0;
      const tradePct =
        acc && kills > 0
          ? Math.min(100, Math.round((acc.tradeKills / kills) * 100))
          : 0;

      return {
        steamId64: player.steamId64,
        name: (player.alias || 'PLAYER').toUpperCase(),
        teamName: (team.meta.name || team.meta.shortName || 'TEAM').toUpperCase(),
        avatarUrl: player.avatarUrl,
        teamLogoUrl: team.meta.logoUrl,
        kills,
        deaths,
        assists,
        adr,
        clutchWinPct,
        tradePct,
      };
    })
    .sort((a, b) => {
      if (b.kills !== a.kills) return b.kills - a.kills;
      if (b.adr !== a.adr) return b.adr - a.adr;
      return a.deaths - b.deaths;
    });

  const best = ranked[0];
  if (params.isDemoMode) {
    return {
      ...best,
      kills: best.kills > 0 ? best.kills : 26,
      deaths: best.deaths > 0 ? best.deaths : 13,
      assists: best.assists > 0 ? best.assists : 10,
      adr: best.adr > 0 ? best.adr : 128,
      clutchWinPct: best.clutchWinPct > 0 ? best.clutchWinPct : 30,
      tradePct: best.tradePct > 0 ? best.tradePct : 50,
    };
  }

  return best;
}
