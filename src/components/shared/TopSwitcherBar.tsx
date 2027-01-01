import React, { useEffect, useState } from 'react';
import {
  Activity,
  Clapperboard,
  HelpCircle,
  Layers,
  Loader2,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Rocket,
  Settings,
  Shield,
  Swords,
  Trash2,
  Tv,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useSmartObserver } from '../../context/SmartObserverContext';
import { useStageX } from '../../context/StageXContext';
import { launchHlaeForGame } from '../../services/hlaeClient';
import type { GsiGameSource, HudPreviewBackdrop, SocketStatus } from '../../types/stagex';
import { computeGsiConnectionStatus } from '../../utils/stagexLogic';
import { SetupGuideModal } from './SetupGuideModal';

export type StageXRoute =
  | '/hud'
  | '/live'
  | '/match'
  | '/teams'
  | '/players'
  | '/minimap'
  | '/copilot'
  | '/hlae'
  | '/settings';

interface TopSwitcherBarProps {
  route: StageXRoute;
  onNavigate: (next: StageXRoute) => void;
  hudBackdrop: HudPreviewBackdrop;
  onChangeHudBackdrop: (backdrop: HudPreviewBackdrop) => void;
}

const SIDEBAR_COLLAPSE_STORAGE_KEY = 'stagex:sidebarCollapsed';

const SIDEBAR_NAV_TABS: Array<{
  route: StageXRoute;
  group: 'broadcast' | 'match' | 'system';
  navKey: 'hud' | 'live' | 'match' | 'teams' | 'players' | 'hlae' | 'settings';
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { route: '/hud', group: 'broadcast', navKey: 'hud', icon: Tv },
  { route: '/live', group: 'match', navKey: 'live', icon: Activity },
  { route: '/match', group: 'match', navKey: 'match', icon: Swords },
  { route: '/teams', group: 'match', navKey: 'teams', icon: Shield },
  { route: '/players', group: 'match', navKey: 'players', icon: Users },
  { route: '/hlae', group: 'system', navKey: 'hlae', icon: Clapperboard },
  { route: '/settings', group: 'system', navKey: 'settings', icon: Settings },
];

const GsiStatusPill = React.memo(function GsiStatusPill({
  socketStatus,
  gsiLastPacketMs,
  gameSource,
  heartbeatCount,
  collapsed,
}: {
  socketStatus: SocketStatus;
  gsiLastPacketMs: number | null;
  gameSource: GsiGameSource;
  heartbeatCount: number;
  collapsed?: boolean;
}) {
  const { ui } = useLanguage();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    if (socketStatus !== 'CONNECTED' || gsiLastPacketMs === null) {
      return;
    }
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [socketStatus, gsiLastPacketMs]);

  const health = computeGsiConnectionStatus(socketStatus, gsiLastPacketMs, nowMs);
  const baseLabel =
    health === 'LIVE'
      ? ui.sidebar.status.gsiLive
      : health === 'IDLE'
      ? gsiLastPacketMs === null
        ? ui.sidebar.status.gsiWaiting
        : ui.sidebar.status.gsiIdle
      : ui.sidebar.status.gsiDisconnected;
  const gameTag = gameSource === 'CSGO_LEGACY' ? 'CS:GO' : gameSource === 'CS2' ? 'CS2' : '';
  const statusLabel = gameTag && health === 'LIVE' ? `${gameTag} · ${baseLabel}` : baseLabel;
  const ageSec =
    gsiLastPacketMs !== null ? Math.max(0, Math.floor((nowMs - gsiLastPacketMs) / 1000)) : null;
  const heartbeatSuffix =
    health === 'LIVE' && ageSec !== null
      ? ` · ${ageSec}s`
      : heartbeatCount > 0 && ageSec !== null
      ? ` · ${ageSec}s`
      : '';
  const dotClass =
    health === 'LIVE'
      ? 'bg-emerald-500'
      : health === 'IDLE'
      ? 'bg-amber-500'
      : 'bg-rose-500';
  const lastHbTitle =
    gsiLastPacketMs !== null
      ? `GSI: ${statusLabel} · Last heartbeat ${new Date(gsiLastPacketMs).toLocaleTimeString()} (${ageSec}s ago, ${heartbeatCount} logged)`
      : `GSI: ${statusLabel} · Awaiting POST /gsi heartbeat`;

  return (
    <div
      data-testid="gsi-status-pill"
      data-gsi-health={health}
      data-gsi-game={gameSource}
      data-gsi-heartbeats={heartbeatCount}
      title={lastHbTitle}
      className={`flex items-center text-[11px] font-mono-tabular tabular-nums text-slate-600 whitespace-nowrap ${
        collapsed ? 'justify-center py-1' : 'gap-2 py-0.5'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
      {!collapsed && (
        <span className="truncate">
          {statusLabel}
          {heartbeatSuffix}
        </span>
      )}
    </div>
  );
});

export function TopSwitcherBar({
  route,
  onNavigate,
  hudBackdrop,
  onChangeHudBackdrop,
}: TopSwitcherBarProps) {
  const {
    socketStatus,
    gsiLastPacketMs,
    gsiDebugLogs,
    live,
    clientStats,
    forceSyncObs,
    resetAllToDefaults,
    hudMode,
    setHudMode,
    preferredCsVersion,
  } = useStageX();
  const { effectiveEndpointUrl, commandToken } = useSmartObserver();

  const { ui, format, uiLanguage } = useLanguage();
  const isDesktop = typeof window !== 'undefined' && Boolean(window.stagexDesktop?.isDesktop);

  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [setupOpen, setSetupOpen] = useState(false);
  const [isLaunchingGame, setIsLaunchingGame] = useState(false);
  const [isForcingObsSync, setIsForcingObsSync] = useState(false);
  const [confirmClearAllDb, setConfirmClearAllDb] = useState(false);
  const [isClearingAllDb, setIsClearingAllDb] = useState(false);
  const [overlayWindowOpen, setOverlayWindowOpen] = useState(false);
  const [isTogglingOverlay, setIsTogglingOverlay] = useState(false);
  const [dbFeedback, setDbFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const liveHealth = computeGsiConnectionStatus(socketStatus, gsiLastPacketMs);

  useEffect(() => {
    const bridge = window.stagexDesktop;
    if (!bridge?.getHudOverlayState || !bridge?.onHudOverlayStateChange) return undefined;
    let active = true;
    void bridge
      .getHudOverlayState()
      .then((state) => {
        if (active) setOverlayWindowOpen(Boolean(state?.isOpen));
      })
      .catch(() => {
        // Ignore bridge init errors
      });
    const unsubscribe = bridge.onHudOverlayStateChange((state) => {
      setOverlayWindowOpen(Boolean(state?.isOpen));
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleToggleHudOverlay = async () => {
    if (isTogglingOverlay) return;
    const bridge = window.stagexDesktop;
    if (!bridge?.toggleHudOverlay) return;
    setIsTogglingOverlay(true);
    try {
      const next = await bridge.toggleHudOverlay('/hud?obs=true&overlay=true&scene=IN_GAME_HUD');
      setOverlayWindowOpen(Boolean(next?.isOpen));
      setDbFeedback({
        kind: 'ok',
        text: next?.isOpen ? ui.sidebar.overlay.openedToast : ui.sidebar.overlay.closedToast,
      });
    } catch {
      setDbFeedback({
        kind: 'err',
        text: ui.sidebar.overlay.failedToast,
      });
    } finally {
      setIsTogglingOverlay(false);
    }
  };

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, String(next));
        } catch {
          // ignore storage errors
        }
      }
      return next;
    });
  };

  const handleSpotlightLaunchGame = async () => {
    if (isLaunchingGame) return;
    setIsLaunchingGame(true);
    const targetGame = preferredCsVersion === 'CSGO_LEGACY' ? 'CSGO_LEGACY' : 'CS2';
    try {
      const res = await launchHlaeForGame(targetGame, {
        endpointUrl: effectiveEndpointUrl,
        token: commandToken,
      });
      if (res.ok) {
        setDbFeedback({
          kind: 'ok',
          text:
            uiLanguage === 'zh'
              ? `已通过 HLAE 启动 ${targetGame === 'CSGO_LEGACY' ? 'CS:GO' : 'CS2'}`
              : `Launched ${targetGame === 'CSGO_LEGACY' ? 'CS:GO' : 'CS2'} via HLAE`,
        });
      } else {
        setDbFeedback({
          kind: 'err',
          text:
            res.error ||
            (uiLanguage === 'zh' ? '请先在 HLAE 页面配置路径' : 'Configure HLAE paths first'),
        });
        onNavigate('/hlae');
      }
    } finally {
      setIsLaunchingGame(false);
    }
  };

  const handleForceSyncObs = async () => {
    if (isForcingObsSync) return;
    setIsForcingObsSync(true);
    try {
      const result = await forceSyncObs();
      setDbFeedback({
        kind: result.ok ? 'ok' : 'err',
        text: result.ok
          ? format(ui.sidebar.actions.syncedObsToast, { count: clientStats.hudClients })
          : ui.sidebar.actions.wsOfflineToast,
      });
    } finally {
      setIsForcingObsSync(false);
    }
  };

  useEffect(() => {
    if (!dbFeedback) return;
    const id = window.setTimeout(() => setDbFeedback(null), 3500);
    return () => window.clearTimeout(id);
  }, [dbFeedback]);

  const handleClearAllData = async () => {
    if (isClearingAllDb) return;
    setIsClearingAllDb(true);
    try {
      await resetAllToDefaults();
      setConfirmClearAllDb(false);
      setDbFeedback({
        kind: 'ok',
        text: ui.sidebar.actions.allClearedToast,
      });
    } finally {
      setIsClearingAllDb(false);
    }
  };

  const obsDotClass =
    socketStatus !== 'CONNECTED'
      ? 'bg-rose-500'
      : clientStats.hudClients > 0
      ? 'bg-emerald-500'
      : 'bg-slate-300';

  const obsTelemetryLabel =
    socketStatus !== 'CONNECTED'
      ? ui.sidebar.status.offline
      : clientStats.hudClients > 0
      ? format(ui.sidebar.status.obsClients, { count: clientStats.hudClients })
      : ui.sidebar.status.noObs;

  return (
    <>
      {dbFeedback && (
        <div
          role="status"
          aria-live="polite"
          data-testid="db-sync-toast"
          className={`fixed top-3 right-4 z-[120] px-3 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap ${
            dbFeedback.kind === 'ok'
              ? 'bg-white border-emerald-300 text-emerald-700'
              : 'bg-white border-rose-300 text-rose-700'
          }`}
        >
          {dbFeedback.text}
        </div>
      )}

      <aside
        data-testid="stagex-left-sidebar"
        data-collapsed={String(isCollapsed)}
        className={`sticky top-0 z-50 h-screen shrink-0 flex flex-col bg-white border-r border-slate-200/80 select-none transition-[width] duration-150 ease-out ${
          isCollapsed ? 'w-[50px]' : 'w-[172px]'
        }`}
      >
        {/* Top Brand + Collapse Toggle */}
        <div
          className={`h-11 shrink-0 border-b border-slate-200/80 flex items-center ${
            isCollapsed ? 'justify-center px-1.5' : 'justify-between px-3.5'
          }`}
        >
          {!isCollapsed ? (
            <span className="flex min-w-0 items-center gap-2 whitespace-nowrap">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#0B0E17] p-1">
                <img
                  src="/blast.png"
                  alt="BLAST HUD"
                  className="h-full w-full bg-transparent object-contain"
                />
              </span>
              <span className="font-display text-[14px] font-bold tracking-[0.08em] text-[#0F172A] leading-none">
                BLAST HUD
              </span>
            </span>
          ) : (
            <button
              type="button"
              data-testid="sidebar-collapse-toggle"
              onClick={toggleCollapsed}
              title={ui.sidebar.expandSidebar}
              aria-label={ui.sidebar.expandSidebar}
              className="p-1.5 rounded text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          {!isCollapsed && (
            <button
              type="button"
              data-testid="sidebar-collapse-toggle"
              onClick={toggleCollapsed}
              title={ui.sidebar.collapseSidebar}
              aria-label={ui.sidebar.collapseSidebar}
              className="p-1 rounded text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Spotlight Launch Game CTA */}
        <div className="shrink-0 px-2 pt-2.5 pb-1.5 border-b border-slate-100">
          <button
            type="button"
            data-testid="spotlight-launch-game-btn"
            disabled={isLaunchingGame}
            onClick={() => void handleSpotlightLaunchGame()}
            title={uiLanguage === 'zh' ? '通过 HLAE 启动游戏' : 'Launch Game via HLAE'}
            className={`w-full flex items-center justify-center rounded-lg bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-60 ${
              isCollapsed ? 'p-2' : 'gap-2 px-3 py-2'
            }`}
          >
            {isLaunchingGame ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
            ) : (
              <Rocket className="w-4 h-4 shrink-0" />
            )}
            {!isCollapsed && (
              <span className="text-xs font-bold tracking-tight whitespace-nowrap">
                {uiLanguage === 'zh' ? '启动游戏' : 'Launch Game'}
              </span>
            )}
          </button>
        </div>

        {/* Primary Navigation */}
        <nav
          aria-label={ui.sidebar.navAriaLabel}
          className="flex-1 min-h-0 overflow-y-auto px-2 py-2 space-y-0.5"
        >
          {SIDEBAR_NAV_TABS.map((tab, idx) => {
            const prevGroup = idx > 0 ? SIDEBAR_NAV_TABS[idx - 1].group : tab.group;
            const showDivider = idx > 0 && prevGroup !== tab.group;
            const Icon = tab.icon;
            const navMap = ui.sidebar.nav as Record<string, string>;
            const label = navMap[tab.navKey] || tab.navKey;
            const active = route === tab.route;
            const liveDotColor =
              liveHealth === 'LIVE'
                ? 'bg-emerald-500'
                : liveHealth === 'IDLE'
                ? 'bg-amber-500'
                : 'bg-rose-500';

            return (
              <React.Fragment key={tab.route}>
                {showDivider && (
                  <div className="my-1.5 border-t border-slate-100" aria-hidden="true" />
                )}
                <button
                  type="button"
                  onClick={() => onNavigate(tab.route)}
                  aria-current={active ? 'page' : undefined}
                  title={isCollapsed ? label : undefined}
                  className={`relative w-full flex items-center rounded-md text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
                    isCollapsed ? 'justify-center p-2' : 'gap-2.5 px-2.5 py-1.5'
                  } ${
                    active
                      ? 'bg-[#0F172A] text-white font-semibold'
                      : 'text-slate-600 font-medium hover:text-[#0F172A] hover:bg-slate-100/80'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                  {!isCollapsed && <span className="truncate">{label}</span>}
                  {tab.route === '/live' && (
                    <span
                      data-testid="nav-live-status-dot"
                      className={`${
                        isCollapsed
                          ? 'absolute top-1.5 right-1.5 w-1.5 h-1.5'
                          : 'ml-auto w-1.5 h-1.5'
                      } rounded-full shrink-0 ${active ? 'bg-emerald-400' : liveDotColor}`}
                    />
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Minimalist Bottom Status & Utility Bar */}
        <div className="shrink-0 border-t border-slate-200/80 px-2.5 py-2.5 space-y-2">
          {route === '/hud' && !isCollapsed && (
            <div className="space-y-1.5">
              <div
                data-testid="sidebar-hud-mode-switcher"
                className="flex items-center gap-0.5 bg-slate-50 border border-slate-200 rounded-md p-0.5"
              >
                <button
                  type="button"
                  data-testid="sidebar-hud-mode-live"
                  aria-pressed={hudMode === 'LIVE'}
                  onClick={() => void setHudMode('LIVE')}
                  className={`flex-1 py-1 px-1 rounded text-[10px] font-semibold leading-none whitespace-nowrap transition-colors cursor-pointer ${
                    hudMode === 'LIVE'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {ui.sidebar.hudMode.live}
                </button>
                <button
                  type="button"
                  data-testid="sidebar-hud-mode-highlight"
                  aria-pressed={hudMode === 'HIGHLIGHT'}
                  onClick={() => void setHudMode('HIGHLIGHT')}
                  className={`flex-[1.35] py-1 px-1 rounded text-[10px] font-semibold leading-none whitespace-nowrap transition-colors cursor-pointer ${
                    hudMode === 'HIGHLIGHT'
                      ? 'bg-[#D97706] text-white'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {ui.sidebar.hudMode.highlight}
                </button>
                <button
                  type="button"
                  data-testid="sidebar-hud-mode-replay"
                  aria-pressed={hudMode === 'REPLAY'}
                  onClick={() => void setHudMode('REPLAY')}
                  className={`flex-1 py-1 px-1 rounded text-[10px] font-semibold leading-none whitespace-nowrap transition-colors cursor-pointer ${
                    hudMode === 'REPLAY'
                      ? 'bg-[#FC365B] text-white'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {ui.sidebar.hudMode.replay}
                </button>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-md px-2 py-1">
                <Monitor className="w-3 h-3 text-slate-400 shrink-0" />
                <label htmlFor="hud-backdrop-select" className="sr-only">
                  {ui.sidebar.hudMode.backdropLabel}
                </label>
                <select
                  id="hud-backdrop-select"
                  value={hudBackdrop}
                  onChange={(e) => onChangeHudBackdrop(e.target.value as HudPreviewBackdrop)}
                  className="w-full min-w-0 bg-transparent text-[11px] text-[#0F172A] font-medium focus:outline-none cursor-pointer"
                >
                  <option value="MAP_STAGE">{ui.sidebar.hudMode.backdropStage}</option>
                  <option value="STUDIO_DARK">{ui.sidebar.hudMode.backdropDark}</option>
                  <option value="TRANSPARENT_GRID">{ui.sidebar.hudMode.backdropAlpha}</option>
                </select>
              </div>
            </div>
          )}

          {isDesktop && (
            <button
              type="button"
              data-testid="toggle-hud-overlay-btn"
              aria-pressed={overlayWindowOpen}
              disabled={isTogglingOverlay}
              onClick={() => void handleToggleHudOverlay()}
              title={
                overlayWindowOpen
                  ? ui.sidebar.overlay.tooltipClose
                  : ui.sidebar.overlay.tooltipOpen
              }
              className={`w-full flex items-center rounded-md border text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                isCollapsed ? 'justify-center p-1.5' : 'justify-between gap-1.5 px-2 py-1.5'
              } ${
                overlayWindowOpen
                  ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-[#0F172A] border-[#0F172A] text-white hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <Layers className="w-3.5 h-3.5 shrink-0" />
                {!isCollapsed && (
                  <span className="truncate">
                    {overlayWindowOpen ? ui.sidebar.overlay.close : ui.sidebar.overlay.open}
                  </span>
                )}
              </span>
              {!isCollapsed && (
                <span className="text-[9px] font-mono-tabular font-bold uppercase px-1 py-0.5 rounded shrink-0 bg-white/15 text-white">
                  {overlayWindowOpen ? ui.common.on.toUpperCase() : ui.common.off.toUpperCase()}
                </span>
              )}
            </button>
          )}

          {/* Quiet Status Lines */}
          <div className={isCollapsed ? 'flex flex-col items-center gap-1' : 'space-y-0.5 px-1'}>
            <div
              data-testid="obs-sync-status-pill"
              data-hud-clients={clientStats.hudClients}
              data-obs-clients={clientStats.obsClients}
              title={format(ui.sidebar.status.obsTooltip, {
                hud: clientStats.hudClients,
                op: clientStats.operatorClients,
              })}
              className={`flex items-center text-[11px] font-mono-tabular text-slate-600 whitespace-nowrap ${
                isCollapsed ? 'justify-center py-0.5' : 'gap-2 py-0.5'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${obsDotClass}`} />
              {!isCollapsed && <span className="truncate">{obsTelemetryLabel}</span>}
            </div>

            <GsiStatusPill
              socketStatus={socketStatus}
              gsiLastPacketMs={gsiLastPacketMs}
              gameSource={live.gameSource}
              heartbeatCount={gsiDebugLogs.length}
              collapsed={isCollapsed}
            />
          </div>

          {/* Compact Utility Icon Row */}
          {!confirmClearAllDb ? (
            <div
              className={
                isCollapsed
                  ? 'flex flex-col items-center gap-1 pt-1.5 border-t border-slate-100'
                  : 'grid grid-cols-3 gap-1 pt-1.5 border-t border-slate-100'
              }
            >
              <button
                type="button"
                data-testid="force-sync-obs-btn"
                onClick={() => void handleForceSyncObs()}
                disabled={isForcingObsSync}
                title={ui.sidebar.actions.forceSyncObs}
                aria-label={ui.sidebar.actions.forceSyncObs}
                className="flex items-center justify-center p-1.5 rounded-md text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isForcingObsSync ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                data-testid="open-setup-guide-btn"
                onClick={() => setSetupOpen(true)}
                title={ui.sidebar.actions.setupGuide}
                aria-label={ui.sidebar.actions.setupGuide}
                className="flex items-center justify-center p-1.5 rounded-md text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                data-testid="clear-all-db-btn"
                onClick={() => {
                  if (isCollapsed) setIsCollapsed(false);
                  setConfirmClearAllDb(true);
                }}
                title={ui.sidebar.actions.clearAllData}
                aria-label={ui.sidebar.actions.clearAllData}
                className="flex items-center justify-center p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div
              data-testid="confirm-clear-all-db-group"
              className="grid grid-cols-2 gap-1 pt-1.5 border-t border-slate-100"
            >
              <button
                type="button"
                data-testid="confirm-clear-all-db-btn"
                disabled={isClearingAllDb}
                onClick={() => void handleClearAllData()}
                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-[11px] font-semibold text-white transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
              >
                {isClearingAllDb ? '...' : ui.sidebar.actions.confirmClear}
              </button>
              <button
                type="button"
                data-testid="cancel-clear-all-db-btn"
                onClick={() => setConfirmClearAllDb(false)}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-[#0F172A] transition-colors whitespace-nowrap cursor-pointer"
              >
                {ui.common.cancel}
              </button>
            </div>
          )}
        </div>
      </aside>

      <SetupGuideModal
        isOpen={setupOpen}
        onClose={() => setSetupOpen(false)}
        onNavigate={onNavigate}
      />
    </>
  );
}
