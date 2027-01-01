import React, { useEffect, useState } from 'react';
import { useStageX } from '../../../context/StageXContext';
import { HudComponentAnchor } from '../HudComponentAnchor';
import {
  MAINHUD_COLORS,
  MAINHUD_GEOMETRY,
  MAINHUD_TEXT_STYLE,
  formatDefuseCountdown,
} from './palette';

export interface MainBombStatusBannerProps {
  demoMode: boolean;
  demoBombState: 'none' | 'planted' | 'defusing' | 'defused' | 'exploded';
  roundWinActiveSide: 'left' | 'right' | null;
}

const DEFAULT_BOMB_TOTAL_SEC = 40;
const DEFUSE_WITH_KIT_SEC = 5;
const DEFUSE_NO_KIT_SEC = 10;

export const MainBombStatusBanner: React.FC<MainBombStatusBannerProps> = ({
  demoMode,
  demoBombState,
  roundWinActiveSide,
}) => {
  const { normalizedHud, overlayFlags } = useStageX();
  const c4 = normalizedHud.c4;

  const isPlantingPreview = Boolean(overlayFlags.testPlantingPreview);
  const isDefusingPreview = Boolean(overlayFlags.testDefusingPreview);
  const previewHasKit = Boolean(overlayFlags.testDefusingHasKitPreview ?? true);
  const isDemoPlanted = demoMode && demoBombState === 'planted';

  const isPlanting = isPlantingPreview || (!demoMode && c4.state === 'planting');
  const isDefusing = isDefusingPreview || (!demoMode && c4.state === 'defusing');
  const isPlanted =
    isDemoPlanted ||
    isDefusingPreview ||
    (!demoMode && (c4.state === 'planted' || c4.state === 'defusing'));

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [previewPlantedAtMs, setPreviewPlantedAtMs] = useState<number | null>(null);
  const [previewDefuseStartMs, setPreviewDefuseStartMs] = useState<number | null>(null);

  useEffect(() => {
    if (isPlanted) {
      setPreviewPlantedAtMs((prev) => prev ?? Date.now());
    } else {
      setPreviewPlantedAtMs(null);
    }
  }, [isPlanted]);

  useEffect(() => {
    if (isDefusingPreview) {
      setPreviewDefuseStartMs(Date.now());
    } else {
      setPreviewDefuseStartMs(null);
    }
  }, [isDefusingPreview, previewHasKit]);

  useEffect(() => {
    if (!isPlanted && !isDefusing) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 50);
    return () => window.clearInterval(id);
  }, [isPlanted, isDefusing]);

  if (!isPlanting && !isPlanted && !isDefusing) {
    return null;
  }

  const tSlot: 'left' | 'right' = normalizedHud.leftTeam.side === 'T' ? 'left' : 'right';
  const ctSlot: 'left' | 'right' = normalizedHud.leftTeam.side === 'CT' ? 'left' : 'right';

  const tLeftOffset = tSlot === 'left' ? 0 : MAINHUD_GEOMETRY.scoreboardWidth - MAINHUD_GEOMETRY.bombPanelWidth;
  const ctLeftOffset = ctSlot === 'left' ? 0 : MAINHUD_GEOMETRY.scoreboardWidth - MAINHUD_GEOMETRY.bombPanelWidth;

  const bombTotalSec =
    typeof c4.bombTotalSeconds === 'number' && c4.bombTotalSeconds > 0
      ? c4.bombTotalSeconds
      : DEFAULT_BOMB_TOTAL_SEC;

  let bombRemainingSec = bombTotalSec;
  if (!demoMode && typeof c4.bombRemainingSec === 'number') {
    const elapsedSinceSync =
      c4.bombSyncedAtMs && !c4.bombPaused ? Math.max(0, (nowMs - c4.bombSyncedAtMs) / 1000) : 0;
    bombRemainingSec = Math.max(0, c4.bombRemainingSec - elapsedSinceSync);
  } else if (!demoMode && c4.bombPlantedAtMs) {
    bombRemainingSec = Math.max(0, bombTotalSec - (nowMs - c4.bombPlantedAtMs) / 1000);
  } else if (previewPlantedAtMs !== null) {
    const elapsed = (nowMs - previewPlantedAtMs) / 1000;
    bombRemainingSec = Math.max(0, bombTotalSec - (elapsed % bombTotalSec));
  }
  const bombRemainingPct = Math.max(0, Math.min(100, (bombRemainingSec / bombTotalSec) * 100));

  const defuseTotalSec = previewHasKit ? DEFUSE_WITH_KIT_SEC : DEFUSE_NO_KIT_SEC;
  let defuseRemainingSec = defuseTotalSec;
  if (isDefusingPreview && previewDefuseStartMs !== null) {
    const elapsed = (nowMs - previewDefuseStartMs) / 1000;
    defuseRemainingSec = Math.max(0, defuseTotalSec - (elapsed % defuseTotalSec));
  } else if (typeof c4.defuseRemainingSec === 'number') {
    const elapsedSinceSync =
      c4.defuseSyncedAtMs && !c4.bombPaused
        ? Math.max(0, (nowMs - c4.defuseSyncedAtMs) / 1000)
        : 0;
    defuseRemainingSec = Math.max(0, c4.defuseRemainingSec - elapsedSinceSync);
  }

  const defaultTPlayer =
    (tSlot === 'left' ? normalizedHud.leftTeam.players : normalizedHud.rightTeam.players)[0]
      ?.name || 'D1LEDEZ';
  const defaultCtPlayer =
    (ctSlot === 'left' ? normalizedHud.leftTeam.players : normalizedHud.rightTeam.players)[0]
      ?.name || 'B1T';

  const planterName = (
    isPlantingPreview
      ? defaultTPlayer
      : c4.playerAlias || defaultTPlayer
  ).toUpperCase();
  const defuserName = (
    isDefusingPreview
      ? defaultCtPlayer
      : c4.playerAlias || defaultCtPlayer
  ).toUpperCase();

  const showTCard = roundWinActiveSide !== tSlot && (isPlanting || isPlanted);
  const showCtCard = roundWinActiveSide !== ctSlot && isDefusing;

  if (!showTCard && !showCtCard) {
    return null;
  }

  return (
    <HudComponentAnchor anchor="top-center" zIndex={28}>
      <div
        data-testid="mainhud-bomb-overlay"
        style={{
          ...MAINHUD_TEXT_STYLE,
          top: `${MAINHUD_GEOMETRY.bombPanelTop}px`,
          width: `${MAINHUD_GEOMETRY.scoreboardWidth}px`,
          height: `${MAINHUD_GEOMETRY.bombPanelHeight}px`,
        }}
        className="pointer-events-none absolute left-1/2 z-[28] -translate-x-1/2 select-none"
      >
        {/* T side: PLANTING panel OR planted bomb countdown strip (bombplantdefuse.svg) */}
        {showTCard && isPlanting && (
          <div
            data-testid="mainhud-bomb-planting"
            style={{
              left: `${tLeftOffset}px`,
              width: `${MAINHUD_GEOMETRY.bombPanelWidth}px`,
              height: `${MAINHUD_GEOMETRY.bombPanelHeight}px`,
              backgroundColor: MAINHUD_COLORS.surface,
              borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
            }}
            className="animate-mainhud-strip-wipe absolute top-0 flex flex-col overflow-hidden"
          >
            {/* Top 30px progress bar track */}
            <div
              style={{
                height: `${MAINHUD_GEOMETRY.bombTimerHeight}px`,
                backgroundColor: 'rgba(0, 0, 0, 0.25)',
                borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
              }}
              className="relative w-full shrink-0 overflow-hidden"
            >
              <div
                style={{
                  backgroundColor: MAINHUD_COLORS.t,
                  borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
                }}
                className="animate-mainhud-plant-fill absolute inset-0"
              />
            </div>
            <div className="flex flex-1 flex-col items-center justify-center gap-[8px] px-4 pb-2">
              <span
                style={{ ...MAINHUD_TEXT_STYLE, fontSize: '28px', lineHeight: 1 }}
                className="max-w-full truncate font-extrabold uppercase tracking-[0.02em] text-white"
              >
                {planterName}
              </span>
              <span
                style={{ ...MAINHUD_TEXT_STYLE, fontSize: '15px', lineHeight: 1 }}
                className="font-extrabold uppercase tracking-[0.03em] text-white"
              >
                PLANTING THE BOMB
              </span>
            </div>
          </div>
        )}

        {showTCard && !isPlanting && isPlanted && (
          <div
            data-testid="mainhud-bomb-timer-strip"
            style={{
              left: `${tLeftOffset + (tSlot === 'left' ? 3 : 0)}px`,
              top: '2px',
              width: `${MAINHUD_GEOMETRY.bombTimerWidth}px`,
              height: `${MAINHUD_GEOMETRY.bombTimerHeight}px`,
              backgroundColor: MAINHUD_COLORS.surface,
              borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
            }}
            className="animate-mainhud-strip-wipe absolute overflow-hidden"
          >
            <div
              data-testid="mainhud-bomb-timer-fill"
              style={{
                width: `${bombRemainingPct}%`,
                backgroundColor: MAINHUD_COLORS.t,
                borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
                ...(tSlot === 'left' ? { right: 0 } : { left: 0 }),
              }}
              className="absolute top-0 bottom-0 transition-[width] duration-75 linear"
            />
          </div>
        )}

        {/* CT side: DEFUSING panel (bombplantdefuse.svg) */}
        {showCtCard && (
          <div
            data-testid="mainhud-bomb-defusing"
            style={{
              left: `${ctLeftOffset}px`,
              width: `${MAINHUD_GEOMETRY.bombPanelWidth}px`,
              height: `${MAINHUD_GEOMETRY.bombPanelHeight}px`,
              backgroundColor: MAINHUD_COLORS.surface,
              borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
            }}
            className="animate-mainhud-strip-wipe absolute top-0 flex flex-col items-center justify-center gap-[8px] px-4"
          >
            <span
              data-testid="mainhud-defuse-timer"
              style={{ ...MAINHUD_TEXT_STYLE, fontSize: '36px', lineHeight: 1 }}
              className="font-extrabold tracking-[0.01em] text-white"
            >
              {formatDefuseCountdown(defuseRemainingSec)}
            </span>
            <span
              style={{ ...MAINHUD_TEXT_STYLE, fontSize: '28px', lineHeight: 1 }}
              className="max-w-full truncate font-extrabold uppercase tracking-[0.02em] text-white"
            >
              {defuserName}
            </span>
            <span
              style={{ ...MAINHUD_TEXT_STYLE, fontSize: '15px', lineHeight: 1 }}
              className="font-extrabold uppercase tracking-[0.03em] text-white"
            >
              DEFUSING THE BOMB
            </span>
          </div>
        )}
      </div>
    </HudComponentAnchor>
  );
};
