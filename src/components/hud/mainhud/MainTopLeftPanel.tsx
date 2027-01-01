import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStageX } from '../../../context/StageXContext';
import {
  normalizeVetoMapKey,
  resolveHudSeriesMapSteps,
} from '../../../utils/mapVetoLogic';
import { getLogoColorFilter } from '../../../utils/logoColorMode';
import { TeamLogo } from '../../shared/TeamLogo';
import { BroadcastMinimap } from '../BroadcastMinimap';
import { HudComponentAnchor } from '../HudComponentAnchor';
import {
  MAINHUD_COLORS,
  MAINHUD_GEOMETRY,
  MAINHUD_TEXT_STYLE,
  MAINHUD_TOP_LEFT_CYCLE_MS,
  type MainHudTopLeftView,
  formatMainHudMapLabel,
  resolveLiveVetoStepId,
  resolveTopLeftHeaderView,
  toggleTopLeftHeaderView,
} from './palette';

export interface MainTopLeftPanelProps {
  highlightMode?: boolean;
}

export const MainTopLeftPanel: React.FC<MainTopLeftPanelProps> = React.memo(({
  highlightMode = false,
}) => {
  const { branding, matchConfig, normalizedHud, teams, overlayFlags } = useStageX();

  const vetoMaps = useMemo(
    () => resolveHudSeriesMapSteps(matchConfig.vetoSteps, matchConfig.seriesFormat),
    [matchConfig.vetoSteps, matchConfig.seriesFormat],
  );
  const hasVetoMaps = vetoMaps.length > 0;

  const [cycleView, setCycleView] = useState<MainHudTopLeftView>('veto');
  const [hasCycled, setHasCycled] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const headerNonce = overlayFlags.topLeftHeaderNonce ?? 0;
  const lastHeaderNonceRef = useRef<number>(headerNonce);

  useEffect(() => {
    if (headerNonce === lastHeaderNonceRef.current) return;
    lastHeaderNonceRef.current = headerNonce;
    if (hasVetoMaps) {
      setHeaderHidden(false);
      setHasCycled(true);
      setCycleView((prev) => toggleTopLeftHeaderView(prev));
    } else {
      setHeaderHidden((prev) => !prev);
    }
  }, [headerNonce, hasVetoMaps]);

  useEffect(() => {
    if (highlightMode || !hasVetoMaps) {
      setCycleView('veto');
      setHasCycled(false);
      return;
    }
    const timer = window.setInterval(() => {
      setHasCycled(true);
      setCycleView((prev) => toggleTopLeftHeaderView(prev));
    }, MAINHUD_TOP_LEFT_CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [highlightMode, hasVetoMaps, headerNonce]);

  const activeView = resolveTopLeftHeaderView({ hasVetoMaps, cycleView });
  const isCutoutMinimap = (overlayFlags.minimapMode ?? 'CUSTOM') === 'CUTOUT';
  const showHeader = !highlightMode && !headerHidden;

  const teamById = useMemo(() => {
    const map = new Map<string, (typeof teams)[number]>();
    for (const t of teams) {
      map.set(t.id, t);
    }
    return map;
  }, [teams]);

  const seriesFormat = matchConfig.seriesFormat.trim().toUpperCase();
  const isBo1 = seriesFormat === 'BO1' || vetoMaps.length === 1;
  const isBo5 = seriesFormat === 'BO5' || vetoMaps.length >= 4;
  const fallbackMapName =
    normalizedHud.normalizedMapName || matchConfig.currentMapName || 'MIRAGE';
  const liveStepId = useMemo(
    () => resolveLiveVetoStepId(vetoMaps, fallbackMapName, normalizeVetoMapKey),
    [vetoMaps, fallbackMapName],
  );

  return (
    <HudComponentAnchor anchor="top-left" zIndex={20}>
      <div
        data-testid="mainhud-top-left"
        style={{
          ...MAINHUD_TEXT_STYLE,
          left: `${MAINHUD_GEOMETRY.topLeftX}px`,
          top: `${MAINHUD_GEOMETRY.topLeftY}px`,
          width: `${MAINHUD_GEOMETRY.topLeftWidth}px`,
        }}
        className="pointer-events-none absolute z-20 flex flex-col select-none"
      >
        {/* Header: hidden in Highlight HUD or when toggled off; otherwise 362x60 #1E1738 */}
        {showHeader && (
          <div
            data-testid="mainhud-top-left-header"
            data-header-view={activeView}
            style={{
              height: `${MAINHUD_GEOMETRY.topLeftHeaderHeight}px`,
              backgroundColor: MAINHUD_COLORS.topLeftHeader,
              borderTopLeftRadius: `${MAINHUD_GEOMETRY.radius}px`,
              borderTopRightRadius: `${MAINHUD_GEOMETRY.radius}px`,
            }}
            className="mainhud-contain-strict flex w-full shrink-0 items-center overflow-hidden"
          >
            <div
              key={activeView}
              className={`flex h-full w-full items-center ${hasCycled ? 'animate-mainhud-header-wipe' : ''}`}
            >
              {activeView === 'veto' && isBo1 ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-[4px] px-3">
                  <span className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-white/90" style={{ lineHeight: 1 }}>
                    DECIDER
                  </span>
                  <span className="text-[22px] font-extrabold uppercase tracking-[0.04em] text-white" style={{ lineHeight: 1 }}>
                    {formatMainHudMapLabel(vetoMaps[0].mapName, false)}
                  </span>
                </div>
              ) : activeView === 'veto' ? (
                <div className="flex h-full w-full items-center">
                  {vetoMaps.map((step, idx) => {
                    const isDecider = step.action === 'DECIDER';
                    const isLive = liveStepId === null ? true : step.id === liveStepId;
                    const pickerTeam = step.teamId ? teamById.get(step.teamId) ?? null : null;
                    return (
                      <React.Fragment key={step.id}>
                        <div
                          data-testid={`mainhud-map-slot-${idx + 1}`}
                          data-live={String(isLive)}
                          style={{
                            opacity: isLive ? 1 : 0.42,
                            transition: 'opacity 220ms ease',
                          }}
                          className="flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-[4px] px-1"
                        >
                          {isDecider ? (
                            <span className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-white" style={{ lineHeight: 1 }}>
                              DECIDER
                            </span>
                          ) : pickerTeam?.logoUrl ? (
                            <div className="flex h-[26px] w-[30px] items-center justify-center">
                              <TeamLogo
                                team={pickerTeam}
                                size={isBo5 ? 24 : 22}
                                className="bg-transparent object-contain"
                              />
                            </div>
                          ) : (
                            <span className="text-[10px] font-extrabold uppercase text-white/70" style={{ lineHeight: 1 }}>
                              {pickerTeam?.shortName || 'PICK'}
                            </span>
                          )}
                          <span
                            style={{ fontSize: isBo5 ? '13px' : '12.5px', lineHeight: 1 }}
                            className="max-w-full truncate font-extrabold uppercase tracking-[0.03em] text-white"
                          >
                            {formatMainHudMapLabel(step.mapName, isBo5)}
                          </span>
                        </div>
                        {idx < vetoMaps.length - 1 && (
                          <div aria-hidden="true" className="h-[43px] w-[1px] shrink-0 bg-white/85" />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              ) : (
                <div className="flex h-full w-full items-center gap-[10px] px-[16px]">
                  {branding.organizerLogoUrl && (
                    <img
                      src={branding.organizerLogoUrl}
                      alt={branding.tournamentTitle || 'Tournament'}
                      style={
                        getLogoColorFilter(branding.organizerLogoColorMode)
                          ? { filter: getLogoColorFilter(branding.organizerLogoColorMode) }
                          : undefined
                      }
                      className="h-[38px] w-[85px] shrink-0 bg-transparent object-contain"
                    />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col justify-center gap-[3px]">
                    <span
                      className="truncate font-extrabold uppercase tracking-[0.03em] text-white/95"
                      style={{ fontSize: '15.5px', lineHeight: 1 }}
                    >
                      {(branding.tournamentTitle || 'TOURNAMENT').trim()}
                    </span>
                    <span
                      className="truncate font-extrabold uppercase tracking-[0.02em] text-white"
                      style={{ fontSize: '23px', lineHeight: 1 }}
                    >
                      {(branding.stageSubtitle || formatMainHudMapLabel(fallbackMapName, false)).trim()}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Minimap Radar Box (362x337, rgba(0,0,0,0.7) in CUSTOM, transparent in CUTOUT) */}
        {(overlayFlags.showRadar ?? true) && (
          <div
            data-testid="mainhud-minimap"
            data-minimap-mode={isCutoutMinimap ? 'CUTOUT' : 'CUSTOM'}
            style={{
              width: `${MAINHUD_GEOMETRY.topLeftWidth}px`,
              height: `${MAINHUD_GEOMETRY.radarHeight}px`,
              backgroundColor: isCutoutMinimap ? 'transparent' : MAINHUD_COLORS.radarBackdrop,
              borderTopLeftRadius: !showHeader ? `${MAINHUD_GEOMETRY.radius}px` : 0,
              borderTopRightRadius: !showHeader ? `${MAINHUD_GEOMETRY.radius}px` : 0,
              borderBottomLeftRadius: `${MAINHUD_GEOMETRY.radius}px`,
              borderBottomRightRadius: `${MAINHUD_GEOMETRY.radius}px`,
            }}
            className="relative flex items-center justify-center overflow-hidden"
          >
            <BroadcastMinimap sizePx={MAINHUD_GEOMETRY.radarHeight} hideHeaderBar />
          </div>
        )}
      </div>
    </HudComponentAnchor>
  );
});
MainTopLeftPanel.displayName = 'MainTopLeftPanel';
