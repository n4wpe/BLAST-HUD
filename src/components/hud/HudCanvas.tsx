import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStageX } from '../../context/StageXContext';
import type { HudPreviewBackdrop } from '../../types/stagex';
import {
  INACTIVE_CLUTCH_1V1_LATCH,
} from '../../utils/clutchLayoutLogic';
import { buildDemoHudRoster } from '../../utils/demoHudPlayers';
import { buildHudFontCssVars, resolveHudFonts } from '../../utils/hudFonts';
import { buildHudThemeCssVars, resolveHudTheme } from '../../utils/hudTheme';
import {
  clampHostTimescale,
  computeHudViewportScale,
  type HudViewportScaleMetrics,
} from '../../utils/stagexLogic';
import { HudAudioStingerLayer } from './HudAudioStingerLayer';
import {
  HudDemoPreviewProvider,
  HudEmbeddedProvider,
  HudLayoutScaleProvider,
  type HudDemoBombPreview,
  type HudDemoPhasePreview,
} from './HudModeContext';
import { HudOperatorTestDock } from './HudOperatorTestDock';
import { MainBombStatusBanner } from './mainhud/MainBombStatusBanner';
import { MainFocusCard } from './mainhud/MainFocusCard';
import { MainFreezetimePanelHost } from './mainhud/MainFreezetimePanels';
import { MainKillfeed } from './mainhud/MainKillfeed';
import { MainPlayerRail } from './mainhud/MainPlayerRail';
import { MainReplayAliveStrip, MainReplayBadge } from './mainhud/MainReplayHud';
import { MainRoundWinBanner } from './mainhud/MainRoundWinBanner';
import { MainScoreboard } from './mainhud/MainScoreboard';
import { MainSponsorCard } from './mainhud/MainSponsorCard';
import { MainTopLeftPanel } from './mainhud/MainTopLeftPanel';
import {
  MAINHUD_FONT_FAMILY,
  MAINHUD_GEOMETRY,
  MAINHUD_REPLAY_GEOMETRY,
} from './mainhud/palette';

interface HudCanvasProps {
  isObsMode?: boolean;
  backdrop?: HudPreviewBackdrop;
  embedded?: boolean;
}

export function HudCanvas({
  isObsMode = false,
  backdrop = 'MAP_STAGE',
  embedded = false,
}: HudCanvasProps) {
  const {
    hudMode,
    branding,
    live,
    normalizedHud,
    players,
    matchConfig,
    setFocusedPlayer,
  } = useStageX();

  const hudTheme = useMemo(() => resolveHudTheme(branding), [branding]);
  const hudFonts = useMemo(() => resolveHudFonts(branding), [branding]);
  const hostTimescale = clampHostTimescale(live.round.hostTimescale, 1);

  const hudCanvasCssVars = useMemo(
    () => ({
      ...buildHudThemeCssVars(hudTheme),
      ...buildHudFontCssVars(hudFonts),
      '--stagex-timescale': String(hostTimescale),
    }),
    [hudTheme, hudFonts, hostTimescale],
  );

  const isOverlayMode = useMemo(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('overlay') === 'true',
    [],
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const obsViewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportMetrics, setViewportMetrics] = useState<HudViewportScaleMetrics>(() => {
    if (typeof window === 'undefined') return computeHudViewportScale(1920, 1080, 0);
    return computeHudViewportScale(
      window.innerWidth,
      window.innerHeight,
      isObsMode || embedded ? 0 : 32,
    );
  });
  const scale = viewportMetrics.scale;

  const [demoCardsEnabled, setDemoCardsEnabled] = useState<boolean>(() => !isObsMode);
  const [demoPhasePreview, setDemoPhasePreview] = useState<HudDemoPhasePreview>('live');
  const [demoBombPreview, setDemoBombPreview] = useState<HudDemoBombPreview>(() =>
    isObsMode ? 'none' : 'none',
  );
  const [demoExplosionNonce, setDemoExplosionNonce] = useState<number>(0);
  const [demoFocusedSteamId, setDemoFocusedSteamId] = useState<string | null>(null);
  const [demoFlashValue, setDemoFlashValue] = useState<number>(0);
  const [demo1v1Enabled, setDemo1v1Enabled] = useState<boolean>(false);
  const [demo1v1CamsEnabled, setDemo1v1CamsEnabled] = useState<boolean>(false);
  const [demoUrgentTimerEnabled, setDemoUrgentTimerEnabled] = useState<boolean>(false);
  const [roundWinActiveSide, setRoundWinActiveSide] = useState<'left' | 'right' | null>(null);

  const isDemoModeActive =
    !isObsMode && demoCardsEnabled && normalizedHud.players1To10.length === 0;
  const isLeftTeamA = normalizedHud.leftTeam === normalizedHud.teamA;

  const demoRoster = useMemo(() => {
    if (!isDemoModeActive) return null;
    return buildDemoHudRoster({
      teamASide: normalizedHud.leftTeam.side,
      teamBSide: normalizedHud.rightTeam.side,
      teamAId: (isLeftTeamA ? matchConfig.teamAId : matchConfig.teamBId) || undefined,
      teamBId: (isLeftTeamA ? matchConfig.teamBId : matchConfig.teamAId) || undefined,
      configuredPlayers: players,
      focusedDemoSteamId: demoFocusedSteamId,
      demoFlashValue,
      demo1v1Enabled: demo1v1Enabled && demoPhasePreview !== 'freezetime',
      mapName: normalizedHud.normalizedMapName || matchConfig.currentMapName,
    });
  }, [
    isDemoModeActive,
    isLeftTeamA,
    normalizedHud.leftTeam.side,
    normalizedHud.rightTeam.side,
    normalizedHud.normalizedMapName,
    matchConfig.teamAId,
    matchConfig.teamBId,
    matchConfig.currentMapName,
    players,
    demoFocusedSteamId,
    demoFlashValue,
    demo1v1Enabled,
    demoPhasePreview,
  ]);

  const leftPlayers = demoRoster ? demoRoster.teamAPlayers : normalizedHud.leftTeam.players;
  const rightPlayers = demoRoster ? demoRoster.teamBPlayers : normalizedHud.rightTeam.players;
  const focusedPlayer = demoRoster ? demoRoster.focusedPlayer : normalizedHud.focusedPlayer;
  const isFreezetime = isDemoModeActive
    ? demoPhasePreview === 'freezetime'
    : live.round.phase === 'freezetime' &&
      live.map.phase !== 'warmup' &&
      live.map.phase !== 'gameover';

  const triggerDemoBombExplosion = useCallback(() => {
    setDemoPhasePreview('live');
    setDemoBombPreview('exploded');
    setDemoExplosionNonce((n) => n + 1);
  }, []);

  const demoPreviewContextValue = useMemo(
    () => ({
      demoCardsEnabled: !isObsMode && demoCardsEnabled,
      setDemoCardsEnabled,
      demoPhasePreview,
      setDemoPhasePreview,
      demoBombPreview: isObsMode ? ('none' as const) : demoBombPreview,
      setDemoBombPreview,
      demoExplosionNonce,
      triggerDemoBombExplosion,
      demoFocusedSteamId,
      setDemoFocusedSteamId,
      demoFlashValue,
      setDemoFlashValue,
      demo1v1Enabled,
      setDemo1v1Enabled,
      demo1v1CamsEnabled,
      setDemo1v1CamsEnabled,
      demoUrgentTimerEnabled,
      setDemoUrgentTimerEnabled,
      clutch1v1Latch: INACTIVE_CLUTCH_1V1_LATCH,
      isObsMode,
      isOverlayMode,
    }),
    [
      isObsMode,
      isOverlayMode,
      demoCardsEnabled,
      demoPhasePreview,
      demoBombPreview,
      demoExplosionNonce,
      triggerDemoBombExplosion,
      demoFocusedSteamId,
      demoFlashValue,
      demo1v1Enabled,
      demo1v1CamsEnabled,
      demoUrgentTimerEnabled,
    ],
  );

  useEffect(() => {
    const updateScale = () => {
      if (isObsMode) {
        const el = obsViewportRef.current;
        const vw = el && el.clientWidth > 0 ? el.clientWidth : window.innerWidth;
        const vh = el && el.clientHeight > 0 ? el.clientHeight : window.innerHeight;
        setViewportMetrics(computeHudViewportScale(vw, vh, 0));
        return;
      }
      const el = containerRef.current;
      if (!el) return;
      const pad = embedded ? 0 : 32;
      setViewportMetrics(computeHudViewportScale(el.clientWidth, el.clientHeight, pad));
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    if (isObsMode && obsViewportRef.current) ro.observe(obsViewportRef.current);
    else if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener('resize', updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [isObsMode, embedded]);

  const handleSelectPlayer = useCallback(
    (steamId64: string) => {
      if (isDemoModeActive) {
        setDemoFocusedSteamId(steamId64);
      } else {
        setFocusedPlayer(steamId64);
      }
    },
    [isDemoModeActive, setFocusedPlayer],
  );

  const isHighlightMode = hudMode === 'HIGHLIGHT';
  const isReplayMode = hudMode === 'REPLAY';

  const renderMainHud = () => (
    <div
      data-testid="scene-mainhud"
      data-game-source={live.gameSource}
      data-highlight-mode={String(isHighlightMode)}
      data-replay-mode={String(isReplayMode)}
      style={{
        opacity: hudTheme.masterHudOpacity / 100,
        fontFamily: MAINHUD_FONT_FAMILY,
      }}
      className="relative h-full w-full bg-transparent"
    >
      {isReplayMode ? (
        <MainReplayBadge />
      ) : (
        <MainTopLeftPanel highlightMode={isHighlightMode} />
      )}
      <MainScoreboard
        demoMode={isDemoModeActive}
        demoPhase={demoPhasePreview}
        demoBombState={demoBombPreview}
        demoUrgentTimer={demoUrgentTimerEnabled}
        hideMapWinPips={isHighlightMode}
        roundWinActiveSide={roundWinActiveSide}
      />
      <MainRoundWinBanner
        demoMode={isDemoModeActive}
        demoPhase={demoPhasePreview}
        onActiveSideChange={setRoundWinActiveSide}
      />
      <MainBombStatusBanner
        demoMode={isDemoModeActive}
        demoBombState={demoBombPreview}
        roundWinActiveSide={roundWinActiveSide}
      />
      <MainFreezetimePanelHost
        demoMode={isDemoModeActive}
        demoBombState={demoBombPreview}
        roundWinActiveSide={roundWinActiveSide}
        isReplayMode={isReplayMode}
        leftPlayers={leftPlayers}
        rightPlayers={rightPlayers}
      />
      <MainSponsorCard />
      <MainKillfeed />
      {isReplayMode ? (
        <>
          <MainReplayAliveStrip
            players={leftPlayers}
            side={normalizedHud.leftTeam.side}
            align="left"
            focusedSteamId={focusedPlayer?.steamId64 ?? null}
            onSelectPlayer={handleSelectPlayer}
          />
          <MainReplayAliveStrip
            players={rightPlayers}
            side={normalizedHud.rightTeam.side}
            align="right"
            focusedSteamId={focusedPlayer?.steamId64 ?? null}
            onSelectPlayer={handleSelectPlayer}
          />
        </>
      ) : (
        <>
          <MainPlayerRail
            players={leftPlayers}
            side={normalizedHud.leftTeam.side}
            align="left"
            isFreezetime={isFreezetime}
            highlightMode={isHighlightMode}
            onSelectPlayer={handleSelectPlayer}
          />
          <MainPlayerRail
            players={rightPlayers}
            side={normalizedHud.rightTeam.side}
            align="right"
            isFreezetime={isFreezetime}
            highlightMode={isHighlightMode}
            onSelectPlayer={handleSelectPlayer}
          />
        </>
      )}
      <MainFocusCard
        player={focusedPlayer}
        allPlayers={[...leftPlayers, ...rightPlayers]}
        isFreezetime={isFreezetime}
        embedded={embedded}
        bottomOffsetPx={
          isReplayMode ? MAINHUD_REPLAY_GEOMETRY.focusBottom : MAINHUD_GEOMETRY.focusBottom
        }
      />
    </div>
  );

  const isAdaptiveHudStage = !embedded;
  const stageScale = isAdaptiveHudStage ? scale : 1;

  const renderStage = (keyPrefix: 'obs' | 'preview') => (
    <HudLayoutScaleProvider
      componentScale={stageScale}
      isAdaptiveLayout={isAdaptiveHudStage && !viewportMetrics.isExact1080p}
    >
      <div className="relative z-10 h-full w-full overflow-hidden">
        <HudEmbeddedProvider embedded={embedded} railTransitionKind="SETTLED" isTransitioning={false}>
          <div data-testid="hud-incoming-scene-layer" className="absolute inset-0 z-[2] h-full w-full">
            {renderMainHud()}
          </div>
        </HudEmbeddedProvider>
      </div>
      <HudAudioStingerLayer
        previewVisualOnly={embedded}
        isObsMode={keyPrefix === 'obs'}
        audioOnly={isOverlayMode}
      />
    </HudLayoutScaleProvider>
  );

  if (isObsMode) {
    return (
      <HudDemoPreviewProvider value={demoPreviewContextValue}>
        <HudEmbeddedProvider embedded={embedded} railTransitionKind="SETTLED" isTransitioning={false}>
          <div
            ref={obsViewportRef}
            data-testid="obs-hud-viewport"
            className="flex h-screen w-screen items-center justify-center overflow-hidden bg-transparent"
          >
            <div
              style={{
                width: viewportMetrics.adaptiveStageWidthPx,
                height: viewportMetrics.adaptiveStageHeightPx,
              }}
              className="relative shrink-0 overflow-hidden bg-transparent"
            >
              <main
                data-testid="obs-hud-canvas"
                data-stagex-hud-canvas="true"
                data-hud-mode={hudMode}
                style={{
                  ...hudCanvasCssVars,
                  width: viewportMetrics.adaptiveStageWidthPx,
                  height: viewportMetrics.adaptiveStageHeightPx,
                }}
                className="obs-canvas bg-transparent"
              >
                {renderStage('obs')}
              </main>
            </div>
          </div>
        </HudEmbeddedProvider>
      </HudDemoPreviewProvider>
    );
  }

  const backdropClass =
    backdrop === 'TRANSPARENT_GRID'
      ? 'obs-cutout-preview bg-transparent'
      : backdrop === 'STUDIO_DARK'
        ? 'bg-[#07090E]'
        : 'bg-transparent';

  const frameWidth = isAdaptiveHudStage
    ? viewportMetrics.adaptiveStageWidthPx
    : viewportMetrics.scaledWidthPx;
  const frameHeight = isAdaptiveHudStage
    ? viewportMetrics.adaptiveStageHeightPx
    : viewportMetrics.scaledHeightPx;

  return (
    <HudDemoPreviewProvider value={demoPreviewContextValue}>
      <HudEmbeddedProvider embedded={embedded} railTransitionKind="SETTLED" isTransitioning={false}>
        <div
          ref={containerRef}
          className={
            embedded
              ? 'relative aspect-video w-full overflow-hidden border border-white/10 bg-transparent'
              : 'flex h-screen w-full items-center justify-center overflow-hidden bg-transparent p-4'
          }
        >
          <div
            style={{ width: frameWidth, height: frameHeight }}
            className={`relative shrink-0 overflow-hidden border border-white/10 ${backdropClass}`}
          >
            <div
              data-testid="hud-preview-canvas"
              data-stagex-hud-canvas="true"
              data-hud-mode={hudMode}
              style={
                isAdaptiveHudStage
                  ? {
                      ...hudCanvasCssVars,
                      width: viewportMetrics.adaptiveStageWidthPx,
                      height: viewportMetrics.adaptiveStageHeightPx,
                    }
                  : {
                      ...hudCanvasCssVars,
                      width: 1920,
                      height: 1080,
                      transform: `scale(${scale})`,
                      transformOrigin: 'top left',
                      position: 'absolute',
                      top: 0,
                      left: 0,
                    }
              }
              className="obs-canvas bg-transparent"
            >
              {renderStage('preview')}
            </div>
          </div>
          {!embedded && <HudOperatorTestDock />}
        </div>
      </HudEmbeddedProvider>
    </HudDemoPreviewProvider>
  );
}
