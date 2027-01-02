import React, { useEffect, useState } from 'react';
import { Flame, Timer } from 'lucide-react';
import { useStageX } from '../../../context/StageXContext';
import { TeamLogo } from '../../shared/TeamLogo';
import { HudSvgMaskIcon } from '../../shared/KdaBroadcastIcons';
import { computeTimeoutRemainingSec } from '../../../utils/tacticalTimeoutLogic';
import { clampHostTimescale, resolveMatchPointCallout } from '../../../utils/stagexLogic';
import { HudComponentAnchor } from '../HudComponentAnchor';
import {
  MAINHUD_COLORS,
  MAINHUD_GEOMETRY,
  MAINHUD_ONFIRE_THRESHOLD,
  MAINHUD_TABULAR_STYLE,
  MAINHUD_TEXT_STYLE,
  MAINHUD_URGENT_TIMER_THRESHOLD_SEC,
  computeSeriesPipLayout,
  formatMainHudClock,
  isMainHudUrgentTimer,
  resolveLiveRoundClockRemainingSec,
  resolveMatchPausedState,
  resolveMatchPointBanner,
  resolveSideBadgeKind,
  resolveSideHex,
  resolveTeamWinStreakForSlot,
  resolveTimeoutBannerState,
  stepLiveRoundClockAnchor,
  type LiveRoundClockAnchor,
  type MainHudSideBadgeKind,
} from './palette';
import { usePresenceLatch } from './usePresenceLatch';

export interface MainScoreboardProps {
  demoMode: boolean;
  demoPhase: 'live' | 'freezetime';
  demoBombState: 'none' | 'planted' | 'defusing' | 'defused' | 'exploded';
  demoUrgentTimer?: boolean;
  hideMapWinPips?: boolean;
  roundWinActiveSide?: 'left' | 'right' | null;
}

const SideIconBadge: React.FC<{
  kind: MainHudSideBadgeKind;
  align: 'left' | 'right';
  colorHex: string;
}> = React.memo(({ kind, align, colorHex }) => {
  const latch = usePresenceLatch<'timeout' | 'onfire'>(
    kind === 'none' ? null : kind,
    200,
  );
  if (!latch.mounted || !latch.value) return null;

  const isTimeout = latch.value === 'timeout';
  const offset = MAINHUD_GEOMETRY.sideBadgeSize + MAINHUD_GEOMETRY.sideBadgeGap;
  const animClass = latch.isExiting
    ? align === 'left'
      ? 'animate-mainhud-badge-exit-left'
      : 'animate-mainhud-badge-exit-right'
    : align === 'left'
      ? 'animate-mainhud-badge-left'
      : 'animate-mainhud-badge-right';

  return (
    <div
      key={`${latch.value}-${align}`}
      data-testid={`mainhud-${latch.value}-badge-${align}`}
      data-phase={latch.isExiting ? 'exit' : 'enter'}
      style={{
        position: 'absolute',
        top: `${MAINHUD_GEOMETRY.sideBadgeTop - MAINHUD_GEOMETRY.scoreboardTop}px`,
        ...(align === 'left' ? { left: `-${offset}px` } : { right: `-${offset}px` }),
        width: `${MAINHUD_GEOMETRY.sideBadgeSize}px`,
        height: `${MAINHUD_GEOMETRY.sideBadgeSize}px`,
        borderRadius: `${MAINHUD_GEOMETRY.sideBadgeRadius}px`,
        backgroundColor: colorHex,
      }}
      className={`${animClass} flex items-center justify-center`}
    >
      {isTimeout ? (
        <Timer className="h-[32px] w-[32px] text-white" strokeWidth={2.4} />
      ) : (
        <Flame className="h-[32px] w-[32px] text-white" fill="#FFFFFF" strokeWidth={1.8} />
      )}
    </div>
  );
});
SideIconBadge.displayName = 'SideIconBadge';

const SeriesWinPips: React.FC<{
  wins: number;
  seriesFormat: string;
  align: 'left' | 'right';
}> = ({ wins, seriesFormat, align }) => {
  const layout = computeSeriesPipLayout(seriesFormat);
  const indices = Array.from({ length: layout.count }, (_, i) => i);
  const ordered = align === 'left' ? [...indices].reverse() : indices;

  return (
    <div
      style={{
        width: '50px',
        height: '6px',
        gap: `${layout.gapPx}px`,
      }}
      className="flex shrink-0 items-center justify-center"
    >
      {ordered.map((idx) => {
        const won = idx < wins;
        return (
          <span
            key={idx}
            style={{
              width: `${layout.widthPx}px`,
              height: '6px',
              backgroundColor: won ? MAINHUD_COLORS.white : MAINHUD_COLORS.mapPipInactive,
              opacity: won ? 1 : 0.45,
            }}
            className="block shrink-0"
          />
        );
      })}
    </div>
  );
};

export const MainScoreboard: React.FC<MainScoreboardProps> = ({
  demoMode,
  demoPhase,
  demoBombState,
  demoUrgentTimer = false,
  hideMapWinPips = false,
  roundWinActiveSide = null,
}) => {
  const { normalizedHud, matchConfig, branding, live, overlayFlags, timeoutState } = useStageX();
  const left = normalizedHud.leftTeam;
  const right = normalizedHud.rightTeam;
  const isLeftTeamA = left === normalizedHud.teamA;

  const leftColor = resolveSideHex(left.side);
  const rightColor = resolveSideHex(right.side);
  const leftName = (left.meta?.name || left.meta?.shortName || 'TEAM A').toUpperCase();
  const rightName = (right.meta?.name || right.meta?.shortName || 'TEAM B').toUpperCase();

  const currentRound = demoMode ? 1 : Math.max(1, (live.map.round || 0) + 1);
  const maxRegRounds = live.gameSource === 'CSGO_LEGACY' ? 30 : 24;
  const mapPhase = demoMode ? 'live' : live.map.phase;
  const roundPhase = demoMode ? demoPhase : live.round.phase;
  const bombState = overlayFlags.testDefusingPreview
    ? 'defusing'
    : demoMode
      ? demoBombState !== 'none'
        ? demoBombState
        : null
      : normalizedHud.c4.state;
  const isBombPlanted = bombState === 'planted' || bombState === 'defusing';

  const isMatchPaused = resolveMatchPausedState({
    testMatchPausedPreview: overlayFlags.testMatchPausedPreview,
    phaseCountdownType: live.round.phaseCountdownType,
    timeoutActive: timeoutState.isActive,
    timeoutCallingSide: timeoutState.callingSide,
  });

  const timeoutBanner = resolveTimeoutBannerState({
    timeoutActive: timeoutState.isActive && !isMatchPaused,
    callingSide: timeoutState.callingSide,
    ctTimeoutsRemaining: timeoutState.ctTimeoutsRemaining,
    tTimeoutsRemaining: timeoutState.tTimeoutsRemaining,
    maxTimeouts: timeoutState.maxTimeouts,
    leftSide: left.side,
    rightSide: right.side,
  });

  const leftStreak = resolveTeamWinStreakForSlot({
    slot: 'left',
    isLeftTeamA,
    teamAWinStreak: matchConfig.teamAWinStreak ?? 0,
    teamBWinStreak: matchConfig.teamBWinStreak ?? 0,
  });
  const rightStreak = resolveTeamWinStreakForSlot({
    slot: 'right',
    isLeftTeamA,
    teamAWinStreak: matchConfig.teamAWinStreak ?? 0,
    teamBWinStreak: matchConfig.teamBWinStreak ?? 0,
  });

  const leftOnFire = leftStreak >= MAINHUD_ONFIRE_THRESHOLD;
  const rightOnFire = rightStreak >= MAINHUD_ONFIRE_THRESHOLD;
  const leftOnFireBarActive = leftOnFire && roundWinActiveSide === 'left';
  const rightOnFireBarActive = rightOnFire && roundWinActiveSide === 'right';

  const halftimeFormat = live.gameSource === 'CSGO_LEGACY' ? 'CSGO_MR15' : 'CS2_MR12';
  const stageStrings = [branding.tournamentTitle, branding.stageSubtitle];
  const leftCallout = resolveMatchPointCallout({
    teamScore: left.roundScore,
    opponentScore: right.roundScore,
    teamSeriesScore: left.seriesScore,
    seriesFormat: matchConfig.seriesFormat,
    halftimeFormat,
    stageStrings,
  });
  const rightCallout = resolveMatchPointCallout({
    teamScore: right.roundScore,
    opponentScore: left.roundScore,
    teamSeriesScore: right.seriesScore,
    seriesFormat: matchConfig.seriesFormat,
    halftimeFormat,
    stageStrings,
  });
  const pointBanner = resolveMatchPointBanner({
    previewKind: overlayFlags.testMatchPointPreview ?? null,
    previewSide: overlayFlags.testMatchPointSidePreview ?? 'left',
    leftCalloutTop: leftCallout?.labelTop ?? null,
    rightCalloutTop: rightCallout?.labelTop ?? null,
    mapPhase,
    roundPhase,
    isMatchPaused,
    timeoutActive: timeoutBanner.isActive,
  });
  const leftOnFireLatch = usePresenceLatch<'onfire'>(leftOnFireBarActive ? 'onfire' : null, 240);
  const rightOnFireLatch = usePresenceLatch<'onfire'>(rightOnFireBarActive ? 'onfire' : null, 240);

  const leftPointBarActive =
    !leftOnFireBarActive &&
    !leftOnFireLatch.mounted &&
    pointBanner.side === 'left' &&
    Boolean(pointBanner.label);
  const rightPointBarActive =
    !rightOnFireBarActive &&
    !rightOnFireLatch.mounted &&
    pointBanner.side === 'right' &&
    Boolean(pointBanner.label);

  const leftBadgeKind = resolveSideBadgeKind({
    isTimeoutForSide: timeoutBanner.isActive && timeoutBanner.side === 'left',
    isOnFireForSide: leftOnFire,
    isOnFireBarActiveForSide: leftOnFireBarActive,
  });
  const rightBadgeKind = resolveSideBadgeKind({
    isTimeoutForSide: timeoutBanner.isActive && timeoutBanner.side === 'right',
    isOnFireForSide: rightOnFire,
    isOnFireBarActiveForSide: rightOnFireBarActive,
  });

  const hostTimescale = clampHostTimescale(live.round.hostTimescale, 1);
  const liveClockRoundKey = `${live.map.name}:${live.map.round}:${mapPhase}:${roundPhase}`;
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [liveClockAnchor, setLiveClockAnchor] = useState<LiveRoundClockAnchor | null>(null);
  const [demoUrgentSec, setDemoUrgentSec] = useState<number>(MAINHUD_URGENT_TIMER_THRESHOLD_SEC);

  useEffect(() => {
    if (demoMode) {
      setLiveClockAnchor(null);
      return;
    }
    const stepNowMs = Date.now();
    setNowMs(stepNowMs);
    setLiveClockAnchor((prev) =>
      stepLiveRoundClockAnchor(prev, {
        phaseEndsInSec: live.round.phaseEndsInSec,
        packetUpdatedAtMs: live.updatedAt ?? 0,
        nowMs: stepNowMs,
        roundKey: liveClockRoundKey,
        hostTimescale,
      }),
    );
  }, [demoMode, live.round.phaseEndsInSec, live.updatedAt, liveClockRoundKey, hostTimescale]);

  const anchorMatchesCurrent =
    liveClockAnchor !== null &&
    liveClockAnchor.roundKey === liveClockRoundKey &&
    Math.abs(Math.max(0, live.round.phaseEndsInSec || 0) - liveClockAnchor.baseSec) < 0.04;

  const shouldTickLiveClock =
    !demoMode &&
    !isMatchPaused &&
    !isBombPlanted &&
    mapPhase !== 'gameover' &&
    roundPhase !== 'over' &&
    live.round.phaseEndsInSec > 0 &&
    !(anchorMatchesCurrent && liveClockAnchor?.isPaused);

  useEffect(() => {
    if (!timeoutBanner.isActive && !shouldTickLiveClock) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [timeoutBanner.isActive, shouldTickLiveClock]);

  useEffect(() => {
    if (
      !demoMode ||
      !demoUrgentTimer ||
      demoPhase !== 'live' ||
      bombState !== null ||
      isMatchPaused ||
      timeoutBanner.isActive
    ) {
      setDemoUrgentSec(MAINHUD_URGENT_TIMER_THRESHOLD_SEC);
      return;
    }
    setDemoUrgentSec(MAINHUD_URGENT_TIMER_THRESHOLD_SEC);
    const intervalId = window.setInterval(() => {
      setDemoUrgentSec((prev) => (prev <= 1 ? MAINHUD_URGENT_TIMER_THRESHOLD_SEC : prev - 1));
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [demoMode, demoUrgentTimer, demoPhase, bombState, isMatchPaused, timeoutBanner.isActive]);

  let topLabel = `ROUND ${currentRound} / ${maxRegRounds}`;
  if (timeoutBanner.isActive) {
    topLabel = 'TIMEOUT';
  } else if (mapPhase === 'warmup') {
    topLabel = 'WARMUP';
  } else if (bombState === 'defusing') {
    topLabel = 'DEFUSING';
  } else if (bombState === 'planted') {
    topLabel = 'BOMB PLANTED';
  } else if (demoMode && demoPhase === 'freezetime') {
    topLabel = 'FREEZETIME';
  }

  const liveClockRemainingSec = resolveLiveRoundClockRemainingSec({
    anchor: anchorMatchesCurrent ? liveClockAnchor : null,
    phaseEndsInSec: live.round.phaseEndsInSec,
    mapPhase,
    roundPhase,
    isPaused: isMatchPaused,
    isBombPlanted,
    nowMs,
    hostTimescale,
  });

  const remainingSeconds = timeoutBanner.isActive
    ? timeoutState.endsAtMs !== null
      ? computeTimeoutRemainingSec(timeoutState, nowMs)
      : liveClockRemainingSec
    : demoMode
      ? demoPhase === 'freezetime'
        ? 15
        : demoUrgentTimer && bombState === null
          ? demoUrgentSec
          : 112
      : liveClockRemainingSec;

  const timerValue = formatMainHudClock(remainingSeconds);
  const isUrgentTimer = isMainHudUrgentTimer({
    mapPhase,
    roundPhase,
    isPaused: isMatchPaused || timeoutBanner.isActive,
    bombState,
    remainingSeconds,
  });
  const clockColor =
    bombState === 'planted' || bombState === 'defusing'
      ? MAINHUD_COLORS.t
      : MAINHUD_COLORS.white;

  const showTimeoutStripLeft =
    timeoutBanner.isActive && timeoutBanner.side === 'left' && roundWinActiveSide !== 'left';
  const showTimeoutStripRight =
    timeoutBanner.isActive && timeoutBanner.side === 'right' && roundWinActiveSide !== 'right';

  const leftPointLatch = usePresenceLatch<{ kind: string; label: string; fontSizePx: number }>(
    leftPointBarActive && pointBanner.label
      ? {
          kind: pointBanner.kind ?? 'POINT',
          label: pointBanner.label,
          fontSizePx: pointBanner.fontSizePx,
        }
      : null,
    240,
  );
  const rightPointLatch = usePresenceLatch<{ kind: string; label: string; fontSizePx: number }>(
    rightPointBarActive && pointBanner.label
      ? {
          kind: pointBanner.kind ?? 'POINT',
          label: pointBanner.label,
          fontSizePx: pointBanner.fontSizePx,
        }
      : null,
    240,
  );

  const timeoutStripLatch = usePresenceLatch<{
    side: 'left' | 'right';
    usedCount: number;
    maxTimeouts: number;
  }>(
    showTimeoutStripLeft || showTimeoutStripRight
      ? {
          side: showTimeoutStripLeft ? 'left' : 'right',
          usedCount: timeoutBanner.usedCount,
          maxTimeouts: timeoutBanner.maxTimeouts,
        }
      : null,
    220,
  );

  return (
    <HudComponentAnchor anchor="top-center" zIndex={30}>
      <header
        data-testid="mainhud-scoreboard"
        data-paused={isMatchPaused ? 'true' : 'false'}
        data-timeout={timeoutBanner.isActive ? timeoutBanner.side ?? 'true' : 'false'}
        style={{
          ...MAINHUD_TEXT_STYLE,
          top: `${MAINHUD_GEOMETRY.scoreboardTop}px`,
          gap: `${MAINHUD_GEOMETRY.scoreboardGap}px`,
        }}
        className="mainhud-contain pointer-events-none absolute left-1/2 z-30 flex -translate-x-1/2 items-center select-none"
      >
        {/* Outer 56x56 badges (timeout.svg & onfire2.svg) */}
        <SideIconBadge kind={leftBadgeKind} align="left" colorHex={leftColor} />
        <SideIconBadge kind={rightBadgeKind} align="right" colorHex={rightColor} />

        {/* Left Team Bar (280x56 = 269 dark + 11 inner side stripe, with wiping ON FIRE & POINT overlays) */}
        <div
          data-testid="mainhud-team-left"
          data-onfire-bar={leftOnFireBarActive ? 'true' : 'false'}
          data-point-bar={leftPointBarActive ? pointBanner.kind ?? 'true' : 'false'}
          style={{
            width: `${MAINHUD_GEOMETRY.scoreboardTeamWidth}px`,
            height: `${MAINHUD_GEOMETRY.scoreboardTeamHeight}px`,
            backgroundColor: MAINHUD_COLORS.surface,
          }}
          className="relative flex shrink-0 items-center overflow-hidden rounded-l-[10px]"
        >
          <div className="flex min-w-0 flex-1 items-center justify-center px-[16px]">
            <span
              className="truncate font-extrabold uppercase tracking-[0.02em] text-white"
              style={{ ...MAINHUD_TEXT_STYLE, fontSize: '18px', lineHeight: 1 }}
            >
              {leftName}
            </span>
          </div>
          <div className="mr-[8px] flex h-[38px] w-[43px] shrink-0 items-center justify-center">
            {left.meta?.logoUrl ? (
              <TeamLogo team={left.meta} size={36} className="bg-transparent object-contain" />
            ) : (
              <span className="text-[12px] font-extrabold uppercase text-white/60">
                {left.meta?.shortName || 'A'}
              </span>
            )}
          </div>
          <div
            style={{
              width: `${MAINHUD_GEOMETRY.scoreboardTeamStripeWidth}px`,
              backgroundColor: leftColor,
            }}
            className="h-full shrink-0"
          />
          {leftPointLatch.mounted && leftPointLatch.value && (
            <div
              key={`${leftPointLatch.value.kind}-left`}
              data-testid="mainhud-point-bar-left"
              data-phase={leftPointLatch.isExiting ? 'exit' : 'enter'}
              style={{ backgroundColor: leftColor }}
              className={`${
                leftPointLatch.isExiting
                  ? 'animate-mainhud-point-exit-left'
                  : 'animate-mainhud-point-wipe-left'
              } absolute inset-0 z-10 overflow-hidden`}
            >
              <div
                className={`${
                  leftPointLatch.isExiting
                    ? 'animate-mainhud-point-exit-inner-left'
                    : 'animate-mainhud-point-wipe-inner-left'
                } flex h-full w-full items-center justify-center`}
              >
                <span
                  style={{
                    ...MAINHUD_TEXT_STYLE,
                    fontSize: `${leftPointLatch.value.fontSizePx}px`,
                    lineHeight: 1,
                  }}
                  className="whitespace-nowrap px-[12px] font-extrabold uppercase tracking-[0.02em] text-white"
                >
                  {leftPointLatch.value.label}
                </span>
              </div>
            </div>
          )}
          {leftOnFireLatch.mounted && (
            <div
              data-testid="mainhud-onfire-bar-left"
              data-phase={leftOnFireLatch.isExiting ? 'exit' : 'enter'}
              style={{ backgroundColor: leftColor }}
              className={`${
                leftOnFireLatch.isExiting
                  ? 'animate-mainhud-point-exit-left'
                  : 'animate-mainhud-point-wipe-left'
              } absolute inset-0 z-20 overflow-hidden`}
            >
              <div
                className={`${
                  leftOnFireLatch.isExiting
                    ? 'animate-mainhud-point-exit-inner-left'
                    : 'animate-mainhud-point-wipe-inner-left'
                } flex h-full w-full items-center justify-center`}
              >
                <span
                  style={{ ...MAINHUD_TEXT_STYLE, fontSize: '34px', lineHeight: 1 }}
                  className="font-extrabold uppercase tracking-[0.02em] text-white"
                >
                  ON FIRE
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Center #scorecard (265x68, rx=10, #211739) */}
        <div
          data-testid="mainhud-scorecard"
          style={{
            width: `${MAINHUD_GEOMETRY.scoreboardCenterWidth}px`,
            height: `${MAINHUD_GEOMETRY.scoreboardCenterHeight}px`,
            backgroundColor: MAINHUD_COLORS.surface,
            borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
          }}
          className={`flex shrink-0 flex-col px-[12px] ${
            isMatchPaused ? 'justify-center' : 'justify-between pt-[6px] pb-[6px]'
          }`}
        >
          {isMatchPaused ? (
            <div className="grid w-full grid-cols-[62px_1fr_62px] items-center">
              <span
                data-testid="mainhud-score-left"
                className="text-center font-extrabold text-white"
                style={{ ...MAINHUD_TEXT_STYLE, fontSize: '47px', lineHeight: 0.92 }}
              >
                {left.roundScore}
              </span>
              <div
                data-testid="mainhud-match-paused"
                className="animate-mainhud-label-in flex flex-col items-center justify-center text-center font-extrabold uppercase tracking-[0.02em] text-white"
                style={{ ...MAINHUD_TEXT_STYLE, fontSize: '21px', lineHeight: 0.98 }}
              >
                <span>MATCH</span>
                <span>PAUSED</span>
              </div>
              <span
                data-testid="mainhud-score-right"
                className="text-center font-extrabold text-white"
                style={{ ...MAINHUD_TEXT_STYLE, fontSize: '47px', lineHeight: 0.92 }}
              >
                {right.roundScore}
              </span>
            </div>
          ) : (
            <>
              <div className="flex h-[15px] w-full items-center justify-between">
                {hideMapWinPips ? (
                  <span className="w-[50px] shrink-0" aria-hidden="true" />
                ) : (
                  <SeriesWinPips
                    wins={left.seriesScore}
                    seriesFormat={matchConfig.seriesFormat}
                    align="left"
                  />
                )}
                <span
                  data-testid="mainhud-round-label"
                  className="truncate px-1 text-center font-extrabold uppercase tracking-[0.02em] text-white"
                  style={{
                    ...MAINHUD_TEXT_STYLE,
                    fontSize: '13.5px',
                    lineHeight: 1,
                  }}
                >
                  {topLabel}
                </span>
                {hideMapWinPips ? (
                  <span className="w-[50px] shrink-0" aria-hidden="true" />
                ) : (
                  <SeriesWinPips
                    wins={right.seriesScore}
                    seriesFormat={matchConfig.seriesFormat}
                    align="right"
                  />
                )}
              </div>

              <div className="grid w-full grid-cols-[62px_1fr_62px] items-center">
                <span
                  data-testid="mainhud-score-left"
                  className="text-center font-extrabold text-white"
                  style={{
                    ...MAINHUD_TEXT_STYLE,
                    fontSize: '47px',
                    lineHeight: 0.92,
                  }}
                >
                  {left.roundScore}
                </span>
                <span
                  data-testid="mainhud-clock"
                  data-urgent={isUrgentTimer ? 'true' : 'false'}
                  data-bomb-planted={isBombPlanted ? 'true' : 'false'}
                  style={{
                    ...MAINHUD_TABULAR_STYLE,
                    fontSize: '32px',
                    lineHeight: 1,
                    color: clockColor,
                  }}
                  className="flex h-[36px] items-center justify-center overflow-visible text-center font-extrabold tracking-[0.01em]"
                >
                  {isBombPlanted ? (
                    <span
                      data-testid="mainhud-bomb-c4-icon"
                      data-c4-color={MAINHUD_COLORS.t}
                      className="animate-mainhud-c4-flicker flex items-center justify-center"
                    >
                      <HudSvgMaskIcon
                        src="/icons/c4.svg"
                        color={MAINHUD_COLORS.t}
                        widthPx={22}
                        heightPx={34}
                      />
                    </span>
                  ) : isUrgentTimer ? (
                    <span
                      key={timerValue}
                      data-testid="mainhud-clock-urgent-tick"
                      style={{
                        ...MAINHUD_TABULAR_STYLE,
                        fontSize: '32px',
                        lineHeight: 1,
                        color: MAINHUD_COLORS.white,
                      }}
                      className="animate-mainhud-urgent-tick"
                    >
                      {timerValue}
                    </span>
                  ) : (
                    timerValue
                  )}
                </span>
                <span
                  data-testid="mainhud-score-right"
                  className="text-center font-extrabold text-white"
                  style={{
                    ...MAINHUD_TEXT_STYLE,
                    fontSize: '47px',
                    lineHeight: 0.92,
                  }}
                >
                  {right.roundScore}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Right Team Bar (280x56 = 11 inner side stripe + 269 dark, with wiping ON FIRE & POINT overlays) */}
        <div
          data-testid="mainhud-team-right"
          data-onfire-bar={rightOnFireBarActive ? 'true' : 'false'}
          data-point-bar={rightPointBarActive ? pointBanner.kind ?? 'true' : 'false'}
          style={{
            width: `${MAINHUD_GEOMETRY.scoreboardTeamWidth}px`,
            height: `${MAINHUD_GEOMETRY.scoreboardTeamHeight}px`,
            backgroundColor: MAINHUD_COLORS.surface,
          }}
          className="relative flex shrink-0 items-center overflow-hidden rounded-r-[10px]"
        >
          <div
            style={{
              width: `${MAINHUD_GEOMETRY.scoreboardTeamStripeWidth}px`,
              backgroundColor: rightColor,
            }}
            className="h-full shrink-0"
          />
          <div className="ml-[8px] flex h-[38px] w-[43px] shrink-0 items-center justify-center">
            {right.meta?.logoUrl ? (
              <TeamLogo team={right.meta} size={36} className="bg-transparent object-contain" />
            ) : (
              <span className="text-[12px] font-extrabold uppercase text-white/60">
                {right.meta?.shortName || 'B'}
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-center px-[16px]">
            <span
              className="truncate font-extrabold uppercase tracking-[0.02em] text-white"
              style={{ ...MAINHUD_TEXT_STYLE, fontSize: '18px', lineHeight: 1 }}
            >
              {rightName}
            </span>
          </div>
          {rightPointLatch.mounted && rightPointLatch.value && (
            <div
              key={`${rightPointLatch.value.kind}-right`}
              data-testid="mainhud-point-bar-right"
              data-phase={rightPointLatch.isExiting ? 'exit' : 'enter'}
              style={{ backgroundColor: rightColor }}
              className={`${
                rightPointLatch.isExiting
                  ? 'animate-mainhud-point-exit-right'
                  : 'animate-mainhud-point-wipe-right'
              } absolute inset-0 z-10 overflow-hidden`}
            >
              <div
                className={`${
                  rightPointLatch.isExiting
                    ? 'animate-mainhud-point-exit-inner-right'
                    : 'animate-mainhud-point-wipe-inner-right'
                } flex h-full w-full items-center justify-center`}
              >
                <span
                  style={{
                    ...MAINHUD_TEXT_STYLE,
                    fontSize: `${rightPointLatch.value.fontSizePx}px`,
                    lineHeight: 1,
                  }}
                  className="whitespace-nowrap px-[12px] font-extrabold uppercase tracking-[0.02em] text-white"
                >
                  {rightPointLatch.value.label}
                </span>
              </div>
            </div>
          )}
          {rightOnFireLatch.mounted && (
            <div
              data-testid="mainhud-onfire-bar-right"
              data-phase={rightOnFireLatch.isExiting ? 'exit' : 'enter'}
              style={{ backgroundColor: rightColor }}
              className={`${
                rightOnFireLatch.isExiting
                  ? 'animate-mainhud-point-exit-right'
                  : 'animate-mainhud-point-wipe-right'
              } absolute inset-0 z-20 overflow-hidden`}
            >
              <div
                className={`${
                  rightOnFireLatch.isExiting
                    ? 'animate-mainhud-point-exit-inner-right'
                    : 'animate-mainhud-point-wipe-inner-right'
                } flex h-full w-full items-center justify-center`}
              >
                <span
                  style={{ ...MAINHUD_TEXT_STYLE, fontSize: '34px', lineHeight: 1 }}
                  className="font-extrabold uppercase tracking-[0.02em] text-white"
                >
                  ON FIRE
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Timeout Used Strip (timeout.svg: scorecard_2 280x30 under calling team bar) */}
        {timeoutStripLatch.mounted && timeoutStripLatch.value && (
          <div
            data-testid="mainhud-timeout-used"
            data-phase={timeoutStripLatch.isExiting ? 'exit' : 'enter'}
            style={{
              position: 'absolute',
              top: `${MAINHUD_GEOMETRY.timeoutStripTop - MAINHUD_GEOMETRY.scoreboardTop}px`,
              ...(timeoutStripLatch.value.side === 'left' ? { left: 0 } : { right: 0 }),
              width: `${MAINHUD_GEOMETRY.timeoutStripWidth}px`,
              height: `${MAINHUD_GEOMETRY.timeoutStripHeight}px`,
              borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
            }}
            className="overflow-hidden"
          >
            <div
              style={{
                borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
                backgroundColor: MAINHUD_COLORS.surface,
              }}
              className={`${
                timeoutStripLatch.isExiting ? 'animate-mainhud-strip-exit' : 'animate-mainhud-strip-wipe'
              } h-full w-full overflow-hidden`}
            >
              <div
                className={`${
                  timeoutStripLatch.isExiting
                    ? 'animate-mainhud-strip-exit-inner'
                    : 'animate-mainhud-strip-wipe-inner'
                } flex h-full w-full items-center justify-center`}
              >
                <span
                  style={{ ...MAINHUD_TEXT_STYLE, fontSize: '15px', lineHeight: 1 }}
                  className="font-extrabold uppercase tracking-[0.03em] text-white"
                >
                  USED {timeoutStripLatch.value.usedCount} OF {timeoutStripLatch.value.maxTimeouts}
                </span>
              </div>
            </div>
          </div>
        )}
      </header>
    </HudComponentAnchor>
  );
};
