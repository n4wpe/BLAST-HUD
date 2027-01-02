import type { CSSProperties } from 'react';
import type { TeamSide } from '../../../types/stagex';

/**
 * Exact MAINHUD-withadjustments / MAINHUD-withkillfeed / REPLAY / focuscard-nocamfallback
 * design tokens (1920x1080 transparent broadcast canvas).
 */
export const MAINHUD_COLORS = {
  surface: '#211739',
  topLeftHeader: '#1E1738',
  killfeedSurface: 'rgba(33, 23, 57, 0.9)',
  ct: '#4A7FFC',
  t: '#FC365B',
  money: '#4DCB82',
  hpLoss: '#FDB503',
  mapPipInactive: '#A5BBC6',
  radarBackdrop: 'rgba(0, 0, 0, 0.7)',
  deadStripEdge: '#696969',
  deadStripFade: 'rgba(207, 207, 207, 0)',
  white: '#FFFFFF',
  damageOverlay: 'rgba(220, 28, 48, 0.48)',
  replayCtTileGradient: 'linear-gradient(90deg, #374C95 0%, #3D529A 100%)',
  replayTTileBg: '#AB2840',
} as const;

export const MAINHUD_FONT_FAMILY =
  "'TT Norms Pro', 'Source Sans 3', 'Noto Sans', ui-sans-serif, system-ui, -apple-system, sans-serif";

export const MAINHUD_REPLAY_FONT_FAMILY =
  "'Radiona', 'TT Norms Pro', sans-serif";

/**
 * Explicit OpenType tabular lining numerals reserved strictly for the round timer
 * so ticking seconds never jitter in width.
 */
export const MAINHUD_TABULAR_STYLE: CSSProperties = {
  fontFamily: MAINHUD_FONT_FAMILY,
  fontVariantNumeric: 'tabular-nums lining-nums',
  fontFeatureSettings: '"kern" 1, "tnum" 1, "lnum" 1',
};

export const MAINHUD_TEXT_STYLE: CSSProperties = {
  fontFamily: MAINHUD_FONT_FAMILY,
  fontVariantNumeric: 'proportional-nums lining-nums',
  fontFeatureSettings: '"kern" 1, "pnum" 1, "lnum" 1',
};

export const MAINHUD_GEOMETRY = {
  canvasWidth: 1920,
  canvasHeight: 1080,
  // Top scoreboard
  scoreboardTop: 18,
  scoreboardWidth: 837,
  scoreboardCenterWidth: 265,
  scoreboardCenterHeight: 68,
  scoreboardTeamWidth: 280,
  scoreboardTeamHeight: 56,
  scoreboardTeamStripeWidth: 11,
  scoreboardGap: 6,
  // Round win banner (roundwin.svg)
  roundWinTop: 88,
  roundWinLeftX: 547,
  roundWinRightX: 1097,
  roundWinWidth: 278,
  roundWinHeight: 142,
  roundWinLogoOffsetY: 12,
  roundWinLogoWidth: 100,
  roundWinLogoHeight: 88,
  // Side icon badge (timeout.svg & onfire2.svg: 56x56, rx=5, 8px outside team bar)
  sideBadgeSize: 56,
  sideBadgeRadius: 5,
  sideBadgeTop: 24,
  sideBadgeGap: 8,
  // Timeout used strip (timeout.svg: scorecard_2 542,86 280x30)
  timeoutStripTop: 86,
  timeoutStripWidth: 280,
  timeoutStripHeight: 30,
  // Bomb plant/defuse/timer (bombplantdefuse.svg)
  bombPanelTop: 86,
  bombPanelWidth: 280,
  bombPanelHeight: 143,
  bombTimerTop: 88,
  bombTimerWidth: 279,
  bombTimerHeight: 30,
  // Top-right sponsor card
  sponsorTop: 24,
  sponsorRight: 36,
  sponsorWidth: 278,
  sponsorHeight: 56,
  // Top-right killfeed (MAINHUD-withkillfeed.svg)
  killfeedTop: 135,
  killfeedRight: 36,
  killfeedRowHeight: 38,
  killfeedRowGap: 7,
  killfeedIconHeight: 23,
  killfeedPaddingX: 12,
  // Top-left header + minimap
  topLeftX: 39,
  topLeftY: 18,
  topLeftWidth: 362,
  topLeftHeaderHeight: 60,
  radarHeight: 337,
  // Left / right 5-player rails
  railEdgeX: 34,
  railBottom: 18,
  cardAliveWidth: 360,
  cardDeadWidth: 241,
  cardHeight: 85,
  cardGap: 4,
  cardTopStripHeight: 24,
  cardAvatarWidth: 81,
  cardAvatarHeight: 83,
  // Bottom-center focus card (cam mode & focuscard-nocamfallback.svg)
  focusBottom: 54,
  focusWidth: 630,
  focusWingWidth: 214,
  focusNoCamWingWidth: 315,
  focusWingTopHeight: 34,
  focusWingBottomHeight: 36,
  focusCamWidth: 202,
  focusCamHeight: 168,
  focusCamBorder: 7,
  focusNoCamHeight: 201,
  focusNoCamPortraitWidth: 221,
  focusNoCamPortraitHeight: 201,
  radius: 10,
} as const;

/**
 * Exact svg/newreplay.svg (1920x1080) coordinates for the Replay HUD badge and bottom alive strips.
 */
export const MAINHUD_REPLAY_GEOMETRY = {
  badgeLeft: 35,
  badgeTop: 29,
  badgeWidth: 243,
  badgeHeight: 47,
  badgeBorderWidth: 3,
  badgeRadius: 10,
  stripBottom: 3,
  stripHeight: 116,
  stripCenterOffsetLeft: 221, // 960 - (625 + 114) = 221
  stripCenterOffsetRight: 222, // 1182 - 960 = 222
  countTileWidth: 114,
  avatarTileWidth: 110,
  countToAvatarGap: 5,
  avatarGap: 9,
  focusBottom: 147, // 1080 - 933 = 147 (28px above alive strip y=961)
} as const;

export const MAINHUD_URGENT_TIMER_THRESHOLD_SEC = 10;
export const MAINHUD_ONFIRE_THRESHOLD = 5;
export const MAINHUD_TOP_LEFT_CYCLE_MS = 35_000;

export type MainHudTopLeftView = 'veto' | 'tournament';

export function toggleTopLeftHeaderView(current: MainHudTopLeftView): MainHudTopLeftView {
  return current === 'veto' ? 'tournament' : 'veto';
}

export function resolveTopLeftHeaderView(params: {
  hasVetoMaps: boolean;
  cycleView: MainHudTopLeftView;
}): MainHudTopLeftView {
  return params.hasVetoMaps ? params.cycleView : 'tournament';
}

export const MAINHUD_BOMB_POLL_MS = {
  planted: 250,
  defusing: 80,
} as const;

export function resolveBombPollIntervalMs(isDefusing: boolean): number {
  return isDefusing ? MAINHUD_BOMB_POLL_MS.defusing : MAINHUD_BOMB_POLL_MS.planted;
}

export const MAINHUD_ROUND_WIN_TIMING = {
  bar1WipeMs: 340,
  bar2DelayMs: 1150,
  bar2SlideMs: 280,
  exitMs: 260,
} as const;

export const MAP_CODES: Readonly<Record<string, string>> = {
  mirage: 'MRG',
  inferno: 'INF',
  overpass: 'OVP',
  ancient: 'ANC',
  vertigo: 'VTG',
  nuke: 'NUK',
  dust2: 'DST',
  dust_2: 'DST',
  anubis: 'ANB',
  train: 'TRN',
  cache: 'CCH',
  cobblestone: 'CBL',
};

export function resolveSideHex(side: TeamSide | null | undefined): string {
  return side === 'CT' ? MAINHUD_COLORS.ct : MAINHUD_COLORS.t;
}

export function formatMainHudMapLabel(rawMapName: string, shortCode: boolean): string {
  const cleaned = rawMapName.replace(/^de_/i, '').trim();
  if (!cleaned) return shortCode ? 'MAP' : 'MIRAGE';
  if (!shortCode) return cleaned.replace(/_/g, ' ').toUpperCase();
  const key = cleaned.toLowerCase();
  return MAP_CODES[key] ?? cleaned.replace(/[^a-z0-9]/gi, '').slice(0, 3).toUpperCase();
}

/**
 * Resolves which veto step ID should appear at full brightness as the live map:
 * prefers an explicit `status === 'LIVE'` step, falling back to matching the active map key.
 */
export function resolveLiveVetoStepId(
  steps: ReadonlyArray<{ id: string; mapName: string; status: string }>,
  activeMapKey: string,
  normalizeKey: (raw: string) => string,
): string | null {
  if (steps.length === 0) return null;
  const explicitLive = steps.find((s) => s.status === 'LIVE');
  if (explicitLive) return explicitLive.id;
  const targetKey = normalizeKey(activeMapKey);
  if (!targetKey) return null;
  const matched = steps.find((s) => normalizeKey(s.mapName) === targetKey);
  return matched ? matched.id : null;
}

export function computeSeriesPipLayout(seriesFormat: string): {
  count: number;
  widthPx: number;
  gapPx: number;
} {
  const fmt = seriesFormat.trim().toUpperCase();
  if (fmt === 'BO1') return { count: 1, widthPx: 23, gapPx: 0 };
  if (fmt === 'BO5') return { count: 3, widthPx: 14.93, gapPx: 2.6 };
  return { count: 2, widthPx: 23, gapPx: 4 };
}

export function formatMainHudClock(rawSeconds: number): string {
  const clamped = Number.isFinite(rawSeconds) ? Math.max(0, Math.ceil(rawSeconds)) : 0;
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function isMainHudUrgentTimer(params: {
  mapPhase: string;
  roundPhase: string;
  isPaused: boolean;
  bombState: string | null;
  remainingSeconds: number;
}): boolean {
  if (params.isPaused) return false;
  if (params.mapPhase === 'warmup' || params.mapPhase === 'gameover') return false;
  if (params.roundPhase === 'freezetime' || params.roundPhase === 'over') return false;
  if (
    params.bombState === 'planted' ||
    params.bombState === 'defusing' ||
    params.bombState === 'exploded' ||
    params.bombState === 'defused'
  ) {
    return false;
  }
  if (!Number.isFinite(params.remainingSeconds)) return false;
  const whole = Math.max(0, Math.ceil(params.remainingSeconds));
  return whole > 0 && whole <= MAINHUD_URGENT_TIMER_THRESHOLD_SEC;
}

export interface LiveRoundClockAnchor {
  baseSec: number;
  syncedAtMs: number;
  lastPacketMs: number;
  roundKey: string;
  isPaused: boolean;
}

const LIVE_CLOCK_MAX_INTERPOLATE_MS = 5500;
const LIVE_CLOCK_STALL_THRESHOLD_MS = 600;

export function stepLiveRoundClockAnchor(
  prev: LiveRoundClockAnchor | null,
  params: {
    phaseEndsInSec: number;
    packetUpdatedAtMs: number;
    nowMs: number;
    roundKey: string;
    hostTimescale: number;
  },
): LiveRoundClockAnchor {
  const safeBase = Number.isFinite(params.phaseEndsInSec)
    ? Math.max(0, params.phaseEndsInSec)
    : 0;
  const safeScale =
    Number.isFinite(params.hostTimescale) && params.hostTimescale > 0
      ? params.hostTimescale
      : 1;

  const effectiveSyncMs =
    params.packetUpdatedAtMs > 0 &&
    params.nowMs - params.packetUpdatedAtMs >= 0 &&
    params.nowMs - params.packetUpdatedAtMs < 500
      ? params.packetUpdatedAtMs
      : params.nowMs;

  if (
    !prev ||
    prev.roundKey !== params.roundKey ||
    Math.abs(safeBase - prev.baseSec) >= 0.04
  ) {
    return {
      baseSec: safeBase,
      syncedAtMs: effectiveSyncMs,
      lastPacketMs: params.packetUpdatedAtMs,
      roundKey: params.roundKey,
      isPaused: false,
    };
  }

  if (params.packetUpdatedAtMs > prev.lastPacketMs) {
    const pauseThresholdMs = Math.max(
      LIVE_CLOCK_STALL_THRESHOLD_MS,
      Math.round(LIVE_CLOCK_STALL_THRESHOLD_MS / Math.min(1, safeScale)),
    );
    const stalled = prev.isPaused || params.nowMs - prev.syncedAtMs >= pauseThresholdMs;
    return {
      ...prev,
      lastPacketMs: params.packetUpdatedAtMs,
      isPaused: stalled,
    };
  }

  return prev;
}

export function resolveLiveRoundClockRemainingSec(params: {
  anchor: LiveRoundClockAnchor | null;
  phaseEndsInSec: number;
  mapPhase: string;
  roundPhase: string;
  isPaused: boolean;
  isBombPlanted: boolean;
  nowMs: number;
  hostTimescale: number;
}): number {
  if (params.mapPhase === 'gameover' || params.roundPhase === 'over') {
    return 0;
  }
  const holdFreezetimeMin =
    params.roundPhase === 'freezetime' &&
    params.mapPhase === 'live' &&
    !params.isPaused &&
    !params.isBombPlanted;
  const fallback = Number.isFinite(params.phaseEndsInSec)
    ? Math.max(0, params.phaseEndsInSec)
    : 0;
  const anchor = params.anchor;
  if (!anchor) return holdFreezetimeMin ? Math.max(0.05, fallback) : fallback;
  if (
    params.isPaused ||
    params.isBombPlanted ||
    anchor.isPaused ||
    anchor.baseSec <= 0
  ) {
    return holdFreezetimeMin && !anchor.isPaused
      ? Math.max(0.05, anchor.baseSec)
      : anchor.baseSec;
  }
  const safeScale =
    Number.isFinite(params.hostTimescale) && params.hostTimescale > 0
      ? params.hostTimescale
      : 1;
  const elapsedMs = Math.max(
    0,
    Math.min(LIVE_CLOCK_MAX_INTERPOLATE_MS, params.nowMs - anchor.syncedAtMs),
  );
  const rawRemaining = Math.max(0, anchor.baseSec - (elapsedMs / 1000) * safeScale);
  return holdFreezetimeMin ? Math.max(0.05, rawRemaining) : rawRemaining;
}

export function resolveRoundWinSide(params: {
  previewSide?: 'left' | 'right' | null;
  mapPhase: string;
  roundPhase: string;
  winTeam: TeamSide | null | undefined;
  leftSide: TeamSide;
  rightSide: TeamSide;
}): 'left' | 'right' | null {
  if (params.previewSide === 'left' || params.previewSide === 'right') {
    return params.previewSide;
  }
  if (params.mapPhase === 'warmup' || params.mapPhase === 'gameover') {
    return null;
  }
  if (params.roundPhase !== 'over' || !params.winTeam) {
    return null;
  }
  if (params.leftSide === params.winTeam) return 'left';
  if (params.rightSide === params.winTeam) return 'right';
  return null;
}

export interface RoundWinLatchState {
  activeSide: 'left' | 'right' | null;
  isExiting: boolean;
}

/**
 * Pure transition rule for round-win banner lifecycle:
 * - Shows immediately when a preview side or live round-end winner is present.
 * - Stays visible through the round-over window until the start of the next freezetime.
 * - Transitions to exiting as soon as the next freezetime (or live phase) begins or preview clears.
 */
export function nextRoundWinLatch(
  prev: RoundWinLatchState,
  params: {
    previewSide?: 'left' | 'right' | null;
    mapPhase: string;
    roundPhase: string;
    winTeam: TeamSide | null | undefined;
    leftSide: TeamSide;
    rightSide: TeamSide;
  },
): RoundWinLatchState {
  if (params.previewSide === 'left' || params.previewSide === 'right') {
    return { activeSide: params.previewSide, isExiting: false };
  }
  const liveWinner = resolveRoundWinSide({
    previewSide: null,
    mapPhase: params.mapPhase,
    roundPhase: params.roundPhase,
    winTeam: params.winTeam,
    leftSide: params.leftSide,
    rightSide: params.rightSide,
  });
  if (liveWinner) {
    return { activeSide: liveWinner, isExiting: false };
  }
  if (prev.activeSide) {
    return { activeSide: prev.activeSide, isExiting: true };
  }
  return { activeSide: null, isExiting: false };
}

export function formatDefuseCountdown(rawSeconds: number): string {
  const clamped = Math.max(0, Number.isFinite(rawSeconds) ? rawSeconds : 0);
  const totalCentis = Math.floor(clamped * 100 + 1e-6);
  const whole = Math.floor(totalCentis / 100);
  const centi = totalCentis % 100;
  return `${whole}:${centi.toString().padStart(2, '0')}`;
}

export function resolveMatchPausedState(params: {
  testMatchPausedPreview?: boolean;
  phaseCountdownType?: string | null;
  timeoutActive: boolean;
  timeoutCallingSide?: string | null;
}): boolean {
  if (params.testMatchPausedPreview) return true;
  const normCountdown = (params.phaseCountdownType ?? '').trim().toLowerCase();
  if (
    normCountdown === 'paused' ||
    normCountdown === 'pause' ||
    normCountdown === 'admin_pause' ||
    normCountdown === 'admin_paused'
  ) {
    return true;
  }
  const normTimeoutSide = (params.timeoutCallingSide ?? '').trim().toUpperCase();
  if (
    params.timeoutActive &&
    (normTimeoutSide === 'PAUSED' ||
      normTimeoutSide === 'ADMIN_PAUSE' ||
      normTimeoutSide === 'ADMIN_PAUSED')
  ) {
    return true;
  }
  return false;
}

export interface MainHudTimeoutBannerState {
  isActive: boolean;
  side: 'left' | 'right' | null;
  callingTeamSide: TeamSide | null;
  usedCount: number;
  maxTimeouts: number;
}

export function resolveTimeoutBannerState(params: {
  timeoutActive: boolean;
  callingSide: string | null | undefined;
  ctTimeoutsRemaining: number;
  tTimeoutsRemaining: number;
  maxTimeouts: number;
  leftSide: TeamSide;
  rightSide: TeamSide;
}): MainHudTimeoutBannerState {
  if (
    !params.timeoutActive ||
    (params.callingSide !== 'CT' && params.callingSide !== 'T')
  ) {
    return {
      isActive: false,
      side: null,
      callingTeamSide: null,
      usedCount: 0,
      maxTimeouts: Math.max(1, params.maxTimeouts || 3),
    };
  }
  const callingTeamSide: TeamSide = params.callingSide;
  const maxTimeouts = Math.max(1, params.maxTimeouts || 3);
  const remaining =
    callingTeamSide === 'CT' ? params.ctTimeoutsRemaining : params.tTimeoutsRemaining;
  const usedCount = Math.max(0, Math.min(maxTimeouts, maxTimeouts - remaining));
  const side: 'left' | 'right' | null =
    params.leftSide === callingTeamSide
      ? 'left'
      : params.rightSide === callingTeamSide
        ? 'right'
        : null;
  return {
    isActive: side !== null,
    side,
    callingTeamSide,
    usedCount,
    maxTimeouts,
  };
}

export type MainHudSideBadgeKind = 'none' | 'timeout' | 'onfire';

export function resolveSideBadgeKind(params: {
  isTimeoutForSide: boolean;
  isOnFireForSide: boolean;
  isOnFireBarActiveForSide: boolean;
}): MainHudSideBadgeKind {
  if (params.isTimeoutForSide) return 'timeout';
  if (params.isOnFireForSide && !params.isOnFireBarActiveForSide) return 'onfire';
  return 'none';
}

export function resolveTeamWinStreakForSlot(params: {
  slot: 'left' | 'right';
  isLeftTeamA: boolean;
  teamAWinStreak: number;
  teamBWinStreak: number;
}): number {
  const raw =
    params.slot === 'left'
      ? params.isLeftTeamA
        ? params.teamAWinStreak
        : params.teamBWinStreak
      : params.isLeftTeamA
        ? params.teamBWinStreak
        : params.teamAWinStreak;
  return Math.max(0, Math.floor(Number.isFinite(raw) ? raw : 0));
}

/**
 * Exact 1920x1080 coordinates for the 4 freezetime/between-round dropdown panels
 * (opk-opd.svg, round_history.svg, teamscoreboard.svg, topofscoreboard.svg).
 */
export const MAINHUD_PANEL_GEOMETRY = {
  top: 95,
  radius: 10,
  opkOpdWidth: 721,
  opkOpdHeight: 173,
  roundHistoryMinWidth: 515,
  roundHistoryHeight: 164,
  teamScoreboardWidth: 721,
  teamScoreboardHeight: 240,
  teamScoreboardTableWidth: 227,
  teamScoreboardRowHeight: 30,
  topOfScoreboardWidth: 721,
  topOfScoreboardHeight: 315,
  topOfScoreboardPortraitWidth: 294,
  topOfScoreboardPortraitHeight: 183,
} as const;

export type MainHudPointKind = 'MAP' | 'MATCH' | 'SERIES' | 'CHAMPIONSHIP';

export interface MainHudPointBannerState {
  side: 'left' | 'right' | null;
  kind: MainHudPointKind | null;
  label: string | null;
  fontSizePx: number;
}

export function formatMatchPointLabel(kind: MainHudPointKind): {
  label: string;
  fontSizePx: number;
} {
  if (kind === 'CHAMPIONSHIP') {
    return { label: 'CHAMPIONSHIP POINT', fontSizePx: 20 };
  }
  if (kind === 'SERIES') {
    return { label: 'SERIES POINT', fontSizePx: 26 };
  }
  if (kind === 'MATCH') {
    return { label: 'MATCH POINT', fontSizePx: 28 };
  }
  return { label: 'MAP POINT', fontSizePx: 30 };
}

export function resolveMatchPointBanner(params: {
  previewKind?: MainHudPointKind | null;
  previewSide?: 'left' | 'right' | null;
  leftCalloutTop?: 'MAP' | 'SERIES' | 'CHAMPIONSHIP' | null;
  rightCalloutTop?: 'MAP' | 'SERIES' | 'CHAMPIONSHIP' | null;
  mapPhase: string;
  roundPhase: string;
  isMatchPaused: boolean;
  timeoutActive: boolean;
}): MainHudPointBannerState {
  if (params.previewKind) {
    const side: 'left' | 'right' = params.previewSide === 'right' ? 'right' : 'left';
    const fmt = formatMatchPointLabel(params.previewKind);
    return { side, kind: params.previewKind, label: fmt.label, fontSizePx: fmt.fontSizePx };
  }

  if (
    params.isMatchPaused ||
    params.timeoutActive ||
    params.mapPhase === 'warmup' ||
    params.mapPhase === 'gameover' ||
    params.roundPhase !== 'freezetime'
  ) {
    return { side: null, kind: null, label: null, fontSizePx: 30 };
  }

  const pickHigher = (
    top: 'MAP' | 'SERIES' | 'CHAMPIONSHIP' | null | undefined,
  ): MainHudPointKind | null => top ?? null;

  const leftKind = pickHigher(params.leftCalloutTop);
  const rightKind = pickHigher(params.rightCalloutTop);

  if (leftKind && !rightKind) {
    const fmt = formatMatchPointLabel(leftKind);
    return { side: 'left', kind: leftKind, label: fmt.label, fontSizePx: fmt.fontSizePx };
  }
  if (rightKind && !leftKind) {
    const fmt = formatMatchPointLabel(rightKind);
    return { side: 'right', kind: rightKind, label: fmt.label, fontSizePx: fmt.fontSizePx };
  }
  return { side: null, kind: null, label: null, fontSizePx: 30 };
}

export type MainHudFreezetimePanelKind =
  | 'NONE'
  | 'OPENER_EFFICIENCY'
  | 'ROUND_HISTORY'
  | 'TEAM_SCOREBOARD'
  | 'TOP_OF_SCOREBOARD';

export function resolveFreezetimePanelKind(params: {
  isReplayMode: boolean;
  isFreezetime?: boolean;
  showRoundHistory?: boolean;
  testFreezetimePanel?: string | null;
  isMatchPaused: boolean;
  timeoutActive: boolean;
  bombState: string | null;
  roundWinActiveSide: 'left' | 'right' | null;
}): MainHudFreezetimePanelKind {
  if (params.isReplayMode) return 'NONE';

  const explicit = params.testFreezetimePanel ?? 'AUTO';
  const hasBlockingCenterBanner =
    params.isMatchPaused ||
    params.timeoutActive ||
    params.bombState === 'planted' ||
    params.bombState === 'defusing' ||
    params.roundWinActiveSide !== null;

  if (explicit === 'OPENER_EFFICIENCY') return 'OPENER_EFFICIENCY';
  if (explicit === 'ROUND_HISTORY') return 'ROUND_HISTORY';
  if (explicit === 'TEAM_SCOREBOARD') return 'TEAM_SCOREBOARD';
  if (explicit === 'TOP_OF_SCOREBOARD') return 'TOP_OF_SCOREBOARD';
  if (explicit === 'TOP_FRAGGERS_H2H') return 'TOP_OF_SCOREBOARD';

  if (params.showRoundHistory && (params.isFreezetime ?? true) && !hasBlockingCenterBanner) {
    return 'ROUND_HISTORY';
  }

  return 'NONE';
}

