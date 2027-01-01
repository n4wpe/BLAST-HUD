import React, { useMemo } from 'react';
import { Clock } from 'lucide-react';
import { useStageX } from '../../../context/StageXContext';
import type { RoundWinCondition } from '../../../types/stagex';
import { buildRoundHistoryBarModel, type RoundHistoryCellModel } from '../../../utils/roundHistoryBarLogic';
import { HudSvgMaskIcon } from '../../shared/KdaBroadcastIcons';
import { TeamLogo } from '../../shared/TeamLogo';
import { HudComponentAnchor } from '../HudComponentAnchor';
import { MAINHUD_COLORS, MAINHUD_PANEL_GEOMETRY, MAINHUD_TEXT_STYLE } from './palette';

export interface MainRoundHistoryPanelProps {
  demoMode: boolean;
  exiting?: boolean;
}

const WinConditionGlyph: React.FC<{ reason: RoundWinCondition | null }> = ({ reason }) => {
  if (!reason) return null;
  if (reason === 'TIME') {
    return <Clock className="h-[15px] w-[15px] text-white" strokeWidth={2.4} />;
  }
  const src =
    reason === 'DEFUSE'
      ? '/icons/defusekit.svg'
      : reason === 'BOMB'
        ? '/icons/c4_explosion.svg'
        : '/icons/elimination.svg';
  return (
    <HudSvgMaskIcon
      src={src}
      color={MAINHUD_COLORS.white}
      widthPx={15}
      heightPx={15}
    />
  );
};

const RoundColumn: React.FC<{
  cell: RoundHistoryCellModel;
  cellWidthPx: number;
}> = ({ cell, cellWidthPx }) => {
  const showTop = cell.isPlayed && cell.winnerTeam === 'left';
  const showBottom = cell.isPlayed && cell.winnerTeam === 'right';

  return (
    <div
      style={{ width: `${cellWidthPx}px` }}
      className="flex shrink-0 flex-col items-center justify-center gap-[6px]"
    >
      <div className="flex h-[22px] w-full items-center justify-center">
        {showTop && <WinConditionGlyph reason={cell.reason} />}
      </div>
      <div
        style={{
          ...MAINHUD_TEXT_STYLE,
          width: `${cellWidthPx}px`,
          height: '25px',
          border: '1px solid #FFFFFF',
          backgroundColor: cell.isPlayed ? MAINHUD_COLORS.surface : 'rgba(33, 23, 57, 0.55)',
          opacity: cell.isPlayed ? 1 : 0.45,
          fontSize: cell.roundNumber >= 10 ? '12px' : '13px',
          lineHeight: 1,
        }}
        className="flex items-center justify-center font-extrabold text-white"
      >
        {cell.roundNumber}
      </div>
      <div className="flex h-[22px] w-full items-center justify-center">
        {showBottom && <WinConditionGlyph reason={cell.reason} />}
      </div>
    </div>
  );
};

/**
 * Matches svg/round_history.svg (top: 95px, rx=10, #211739) while keeping every
 * MR12/MR15/OT round box non-overlapping and legible with team logos and white win glyphs.
 */
export const MainRoundHistoryPanel: React.FC<MainRoundHistoryPanelProps> = ({
  demoMode,
  exiting = false,
}) => {
  const { normalizedHud, live, overlayFlags, timeoutState } = useStageX();
  const left = normalizedHud.leftTeam;
  const right = normalizedHud.rightTeam;

  const model = useMemo(
    () =>
      buildRoundHistoryBarModel({
        roundWins: live.map.roundWins,
        leftTeamSide: left.side,
        leftScore: left.roundScore,
        rightScore: right.roundScore,
        halftimeFormat: live.gameSource === 'CSGO_LEGACY' ? 'CSGO_MR15' : 'CS2_MR12',
        mapPhase: live.map.phase,
        roundPhase: live.round.phase,
        ctTimeoutsRemaining: timeoutState.ctTimeoutsRemaining,
        tTimeoutsRemaining: timeoutState.tTimeoutsRemaining,
        maxTimeouts: timeoutState.maxTimeouts,
        previewMode: overlayFlags.testRoundHistoryMode ?? 'AUTO',
        allowDemoFallback:
          demoMode ||
          Boolean(overlayFlags.showRoundHistory) ||
          overlayFlags.testFreezetimePanel === 'ROUND_HISTORY',
      }),
    [
      live.map.roundWins,
      live.gameSource,
      live.map.phase,
      live.round.phase,
      left.side,
      left.roundScore,
      right.roundScore,
      timeoutState.ctTimeoutsRemaining,
      timeoutState.tTimeoutsRemaining,
      timeoutState.maxTimeouts,
      overlayFlags.testRoundHistoryMode,
      overlayFlags.showRoundHistory,
      overlayFlags.testFreezetimePanel,
      demoMode,
    ],
  );

  const cellWidthPx = model.mode === 'OT' ? 34 : model.mode === 'MR15' ? 24 : 26;
  const dividerLabel = model.mode === 'OT' ? 'SIDE SWAP' : 'HALFTIME';

  return (
    <HudComponentAnchor anchor="top-center" zIndex={26}>
      <section
        data-testid="mainhud-round-history-panel"
        data-mode={model.mode}
        data-phase={exiting ? 'exit' : 'enter'}
        style={{
          ...MAINHUD_TEXT_STYLE,
          top: `${MAINHUD_PANEL_GEOMETRY.top}px`,
          minWidth: `${MAINHUD_PANEL_GEOMETRY.roundHistoryMinWidth}px`,
          height: `${MAINHUD_PANEL_GEOMETRY.roundHistoryHeight}px`,
          borderRadius: `${MAINHUD_PANEL_GEOMETRY.radius}px`,
          backgroundColor: MAINHUD_COLORS.surface,
        }}
        className={`mainhud-contain pointer-events-none absolute left-1/2 flex -translate-x-1/2 flex-col items-center justify-between px-[20px] pt-[12px] pb-[14px] ${
          exiting ? 'animate-mainhud-panel-exit' : 'animate-mainhud-panel-in'
        } select-none`}
      >
        <h2
          style={{ ...MAINHUD_TEXT_STYLE, fontSize: '26px', lineHeight: 1 }}
          className="font-extrabold uppercase tracking-[0.02em] text-white"
        >
          ROUND HISTORY
        </h2>

        <div className="flex items-center gap-[12px]">
          {/* Left team logos stacked vertically aligned with upper/lower win icon rows */}
          <div className="flex h-[81px] w-[32px] shrink-0 flex-col items-center justify-between py-[2px]">
            <div className="flex h-[26px] w-[30px] items-center justify-center">
              {left.meta?.logoUrl ? (
                <TeamLogo team={left.meta} size={26} className="bg-transparent object-contain" />
              ) : (
                <span className="text-[10px] font-extrabold uppercase text-white/80">
                  {(left.meta?.shortName || 'A').slice(0, 3)}
                </span>
              )}
            </div>
            <div className="flex h-[26px] w-[30px] items-center justify-center">
              {right.meta?.logoUrl ? (
                <TeamLogo team={right.meta} size={26} className="bg-transparent object-contain" />
              ) : (
                <span className="text-[10px] font-extrabold uppercase text-white/80">
                  {(right.meta?.shortName || 'B').slice(0, 3)}
                </span>
              )}
            </div>
          </div>

          {/* Horizontal half 1 | HALFTIME pill | half 2 */}
          <div className="flex items-center gap-[2px]">
            <div className="flex items-center gap-[2px]">
              {model.firstHalfCells.map((cell) => (
                <RoundColumn key={cell.roundNumber} cell={cell} cellWidthPx={cellWidthPx} />
              ))}
            </div>

            <div
              style={{
                width: '24px',
                height: '82px',
                border: '1.2px solid #FFFFFF',
                borderRadius: '9999px',
                backgroundColor: MAINHUD_COLORS.surface,
              }}
              className="mx-[5px] flex shrink-0 items-center justify-center"
            >
              <span
                style={{
                  ...MAINHUD_TEXT_STYLE,
                  fontSize: '9.5px',
                  lineHeight: 1,
                  writingMode: 'vertical-rl',
                  transform: 'rotate(180deg)',
                }}
                className="font-extrabold uppercase tracking-[0.08em] text-white"
              >
                {dividerLabel}
              </span>
            </div>

            <div className="flex items-center gap-[2px]">
              {model.secondHalfCells.map((cell) => (
                <RoundColumn key={cell.roundNumber} cell={cell} cellWidthPx={cellWidthPx} />
              ))}
            </div>
          </div>
        </div>
      </section>
    </HudComponentAnchor>
  );
};
