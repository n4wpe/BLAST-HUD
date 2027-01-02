import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAINHUD_BOMB_POLL_MS,
  MAINHUD_COLORS,
  MAINHUD_GEOMETRY,
  MAINHUD_ONFIRE_THRESHOLD,
  MAINHUD_PANEL_GEOMETRY,
  MAINHUD_REPLAY_FONT_FAMILY,
  MAINHUD_REPLAY_GEOMETRY,
  MAINHUD_TABULAR_STYLE,
  MAINHUD_TEXT_STYLE,
  MAINHUD_TOP_LEFT_CYCLE_MS,
  MAINHUD_URGENT_TIMER_THRESHOLD_SEC,
  computeSeriesPipLayout,
  formatDefuseCountdown,
  formatMainHudClock,
  formatMainHudMapLabel,
  formatMatchPointLabel,
  isMainHudUrgentTimer,
  nextRoundWinLatch,
  resolveBombPollIntervalMs,
  resolveFreezetimePanelKind,
  resolveLiveRoundClockRemainingSec,
  resolveLiveVetoStepId,
  resolveMatchPausedState,
  resolveMatchPointBanner,
  resolveRoundWinSide,
  resolveSideBadgeKind,
  resolveSideHex,
  resolveTeamWinStreakForSlot,
  resolveTimeoutBannerState,
  resolveTopLeftHeaderView,
  stepLiveRoundClockAnchor,
  toggleTopLeftHeaderView,
} from './palette';
import { sanitizeHudMode } from '../../../utils/stagexLogic';
import { computeHeadshotAvatarImgStyle } from '../../../utils/avatarFraming';
import { normalizeVetoMapKey } from '../../../utils/mapVetoLogic';
import { getVpkIconUrl } from '../../../utils/vpkIcons';
import { DEFAULT_HOTKEYS, HOTKEY_ACTION_IDS } from '../../../utils/hotkeys';

test('MAINHUD palette and geometry match updated SVG specs', () => {
  assert.equal(MAINHUD_COLORS.surface, '#211739');
  assert.equal(MAINHUD_COLORS.topLeftHeader, '#1E1738');
  assert.equal(MAINHUD_COLORS.killfeedSurface, 'rgba(33, 23, 57, 0.9)');
  assert.equal(MAINHUD_COLORS.ct, '#4A7FFC');
  assert.equal(MAINHUD_COLORS.t, '#FC365B');
  assert.equal(MAINHUD_COLORS.money, '#4DCB82');
  assert.equal(MAINHUD_COLORS.hpLoss, '#FDB503');
  assert.equal(
    MAINHUD_GEOMETRY.scoreboardTeamWidth +
      MAINHUD_GEOMETRY.scoreboardGap +
      MAINHUD_GEOMETRY.scoreboardCenterWidth +
      MAINHUD_GEOMETRY.scoreboardGap +
      MAINHUD_GEOMETRY.scoreboardTeamWidth,
    MAINHUD_GEOMETRY.scoreboardWidth,
  );
  assert.equal(MAINHUD_GEOMETRY.roundWinTop, 88);
  assert.equal(MAINHUD_GEOMETRY.roundWinLeftX, 547);
  assert.equal(MAINHUD_GEOMETRY.roundWinRightX, 1097);
  assert.equal(MAINHUD_GEOMETRY.roundWinWidth, 278);
  assert.equal(MAINHUD_GEOMETRY.roundWinHeight, 142);
  assert.equal(MAINHUD_GEOMETRY.roundWinLogoWidth, 100);
  assert.equal(MAINHUD_GEOMETRY.roundWinLogoHeight, 88);
  assert.equal(MAINHUD_GEOMETRY.sideBadgeSize, 56);
  assert.equal(MAINHUD_GEOMETRY.sideBadgeGap, 8);
  assert.equal(MAINHUD_GEOMETRY.timeoutStripTop, 86);
  assert.equal(MAINHUD_GEOMETRY.timeoutStripHeight, 30);
  assert.equal(MAINHUD_GEOMETRY.bombPanelWidth, 280);
  assert.equal(MAINHUD_GEOMETRY.bombPanelHeight, 143);
  assert.equal(MAINHUD_GEOMETRY.bombTimerWidth, 279);
  assert.equal(MAINHUD_GEOMETRY.bombTimerHeight, 30);
  assert.equal(MAINHUD_URGENT_TIMER_THRESHOLD_SEC, 10);
  assert.equal(MAINHUD_ONFIRE_THRESHOLD, 5);
  assert.equal(
    MAINHUD_GEOMETRY.focusWingWidth * 2 + MAINHUD_GEOMETRY.focusCamWidth,
    MAINHUD_GEOMETRY.focusWidth,
  );
  assert.equal(MAINHUD_GEOMETRY.focusNoCamWingWidth * 2, MAINHUD_GEOMETRY.focusWidth);
  assert.equal(MAINHUD_GEOMETRY.killfeedTop, 135);
  assert.equal(MAINHUD_GEOMETRY.killfeedRight, 36);
  assert.equal(MAINHUD_GEOMETRY.killfeedRowHeight, 38);
  assert.equal(MAINHUD_GEOMETRY.killfeedRowGap, 7);
  assert.equal(MAINHUD_TABULAR_STYLE.fontVariantNumeric, 'tabular-nums lining-nums');
  assert.match(String(MAINHUD_TABULAR_STYLE.fontFeatureSettings), /"tnum" 1/);
  assert.match(String(MAINHUD_TABULAR_STYLE.fontFeatureSettings), /"lnum" 1/);
  assert.equal(MAINHUD_TEXT_STYLE.fontVariantNumeric, 'proportional-nums lining-nums');
  assert.match(String(MAINHUD_TEXT_STYLE.fontFeatureSettings), /"pnum" 1/);
  assert.match(String(MAINHUD_TEXT_STYLE.fontFeatureSettings), /"lnum" 1/);
});

test('resolveSideHex returns exact CT/T colors', () => {
  assert.equal(resolveSideHex('CT'), '#4A7FFC');
  assert.equal(resolveSideHex('T'), '#FC365B');
});

test('formatMainHudMapLabel handles de_ prefixes and 3-letter codes', () => {
  assert.equal(formatMainHudMapLabel('de_mirage', true), 'MRG');
  assert.equal(formatMainHudMapLabel('de_inferno', true), 'INF');
  assert.equal(formatMainHudMapLabel('de_overpass', true), 'OVP');
  assert.equal(formatMainHudMapLabel('de_ancient', true), 'ANC');
  assert.equal(formatMainHudMapLabel('de_vertigo', true), 'VTG');
  assert.equal(formatMainHudMapLabel('de_mirage', false), 'MIRAGE');
  assert.equal(formatMainHudMapLabel('de_dust2', false), 'DUST2');
});

test('computeSeriesPipLayout supports BO1, BO2/BO3, and BO5', () => {
  assert.deepEqual(computeSeriesPipLayout('BO1'), { count: 1, widthPx: 23, gapPx: 0 });
  assert.deepEqual(computeSeriesPipLayout('BO3'), { count: 2, widthPx: 23, gapPx: 4 });
  assert.deepEqual(computeSeriesPipLayout('BO2'), { count: 2, widthPx: 23, gapPx: 4 });
  assert.deepEqual(computeSeriesPipLayout('BO5'), { count: 3, widthPx: 14.93, gapPx: 2.6 });
});

test('formatMainHudClock uses CS2 Math.ceil parity, clamps negatives, and pads seconds', () => {
  assert.equal(formatMainHudClock(114.9), '1:55');
  assert.equal(formatMainHudClock(112), '1:52');
  assert.equal(formatMainHudClock(10.9), '0:11');
  assert.equal(formatMainHudClock(10), '0:10');
  assert.equal(formatMainHudClock(0.2), '0:01');
  assert.equal(formatMainHudClock(5), '0:05');
  assert.equal(formatMainHudClock(0), '0:00');
  assert.equal(formatMainHudClock(-10), '0:00');
});

test('formatDefuseCountdown formats seconds:centiseconds matching bombplantdefuse.svg', () => {
  assert.equal(formatDefuseCountdown(9.34), '9:34');
  assert.equal(formatDefuseCountdown(4.05), '4:05');
  assert.equal(formatDefuseCountdown(-2), '0:00');
});

test('resolveMatchPausedState covers preview, case-insensitive GSI countdowns, and admin pause', () => {
  assert.equal(
    resolveMatchPausedState({
      testMatchPausedPreview: true,
      phaseCountdownType: null,
      timeoutActive: false,
      timeoutCallingSide: null,
    }),
    true,
  );
  for (const kind of ['paused', 'PAUSED', 'pause', 'admin_pause', 'admin_paused']) {
    assert.equal(
      resolveMatchPausedState({
        testMatchPausedPreview: false,
        phaseCountdownType: kind,
        timeoutActive: false,
        timeoutCallingSide: null,
      }),
      true,
    );
  }
  assert.equal(
    resolveMatchPausedState({
      testMatchPausedPreview: false,
      phaseCountdownType: null,
      timeoutActive: true,
      timeoutCallingSide: 'ADMIN_PAUSE',
    }),
    true,
  );
  assert.equal(
    resolveMatchPausedState({
      testMatchPausedPreview: false,
      phaseCountdownType: null,
      timeoutActive: true,
      timeoutCallingSide: 'CT',
    }),
    false,
  );
});

test('resolveTimeoutBannerState computes used count and calling side slot', () => {
  assert.deepEqual(
    resolveTimeoutBannerState({
      timeoutActive: true,
      callingSide: 'T',
      ctTimeoutsRemaining: 3,
      tTimeoutsRemaining: 2,
      maxTimeouts: 3,
      leftSide: 'T',
      rightSide: 'CT',
    }),
    {
      isActive: true,
      side: 'left',
      callingTeamSide: 'T',
      usedCount: 1,
      maxTimeouts: 3,
    },
  );
  assert.deepEqual(
    resolveTimeoutBannerState({
      timeoutActive: true,
      callingSide: 'CT',
      ctTimeoutsRemaining: 1,
      tTimeoutsRemaining: 3,
      maxTimeouts: 3,
      leftSide: 'T',
      rightSide: 'CT',
    }),
    {
      isActive: true,
      side: 'right',
      callingTeamSide: 'CT',
      usedCount: 2,
      maxTimeouts: 3,
    },
  );
  assert.equal(
    resolveTimeoutBannerState({
      timeoutActive: false,
      callingSide: 'T',
      ctTimeoutsRemaining: 3,
      tTimeoutsRemaining: 2,
      maxTimeouts: 3,
      leftSide: 'T',
      rightSide: 'CT',
    }).isActive,
    false,
  );
});

test('resolveSideBadgeKind prioritizes timeout over onfire and hides flame during Stage 1', () => {
  assert.equal(
    resolveSideBadgeKind({
      isTimeoutForSide: true,
      isOnFireForSide: true,
      isOnFireBarActiveForSide: false,
    }),
    'timeout',
  );
  assert.equal(
    resolveSideBadgeKind({
      isTimeoutForSide: false,
      isOnFireForSide: true,
      isOnFireBarActiveForSide: true,
    }),
    'none',
  );
  assert.equal(
    resolveSideBadgeKind({
      isTimeoutForSide: false,
      isOnFireForSide: true,
      isOnFireBarActiveForSide: false,
    }),
    'onfire',
  );
  assert.equal(
    resolveTeamWinStreakForSlot({
      slot: 'left',
      isLeftTeamA: false,
      teamAWinStreak: 2,
      teamBWinStreak: 6,
    }),
    6,
  );
});

test('isMainHudUrgentTimer activates strictly for 1..10s CS2 Math.ceil parity during live unpaused play', () => {
  const base = {
    mapPhase: 'live',
    roundPhase: 'live',
    isPaused: false,
    bombState: null,
  };
  assert.equal(isMainHudUrgentTimer({ ...base, remainingSeconds: 10 }), true);
  assert.equal(isMainHudUrgentTimer({ ...base, remainingSeconds: 10.9 }), false);
  assert.equal(isMainHudUrgentTimer({ ...base, remainingSeconds: 0.2 }), true);
  assert.equal(isMainHudUrgentTimer({ ...base, remainingSeconds: 1 }), true);
  assert.equal(isMainHudUrgentTimer({ ...base, remainingSeconds: 11 }), false);
  assert.equal(isMainHudUrgentTimer({ ...base, remainingSeconds: 0 }), false);
  assert.equal(isMainHudUrgentTimer({ ...base, isPaused: true, remainingSeconds: 5 }), false);
  assert.equal(isMainHudUrgentTimer({ ...base, roundPhase: 'freezetime', remainingSeconds: 5 }), false);
  assert.equal(isMainHudUrgentTimer({ ...base, roundPhase: 'over', remainingSeconds: 5 }), false);
  assert.equal(isMainHudUrgentTimer({ ...base, mapPhase: 'warmup', remainingSeconds: 5 }), false);
  assert.equal(isMainHudUrgentTimer({ ...base, bombState: 'planted', remainingSeconds: 5 }), false);
  assert.equal(isMainHudUrgentTimer({ ...base, bombState: 'defusing', remainingSeconds: 5 }), false);
});

test('stepLiveRoundClockAnchor & resolveLiveRoundClockRemainingSec handle sparse GSI, timescale, post-round 0:00, and demo_pause stalls', () => {
  const rk = 'de_mirage:3:live:live';
  const a0 = stepLiveRoundClockAnchor(null, {
    phaseEndsInSec: 114.9,
    packetUpdatedAtMs: 1000,
    nowMs: 1000,
    roundKey: rk,
    hostTimescale: 1,
  });
  assert.equal(a0.isPaused, false);

  // Sparse GSI: interpolates smoothly at 1x up to 5.5s cap
  assert.equal(
    formatMainHudClock(
      resolveLiveRoundClockRemainingSec({
        anchor: a0,
        phaseEndsInSec: 114.9,
        mapPhase: 'live',
        roundPhase: 'live',
        isPaused: false,
        isBombPlanted: false,
        nowMs: 2200,
        hostTimescale: 1,
      }),
    ),
    '1:54',
  );
  assert.equal(
    resolveLiveRoundClockRemainingSec({
      anchor: a0,
      phaseEndsInSec: 114.9,
      mapPhase: 'live',
      roundPhase: 'live',
      isPaused: false,
      isBombPlanted: false,
      nowMs: 15000,
      hostTimescale: 1,
    }),
    109.4,
  );

  // Timescale 2x advances virtual clock twice as fast
  assert.equal(
    resolveLiveRoundClockRemainingSec({
      anchor: a0,
      phaseEndsInSec: 114.9,
      mapPhase: 'live',
      roundPhase: 'live',
      isPaused: false,
      isBombPlanted: false,
      nowMs: 2000,
      hostTimescale: 2,
    }),
    112.9,
  );

  // Stalled phaseEndsInSec across >= 600ms packets locks clock as demo_paused
  const a1 = stepLiveRoundClockAnchor(a0, {
    phaseEndsInSec: 114.9,
    packetUpdatedAtMs: 1300,
    nowMs: 1300,
    roundKey: rk,
    hostTimescale: 1,
  });
  assert.equal(a1.isPaused, false);
  const a2 = stepLiveRoundClockAnchor(a1, {
    phaseEndsInSec: 114.9,
    packetUpdatedAtMs: 1700,
    nowMs: 1700,
    roundKey: rk,
    hostTimescale: 1,
  });
  assert.equal(a2.isPaused, true);
  assert.equal(
    resolveLiveRoundClockRemainingSec({
      anchor: a2,
      phaseEndsInSec: 114.9,
      mapPhase: 'live',
      roundPhase: 'live',
      isPaused: false,
      isBombPlanted: false,
      nowMs: 4000,
      hostTimescale: 1,
    }),
    114.9,
  );

  // Unpausing resumes once phaseEndsInSec changes
  const a3 = stepLiveRoundClockAnchor(a2, {
    phaseEndsInSec: 114.7,
    packetUpdatedAtMs: 4200,
    nowMs: 4200,
    roundKey: rk,
    hostTimescale: 1,
  });
  assert.equal(a3.isPaused, false);
  assert.equal(a3.baseSec, 114.7);

  // Post-round mp_round_restart_delay and gameover always clamp to 0:00
  assert.equal(
    resolveLiveRoundClockRemainingSec({
      anchor: a3,
      phaseEndsInSec: 5,
      mapPhase: 'live',
      roundPhase: 'over',
      isPaused: false,
      isBombPlanted: false,
      nowMs: 4200,
      hostTimescale: 1,
    }),
    0,
  );
  assert.equal(
    resolveLiveRoundClockRemainingSec({
      anchor: a3,
      phaseEndsInSec: 12,
      mapPhase: 'gameover',
      roundPhase: 'live',
      isPaused: false,
      isBombPlanted: false,
      nowMs: 4200,
      hostTimescale: 1,
    }),
    0,
  );
});

test('resolveRoundWinSide and nextRoundWinLatch stay visible during round over and exit at next freezetime', () => {
  assert.equal(
    resolveRoundWinSide({
      mapPhase: 'live',
      roundPhase: 'over',
      winTeam: 'T',
      leftSide: 'T',
      rightSide: 'CT',
    }),
    'left',
  );
  assert.equal(
    resolveRoundWinSide({
      mapPhase: 'live',
      roundPhase: 'over',
      winTeam: 'CT',
      leftSide: 'T',
      rightSide: 'CT',
    }),
    'right',
  );
  assert.equal(
    resolveRoundWinSide({
      previewSide: 'right',
      mapPhase: 'live',
      roundPhase: 'live',
      winTeam: null,
      leftSide: 'T',
      rightSide: 'CT',
    }),
    'right',
  );

  const initial = { activeSide: null, isExiting: false };
  const won = nextRoundWinLatch(initial, {
    mapPhase: 'live',
    roundPhase: 'over',
    winTeam: 'T',
    leftSide: 'T',
    rightSide: 'CT',
  });
  assert.deepEqual(won, { activeSide: 'left', isExiting: false });

  // Still visible while round remains in over phase
  const stillOver = nextRoundWinLatch(won, {
    mapPhase: 'live',
    roundPhase: 'over',
    winTeam: 'T',
    leftSide: 'T',
    rightSide: 'CT',
  });
  assert.deepEqual(stillOver, { activeSide: 'left', isExiting: false });

  // Exits at the start of the next freezetime
  const exiting = nextRoundWinLatch(stillOver, {
    mapPhase: 'live',
    roundPhase: 'freezetime',
    winTeam: null,
    leftSide: 'T',
    rightSide: 'CT',
  });
  assert.deepEqual(exiting, { activeSide: 'left', isExiting: true });

  // Remains exiting if transitioning straight to live
  const exitingLive = nextRoundWinLatch(stillOver, {
    mapPhase: 'live',
    roundPhase: 'live',
    winTeam: null,
    leftSide: 'T',
    rightSide: 'CT',
  });
  assert.deepEqual(exitingLive, { activeSide: 'left', isExiting: true });
});

test('newreplay.svg geometry, Radiona font, and sanitizeHudMode HIGHLIGHT/REPLAY contract', () => {
  assert.match(MAINHUD_REPLAY_FONT_FAMILY, /Radiona/);
  assert.equal(MAINHUD_COLORS.replayTTileBg, '#AB2840');
  assert.equal(MAINHUD_REPLAY_GEOMETRY.badgeLeft, 35);
  assert.equal(MAINHUD_REPLAY_GEOMETRY.badgeTop, 29);
  assert.equal(MAINHUD_REPLAY_GEOMETRY.badgeWidth, 243);
  assert.equal(MAINHUD_REPLAY_GEOMETRY.badgeHeight, 47);
  assert.equal(MAINHUD_REPLAY_GEOMETRY.stripHeight, 116);
  assert.equal(MAINHUD_REPLAY_GEOMETRY.countTileWidth, 114);
  assert.equal(MAINHUD_REPLAY_GEOMETRY.avatarTileWidth, 110);
  assert.equal(MAINHUD_REPLAY_GEOMETRY.countToAvatarGap, 5);
  assert.equal(MAINHUD_REPLAY_GEOMETRY.avatarGap, 9);
  // Left count tile ends at 960 - 221 = 739; right starts at 960 + 222 = 1182
  assert.equal(960 - MAINHUD_REPLAY_GEOMETRY.stripCenterOffsetLeft, 739);
  assert.equal(960 + MAINHUD_REPLAY_GEOMETRY.stripCenterOffsetRight, 1182);
  // Focus card sits at y=933 bottom (147px from bottom), 28px clear above strip y=961
  assert.equal(MAINHUD_REPLAY_GEOMETRY.focusBottom, 147);
  assert.equal(sanitizeHudMode('LIVE'), 'LIVE');
  assert.equal(sanitizeHudMode('highlight'), 'HIGHLIGHT');
  assert.equal(sanitizeHudMode('replay'), 'REPLAY');
  assert.equal(sanitizeHudMode('unknown'), 'LIVE');
});

test('computeHeadshotAvatarImgStyle zooms transparent cutouts tightly and leaves opaque avatars un-zoomed', () => {
  const opaqueStyle = computeHeadshotAvatarImgStyle(
    {
      shotType: 'HEAD_TO_WAIST',
      cropHeightFrac: 0.56,
      bounds: {
        naturalWidth: 400,
        naturalHeight: 600,
        contentLeft: 0,
        contentTop: 0,
        contentRight: 1,
        contentBottom: 1,
        hasTransparency: false,
        shoulderYFrac: 0.35,
      },
    },
    81,
    83,
  );
  assert.equal(opaqueStyle.objectFit, 'cover');
  assert.equal(opaqueStyle.objectPosition, '50% 10%');

  const cutoutStyle = computeHeadshotAvatarImgStyle(
    {
      shotType: 'HEAD_TO_WAIST',
      cropHeightFrac: 0.56,
      bounds: {
        naturalWidth: 1000,
        naturalHeight: 1500,
        contentLeft: 0.18,
        contentTop: 0.04,
        contentRight: 0.82,
        contentBottom: 0.98,
        hasTransparency: true,
        shoulderYFrac: 0.3,
      },
    },
    110,
    116,
  );
  assert.equal(cutoutStyle.position, 'absolute');
  assert.ok(Number.parseFloat(String(cutoutStyle.height)) > 116 * 2.2);
});

test('resolveLiveVetoStepId prefers explicit LIVE step and falls back to active map key', () => {
  const steps = [
    { id: 's1', mapName: 'de_mirage', status: 'COMPLETED' },
    { id: 's2', mapName: 'de_inferno', status: 'LIVE' },
    { id: 's3', mapName: 'de_overpass', status: 'UPCOMING' },
  ];
  assert.equal(resolveLiveVetoStepId(steps, 'de_mirage', normalizeVetoMapKey), 's2');

  const noExplicit = [
    { id: 's1', mapName: 'de_mirage', status: 'COMPLETED' },
    { id: 's2', mapName: 'de_inferno', status: 'UPCOMING' },
    { id: 's3', mapName: 'de_overpass', status: 'UPCOMING' },
  ];
  assert.equal(resolveLiveVetoStepId(noExplicit, 'de_overpass', normalizeVetoMapKey), 's3');
  assert.equal(resolveLiveVetoStepId(noExplicit, 'de_nuke', normalizeVetoMapKey), null);
});

test('MAINHUD_PANEL_GEOMETRY matches all 4 freezetime dropdown SVG specs', () => {
  assert.equal(MAINHUD_PANEL_GEOMETRY.top, 95);
  assert.equal(MAINHUD_PANEL_GEOMETRY.opkOpdWidth, 721);
  assert.equal(MAINHUD_PANEL_GEOMETRY.opkOpdHeight, 173);
  assert.equal(MAINHUD_PANEL_GEOMETRY.roundHistoryMinWidth, 515);
  assert.equal(MAINHUD_PANEL_GEOMETRY.roundHistoryHeight, 164);
  assert.equal(MAINHUD_PANEL_GEOMETRY.teamScoreboardWidth, 721);
  assert.equal(MAINHUD_PANEL_GEOMETRY.teamScoreboardHeight, 240);
  assert.equal(MAINHUD_PANEL_GEOMETRY.teamScoreboardTableWidth, 227);
  assert.equal(MAINHUD_PANEL_GEOMETRY.teamScoreboardRowHeight, 30);
  assert.equal(MAINHUD_PANEL_GEOMETRY.topOfScoreboardWidth, 721);
  assert.equal(MAINHUD_PANEL_GEOMETRY.topOfScoreboardHeight, 315);
  assert.equal(MAINHUD_PANEL_GEOMETRY.topOfScoreboardPortraitWidth, 294);
  assert.equal(MAINHUD_PANEL_GEOMETRY.topOfScoreboardPortraitHeight, 183);
});

test('resolveMatchPointBanner handles previews, live point resolution, and conflict suppression', () => {
  assert.deepEqual(formatMatchPointLabel('MAP'), { label: 'MAP POINT', fontSizePx: 30 });
  assert.deepEqual(formatMatchPointLabel('CHAMPIONSHIP'), {
    label: 'CHAMPIONSHIP POINT',
    fontSizePx: 20,
  });

  assert.deepEqual(
    resolveMatchPointBanner({
      previewKind: 'SERIES',
      previewSide: 'right',
      mapPhase: 'warmup',
      roundPhase: 'over',
      isMatchPaused: true,
      timeoutActive: true,
    }),
    { side: 'right', kind: 'SERIES', label: 'SERIES POINT', fontSizePx: 26 },
  );

  assert.deepEqual(
    resolveMatchPointBanner({
      leftCalloutTop: 'CHAMPIONSHIP',
      rightCalloutTop: null,
      mapPhase: 'live',
      roundPhase: 'freezetime',
      isMatchPaused: false,
      timeoutActive: false,
    }),
    { side: 'left', kind: 'CHAMPIONSHIP', label: 'CHAMPIONSHIP POINT', fontSizePx: 20 },
  );

  // Retracts as soon as freezetime ends (live or over)
  assert.equal(
    resolveMatchPointBanner({
      leftCalloutTop: 'CHAMPIONSHIP',
      rightCalloutTop: null,
      mapPhase: 'live',
      roundPhase: 'live',
      isMatchPaused: false,
      timeoutActive: false,
    }).side,
    null,
  );
  assert.equal(
    resolveMatchPointBanner({
      leftCalloutTop: 'MAP',
      rightCalloutTop: null,
      mapPhase: 'live',
      roundPhase: 'over',
      isMatchPaused: false,
      timeoutActive: false,
    }).side,
    null,
  );

  assert.equal(
    resolveMatchPointBanner({
      leftCalloutTop: 'MAP',
      rightCalloutTop: 'MAP',
      mapPhase: 'live',
      roundPhase: 'freezetime',
      isMatchPaused: false,
      timeoutActive: false,
    }).side,
    null,
  );
});

test('resolveFreezetimePanelKind respects explicit previews, replay mode, and center banner conflicts', () => {
  const base = {
    isReplayMode: false,
    showRoundHistory: false,
    testFreezetimePanel: 'AUTO',
    isMatchPaused: false,
    timeoutActive: false,
    bombState: null,
    roundWinActiveSide: null,
  };
  assert.equal(resolveFreezetimePanelKind(base), 'NONE');
  assert.equal(resolveFreezetimePanelKind({ ...base, testFreezetimePanel: 'OPENER_EFFICIENCY' }), 'OPENER_EFFICIENCY');
  assert.equal(resolveFreezetimePanelKind({ ...base, testFreezetimePanel: 'TEAM_SCOREBOARD' }), 'TEAM_SCOREBOARD');
  assert.equal(resolveFreezetimePanelKind({ ...base, testFreezetimePanel: 'TOP_OF_SCOREBOARD' }), 'TOP_OF_SCOREBOARD');
  assert.equal(resolveFreezetimePanelKind({ ...base, showRoundHistory: true, isFreezetime: true }), 'ROUND_HISTORY');
  assert.equal(resolveFreezetimePanelKind({ ...base, showRoundHistory: true, isFreezetime: false }), 'NONE');
  assert.equal(resolveFreezetimePanelKind({ ...base, showRoundHistory: true, bombState: 'planted' }), 'NONE');
  assert.equal(resolveFreezetimePanelKind({ ...base, showRoundHistory: true, roundWinActiveSide: 'left' }), 'NONE');
  assert.equal(resolveFreezetimePanelKind({ ...base, isReplayMode: true, testFreezetimePanel: 'TEAM_SCOREBOARD' }), 'NONE');
});

test('top-left header cycles between map veto and tournament info every 35s when veto maps exist', () => {
  assert.ok(MAINHUD_TOP_LEFT_CYCLE_MS >= 30_000 && MAINHUD_TOP_LEFT_CYCLE_MS <= 40_000);
  assert.equal(MAINHUD_TOP_LEFT_CYCLE_MS, 35_000);
  assert.equal(toggleTopLeftHeaderView('veto'), 'tournament');
  assert.equal(toggleTopLeftHeaderView('tournament'), 'veto');
  assert.equal(resolveTopLeftHeaderView({ hasVetoMaps: true, cycleView: 'veto' }), 'veto');
  assert.equal(resolveTopLeftHeaderView({ hasVetoMaps: true, cycleView: 'tournament' }), 'tournament');
  assert.equal(resolveTopLeftHeaderView({ hasVetoMaps: false, cycleView: 'veto' }), 'tournament');
});

test('resolveBombPollIntervalMs throttles planted progress polling while keeping defuse timer smooth', () => {
  assert.equal(MAINHUD_BOMB_POLL_MS.planted, 250);
  assert.equal(MAINHUD_BOMB_POLL_MS.defusing, 80);
  assert.equal(resolveBombPollIntervalMs(false), 250);
  assert.equal(resolveBombPollIntervalMs(true), 80);
});

test('M249 resolves to dedicated PNG icon and hotkeys replace 1v1 with tournament header toggle', () => {
  assert.equal(getVpkIconUrl('weapon_m249'), '/icons/m249.png');
  assert.equal(getVpkIconUrl('m249'), '/icons/m249.png');
  assert.equal(DEFAULT_HOTKEYS.swapSides, 'Alt+Y');
  assert.equal(DEFAULT_HOTKEYS.toggleTournamentHeader, 'Alt+6');
  assert.equal(HOTKEY_ACTION_IDS.includes('toggleTournamentHeader'), true);
  assert.equal((HOTKEY_ACTION_IDS as readonly string[]).includes('toggleAuto1v1'), false);
});

test('freezetime 0:01 never flashes 0:00 before live 1:55 holds full second into 1:54', () => {
  const freezeAnchor = stepLiveRoundClockAnchor(null, {
    phaseEndsInSec: 0.9,
    packetUpdatedAtMs: 1000,
    nowMs: 1040,
    roundKey: 'de_mirage:1:live:freezetime',
    hostTimescale: 1,
  });
  assert.equal(freezeAnchor.syncedAtMs, 1000);

  // Even if local interpolation passes 0.9s before the next GSI live packet arrives, stay on 0:01
  assert.equal(
    formatMainHudClock(
      resolveLiveRoundClockRemainingSec({
        anchor: freezeAnchor,
        phaseEndsInSec: 0.9,
        mapPhase: 'live',
        roundPhase: 'freezetime',
        isPaused: false,
        isBombPlanted: false,
        nowMs: 2050,
        hostTimescale: 1,
      }),
    ),
    '0:01',
  );

  // Live round starts at 115.0s -> stays 1:55 through 114.01s before transitioning cleanly to 1:54
  const liveAnchor = stepLiveRoundClockAnchor(freezeAnchor, {
    phaseEndsInSec: 115.0,
    packetUpdatedAtMs: 2060,
    nowMs: 2080,
    roundKey: 'de_mirage:1:live:live',
    hostTimescale: 1,
  });
  assert.equal(
    formatMainHudClock(
      resolveLiveRoundClockRemainingSec({
        anchor: liveAnchor,
        phaseEndsInSec: 115.0,
        mapPhase: 'live',
        roundPhase: 'live',
        isPaused: false,
        isBombPlanted: false,
        nowMs: 2180,
        hostTimescale: 1,
      }),
    ),
    '1:55',
  );
  assert.equal(
    formatMainHudClock(
      resolveLiveRoundClockRemainingSec({
        anchor: liveAnchor,
        phaseEndsInSec: 115.0,
        mapPhase: 'live',
        roundPhase: 'live',
        isPaused: false,
        isBombPlanted: false,
        nowMs: 3050,
        hostTimescale: 1,
      }),
    ),
    '1:55',
  );
  assert.equal(
    formatMainHudClock(
      resolveLiveRoundClockRemainingSec({
        anchor: liveAnchor,
        phaseEndsInSec: 115.0,
        mapPhase: 'live',
        roundPhase: 'live',
        isPaused: false,
        isBombPlanted: false,
        nowMs: 3060,
        hostTimescale: 1,
      }),
    ),
    '1:54',
  );
});





