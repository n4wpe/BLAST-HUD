import React, { useEffect, useRef, useState } from 'react';
import { useStageX } from '../../../context/StageXContext';
import { HudComponentAnchor } from '../HudComponentAnchor';
import {
  MAINHUD_COLORS,
  MAINHUD_GEOMETRY,
  MAINHUD_TEXT_STYLE,
  formatDefuseCountdown,
  resolveBombPollIntervalMs,
} from './palette';
import { usePresenceLatch } from './usePresenceLatch';

export interface MainBombStatusBannerProps {
  demoMode: boolean;
  demoBombState: 'none' | 'planted' | 'defusing' | 'defused' | 'exploded';
  roundWinActiveSide: 'left' | 'right' | null;
}

const DEFAULT_BOMB_TOTAL_SEC = 40;
const DEFUSE_WITH_KIT_SEC = 5;
const DEFUSE_NO_KIT_SEC = 10;

export const MainBombStatusBanner: React.FC<MainBombStatusBannerProps> = React.memo(({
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
  const [plantStartMs, setPlantStartMs] = useState<number | null>(null);
  const [previewPlantedAtMs, setPreviewPlantedAtMs] = useState<number | null>(null);
  const [previewDefuseStartMs, setPreviewDefuseStartMs] = useState<number | null>(null);

  useEffect(() => {
    if (isPlanting) {
      setPlantStartMs((prev) => prev ?? Date.now());
    } else {
      setPlantStartMs(null);
    }
  }, [isPlanting]);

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

  const pollIntervalMs = resolveBombPollIntervalMs(isDefusing || isPlanting);

  useEffect(() => {
    if (!isPlanted && !isDefusing && !isPlanting) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), pollIntervalMs);
    return () => window.clearInterval(id);
  }, [isPlanted, isDefusing, isPlanting, pollIntervalMs]);

  const PLANT_DURATION_MS = 3200;
  const plantElapsedMs = plantStartMs !== null ? Math.max(0, nowMs - plantStartMs) : 0;
  const plantProgressPct = isPlantingPreview
    ? Math.min(100, Math.round(((plantElapsedMs % PLANT_DURATION_MS) / PLANT_DURATION_MS) * 100))
    : Math.min(100, Math.round((plantElapsedMs / PLANT_DURATION_MS) * 100));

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

  const showPlanting = roundWinActiveSide !== tSlot && isPlanting;
  const showPlantedStrip = roundWinActiveSide !== tSlot && !isPlanting && isPlanted;
  const showDefusing = roundWinActiveSide !== ctSlot && isDefusing;

  const plantingLatch = usePresenceLatch<{
    planterName: string;
    leftOffset: number;
    pct: number;
  }>(
    showPlanting ? { planterName, leftOffset: tLeftOffset, pct: plantProgressPct } : null,
    220,
  );
  const plantedStripLatch = usePresenceLatch<{
    tSlot: 'left' | 'right';
    leftOffset: number;
    pct: number;
  }>(
    showPlantedStrip ? { tSlot, leftOffset: tLeftOffset, pct: bombRemainingPct } : null,
    220,
  );
  const defusingLatch = usePresenceLatch<{
    defuserName: string;
    countdown: string;
    leftOffset: number;
  }>(
    showDefusing
      ? {
          defuserName,
          countdown: formatDefuseCountdown(defuseRemainingSec),
          leftOffset: ctLeftOffset,
        }
      : null,
    220,
  );

  const skipPlantedWipeRef = useRef(false);
  useEffect(() => {
    if (isPlanting) {
      skipPlantedWipeRef.current = true;
    } else if (!plantedStripLatch.mounted) {
      skipPlantedWipeRef.current = false;
    }
  }, [isPlanting, plantedStripLatch.mounted]);

  if (!plantingLatch.mounted && !plantedStripLatch.mounted && !defusingLatch.mounted) {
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
        className="mainhud-contain pointer-events-none absolute left-1/2 z-[28] -translate-x-1/2 select-none"
      >
        {/* T side: PLANTING panel OR planted bomb countdown strip (bombplantdefuse.svg) */}
        {plantingLatch.mounted && plantingLatch.value && (
          <div
            data-testid="mainhud-bomb-planting"
            data-phase={plantingLatch.isExiting ? 'exit' : 'enter'}
            style={{
              left: `${plantingLatch.value.leftOffset}px`,
              width: `${MAINHUD_GEOMETRY.bombPanelWidth}px`,
              height: `${MAINHUD_GEOMETRY.bombPanelHeight}px`,
              borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
            }}
            className="absolute top-0 z-10 overflow-hidden"
          >
            <div
              style={{
                backgroundColor: MAINHUD_COLORS.surface,
              }}
              className={`${
                plantingLatch.isExiting ? 'animate-mainhud-strip-exit' : 'animate-mainhud-strip-wipe'
              } h-full w-full overflow-hidden`}
            >
              <div
                className={`${
                  plantingLatch.isExiting
                    ? 'animate-mainhud-strip-exit-inner'
                    : 'animate-mainhud-strip-wipe-inner'
                } flex h-full w-full flex-col`}
              >
                {/* Top 30px progress bar track with percentage */}
                <div
                  style={{
                    height: `${MAINHUD_GEOMETRY.bombTimerHeight}px`,
                    backgroundColor: 'rgba(0, 0, 0, 0.25)',
                    borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
                  }}
                  className="relative flex w-full shrink-0 items-center justify-center overflow-hidden"
                >
                  <div
                    style={{
                      backgroundColor: MAINHUD_COLORS.t,
                      borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
                      transform: `scaleX(${plantingLatch.value.pct / 100})`,
                      transformOrigin: 'left center',
                      transition: `transform ${pollIntervalMs}ms linear`,
                    }}
                    className="absolute inset-0"
                  />
                  <span
                    data-testid="mainhud-plant-pct"
                    style={{ ...MAINHUD_TEXT_STYLE, fontSize: '16px', lineHeight: 1 }}
                    className="relative z-10 font-extrabold text-white"
                  >
                    {plantingLatch.value.pct}%
                  </span>
                </div>
                <div className="flex flex-1 flex-col items-center justify-center gap-[8px] px-4 pb-2">
                  <span
                    style={{ ...MAINHUD_TEXT_STYLE, fontSize: '28px', lineHeight: 1 }}
                    className="max-w-full truncate font-extrabold uppercase tracking-[0.02em] text-white"
                  >
                    {plantingLatch.value.planterName}
                  </span>
                  <span
                    style={{ ...MAINHUD_TEXT_STYLE, fontSize: '15px', lineHeight: 1 }}
                    className="font-extrabold uppercase tracking-[0.03em] text-white"
                  >
                    PLANTING THE BOMB
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {plantedStripLatch.mounted && plantedStripLatch.value && (
          <div
            data-testid="mainhud-bomb-timer-strip"
            data-phase={plantedStripLatch.isExiting ? 'exit' : 'enter'}
            style={{
              left: `${plantedStripLatch.value.leftOffset + (plantedStripLatch.value.tSlot === 'left' ? 3 : 0)}px`,
              top: '2px',
              width: `${MAINHUD_GEOMETRY.bombTimerWidth}px`,
              height: `${MAINHUD_GEOMETRY.bombTimerHeight}px`,
              borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
            }}
            className="absolute z-20 overflow-hidden"
          >
            <div
              style={{
                backgroundColor: MAINHUD_COLORS.surface,
              }}
              className={`${
                plantedStripLatch.isExiting
                  ? 'animate-mainhud-strip-exit'
                  : skipPlantedWipeRef.current
                    ? ''
                    : 'animate-mainhud-strip-wipe'
              } relative h-full w-full overflow-hidden`}
            >
              <div
                data-testid="mainhud-bomb-timer-fill"
                style={{
                  backgroundColor: MAINHUD_COLORS.t,
                  borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
                  transform: `scaleX(${plantedStripLatch.value.pct / 100})`,
                  transformOrigin:
                    plantedStripLatch.value.tSlot === 'left' ? 'right center' : 'left center',
                  transition: `transform ${pollIntervalMs}ms linear`,
                }}
                className="absolute inset-0"
              />
            </div>
          </div>
        )}

        {/* CT side: DEFUSING panel (bombplantdefuse.svg) */}
        {defusingLatch.mounted && defusingLatch.value && (
          <div
            data-testid="mainhud-bomb-defusing"
            data-phase={defusingLatch.isExiting ? 'exit' : 'enter'}
            style={{
              left: `${defusingLatch.value.leftOffset}px`,
              width: `${MAINHUD_GEOMETRY.bombPanelWidth}px`,
              height: `${MAINHUD_GEOMETRY.bombPanelHeight}px`,
              borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
            }}
            className="absolute top-0 z-10 overflow-hidden"
          >
            <div
              className={`${
                defusingLatch.isExiting ? 'animate-mainhud-strip-exit' : ''
              } relative h-full w-full overflow-hidden`}
            >
              <div
                className={`${
                  defusingLatch.isExiting ? 'animate-mainhud-strip-exit-inner' : ''
                } relative h-full w-full`}
              >
                <div
                  style={{
                    backgroundColor: MAINHUD_COLORS.ct,
                  }}
                  className="animate-mainhud-roundwin-curtain absolute inset-0"
                />
                <div
                  style={{
                    backgroundColor: MAINHUD_COLORS.surface,
                    animationDelay: '65ms',
                  }}
                  className="animate-mainhud-strip-wipe absolute inset-0 overflow-hidden"
                >
                  <div
                    style={{ animationDelay: '65ms' }}
                    className="animate-mainhud-strip-wipe-inner flex h-full w-full flex-col items-center justify-center gap-[8px] px-4"
                  >
                    <span
                      data-testid="mainhud-defuse-timer"
                      style={{ ...MAINHUD_TEXT_STYLE, fontSize: '36px', lineHeight: 1 }}
                      className="font-extrabold tracking-[0.01em] text-white"
                    >
                      {defusingLatch.value.countdown}
                    </span>
                    <span
                      style={{ ...MAINHUD_TEXT_STYLE, fontSize: '28px', lineHeight: 1 }}
                      className="max-w-full truncate font-extrabold uppercase tracking-[0.02em] text-white"
                    >
                      {defusingLatch.value.defuserName}
                    </span>
                    <span
                      style={{ ...MAINHUD_TEXT_STYLE, fontSize: '15px', lineHeight: 1 }}
                      className="font-extrabold uppercase tracking-[0.03em] text-white"
                    >
                      DEFUSING THE BOMB
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </HudComponentAnchor>
  );
});
MainBombStatusBanner.displayName = 'MainBombStatusBanner';
