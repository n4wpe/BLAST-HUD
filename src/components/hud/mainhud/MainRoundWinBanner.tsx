import React, { useEffect, useRef, useState } from 'react';
import { useStageX } from '../../../context/StageXContext';
import { TeamLogo } from '../../shared/TeamLogo';
import { HudComponentAnchor } from '../HudComponentAnchor';
import {
  MAINHUD_COLORS,
  MAINHUD_GEOMETRY,
  MAINHUD_ONFIRE_THRESHOLD,
  MAINHUD_ROUND_WIN_TIMING,
  MAINHUD_TEXT_STYLE,
  nextRoundWinLatch,
  resolveSideHex,
  resolveTeamWinStreakForSlot,
  type RoundWinLatchState,
} from './palette';

export interface MainRoundWinBannerProps {
  demoMode: boolean;
  demoPhase: 'live' | 'freezetime';
  onActiveSideChange?: (side: 'left' | 'right' | null) => void;
}

interface RoundWinBannerState extends RoundWinLatchState {
  nonce: number;
}

export const MainRoundWinBanner: React.FC<MainRoundWinBannerProps> = ({
  demoMode,
  demoPhase,
  onActiveSideChange,
}) => {
  const { normalizedHud, matchConfig, live, overlayFlags } = useStageX();
  const previewSide = overlayFlags.testRoundWinPreview ?? null;
  const mapPhase = demoMode ? 'live' : live.map.phase;
  const roundPhase = demoMode ? demoPhase : live.round.phase;
  const winTeam = demoMode ? null : live.round.winTeam ?? null;
  const leftSide = normalizedHud.leftTeam.side;
  const rightSide = normalizedHud.rightTeam.side;
  const isLeftTeamA = normalizedHud.leftTeam === normalizedHud.teamA;

  const [latch, setLatch] = useState<RoundWinBannerState>({
    activeSide: null,
    isExiting: false,
    nonce: 0,
  });
  const exitTimerRef = useRef<number | null>(null);
  const prevRoundPhaseRef = useRef<string>(roundPhase);

  useEffect(() => {
    onActiveSideChange?.(latch.activeSide && !latch.isExiting ? latch.activeSide : null);
  }, [latch.activeSide, latch.isExiting, onActiveSideChange]);

  useEffect(() => {
    const isFreshWinTransition =
      prevRoundPhaseRef.current !== 'over' && roundPhase === 'over' && Boolean(winTeam);
    prevRoundPhaseRef.current = roundPhase;

    setLatch((prev) => {
      const next = nextRoundWinLatch(
        { activeSide: prev.activeSide, isExiting: prev.isExiting },
        {
          previewSide,
          mapPhase,
          roundPhase,
          winTeam,
          leftSide,
          rightSide,
        },
      );

      const changedSide = next.activeSide !== prev.activeSide && next.activeSide !== null;
      const restartedPreview =
        !next.isExiting && prev.isExiting && next.activeSide !== null;
      const shouldBumpNonce =
        changedSide || restartedPreview || (isFreshWinTransition && Boolean(next.activeSide));

      if (
        next.activeSide === prev.activeSide &&
        next.isExiting === prev.isExiting &&
        !shouldBumpNonce
      ) {
        return prev;
      }

      return {
        ...next,
        nonce: shouldBumpNonce ? prev.nonce + 1 : prev.nonce,
      };
    });
  }, [previewSide, mapPhase, roundPhase, winTeam, leftSide, rightSide]);

  useEffect(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }

    if (latch.isExiting && latch.activeSide !== null) {
      exitTimerRef.current = window.setTimeout(() => {
        setLatch((prev) => ({ activeSide: null, isExiting: false, nonce: prev.nonce }));
        exitTimerRef.current = null;
      }, MAINHUD_ROUND_WIN_TIMING.exitMs);
    }

    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, [latch.activeSide, latch.isExiting]);

  if (!latch.activeSide) {
    return null;
  }

  const side = latch.activeSide;
  const team = side === 'left' ? normalizedHud.leftTeam : normalizedHud.rightTeam;
  const accentHex = resolveSideHex(team.side);
  const score = team.roundScore;
  const winStreak = resolveTeamWinStreakForSlot({
    slot: side,
    isLeftTeamA,
    teamAWinStreak: matchConfig.teamAWinStreak ?? 0,
    teamBWinStreak: matchConfig.teamBWinStreak ?? 0,
  });
  const bar1Label =
    winStreak >= MAINHUD_ONFIRE_THRESHOLD ? `${winStreak} IN A ROW` : 'ROUND WINNER';
  const offsetLeft =
    side === 'left'
      ? MAINHUD_GEOMETRY.roundWinLeftX -
        (MAINHUD_GEOMETRY.canvasWidth - MAINHUD_GEOMETRY.scoreboardWidth) / 2
      : MAINHUD_GEOMETRY.roundWinRightX -
        (MAINHUD_GEOMETRY.canvasWidth - MAINHUD_GEOMETRY.scoreboardWidth) / 2;

  return (
    <HudComponentAnchor anchor="top-center" zIndex={29}>
      <div
        data-testid="mainhud-roundwin-anchor"
        style={{
          ...MAINHUD_TEXT_STYLE,
          top: `${MAINHUD_GEOMETRY.roundWinTop}px`,
          width: `${MAINHUD_GEOMETRY.scoreboardWidth}px`,
          height: `${MAINHUD_GEOMETRY.roundWinHeight}px`,
        }}
        className="mainhud-contain pointer-events-none absolute left-1/2 z-[29] -translate-x-1/2 select-none"
      >
        <div
          key={`${side}-${latch.nonce}`}
          data-testid={`mainhud-roundwin-${side}`}
          data-roundwin-phase={latch.isExiting ? 'exit' : 'enter'}
          style={{
            left: `${offsetLeft}px`,
            width: `${MAINHUD_GEOMETRY.roundWinWidth}px`,
            height: `${MAINHUD_GEOMETRY.roundWinHeight}px`,
            borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
          }}
          className="absolute top-0 overflow-hidden"
        >
          <div
            className={`${
              latch.isExiting ? 'animate-mainhud-roundwin-exit' : ''
            } relative h-full w-full overflow-hidden`}
          >
            <div
              className={`${
                latch.isExiting ? 'animate-mainhud-roundwin-exit-inner' : ''
              } relative h-full w-full`}
            >
              {/* Leading team-color accent curtain for Bar 1 */}
              <div
                style={{
                  backgroundColor: accentHex,
                }}
                className="animate-mainhud-roundwin-curtain absolute inset-0"
              />

              {/* Bar 1 (roundwinleft1 / roundwinright1): team logo + ROUND WINNER / X IN A ROW */}
              <div
                data-testid="mainhud-roundwin-bar1"
                style={{
                  backgroundColor: MAINHUD_COLORS.surface,
                  animationDelay: '75ms',
                }}
                className="animate-mainhud-roundwin-wipe-top absolute inset-0 overflow-hidden"
              >
                <div
                  style={{ animationDelay: '75ms' }}
                  className="animate-mainhud-roundwin-wipe-top-inner flex h-full w-full flex-col items-center justify-between pt-[12px] pb-[15px]"
                >
                  <div
                    style={{
                      width: `${MAINHUD_GEOMETRY.roundWinLogoWidth}px`,
                      height: `${MAINHUD_GEOMETRY.roundWinLogoHeight}px`,
                    }}
                    className="flex shrink-0 items-center justify-center"
                  >
                    {team.meta?.logoUrl ? (
                      <TeamLogo
                        team={team.meta}
                        size={84}
                        className="max-h-[88px] max-w-[100px] bg-transparent object-contain"
                      />
                    ) : (
                      <span
                        style={{ ...MAINHUD_TEXT_STYLE, fontSize: '28px', lineHeight: 1 }}
                        className="font-extrabold uppercase tracking-[0.04em] text-white/80"
                      >
                        {team.meta?.shortName || (side === 'left' ? 'A' : 'B')}
                      </span>
                    )}
                  </div>
                  <span
                    data-testid="mainhud-roundwin-label"
                    style={{
                      ...MAINHUD_TEXT_STYLE,
                      fontSize: '25px',
                      lineHeight: 1,
                      color: MAINHUD_COLORS.white,
                    }}
                    className="shrink-0 font-extrabold uppercase tracking-[0.02em]"
                  >
                    {bar1Label}
                  </span>
                </div>
              </div>

              {/* Leading bottom-to-top team-color accent curtain for Bar 2 */}
              <div
                style={{
                  backgroundColor: accentHex,
                  animationDelay: `${MAINHUD_ROUND_WIN_TIMING.bar2DelayMs}ms`,
                }}
                className="animate-mainhud-roundwin-curtain-up absolute inset-0"
              />

              {/* Bar 2 (roundwinleft2 / roundwinright2): updated round score, wipes up behind accent curtain */}
              <div
                data-testid="mainhud-roundwin-bar2"
                style={{
                  backgroundColor: MAINHUD_COLORS.surface,
                  animationDelay: `${MAINHUD_ROUND_WIN_TIMING.bar2DelayMs + 85}ms`,
                }}
                className="animate-mainhud-roundwin-slide-in absolute inset-0 overflow-hidden"
              >
                <div
                  style={{ animationDelay: `${MAINHUD_ROUND_WIN_TIMING.bar2DelayMs + 85}ms` }}
                  className="animate-mainhud-roundwin-slide-in-inner flex h-full w-full items-center justify-center"
                >
                  <span
                    data-testid="mainhud-roundwin-score"
                    style={{
                      ...MAINHUD_TEXT_STYLE,
                      fontSize: '96px',
                      lineHeight: 1,
                      color: accentHex,
                    }}
                    className="font-extrabold"
                  >
                    {score}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </HudComponentAnchor>
  );
};
