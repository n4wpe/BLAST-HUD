/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { HlaePage } from './components/admin/HlaePage';
import { LivePage } from './components/admin/LivePage';
import { MatchOverlaysTab } from './components/admin/MatchOverlaysTab';
import { PlayersPage } from './components/admin/PlayersPage';
import { SettingsPage, type UnsavedChangesGuard } from './components/admin/SettingsPage';
import { TeamsPage } from './components/admin/TeamsPage';
import { BroadcastMinimap } from './components/hud/BroadcastMinimap';
import { HudAudioStingerLayer } from './components/hud/HudAudioStingerLayer';
import { HudCanvas } from './components/hud/HudCanvas';
import { GlobalHotkeyManager } from './components/shared/GlobalHotkeyManager';
import { HudFontsStyleSync } from './components/shared/HudFontsStyleSync';
import { TopSwitcherBar, type StageXRoute } from './components/shared/TopSwitcherBar';
import { LanguageProvider, useUiTranslation } from './context/LanguageContext';
import { StageXProvider, useStageX } from './context/StageXContext';
import { SmartObserverProvider } from './context/SmartObserverContext';
import { MobileCopilotPage } from './pages/MobileCopilotPage';
import type { HudPreviewBackdrop } from './types/stagex';
import {
  buildHudFontCssVars,
  hasCustomHudFonts,
  hasCustomHudFontScales,
  resolveHudFonts,
} from './utils/hudFonts';

function resolveRoute(pathname: string): StageXRoute {
  if (pathname.startsWith('/copilot')) return '/copilot';
  if (pathname.startsWith('/minimap')) return '/minimap';
  if (pathname.startsWith('/live')) return '/live';
  if (pathname.startsWith('/match')) return '/match';
  if (pathname.startsWith('/teams')) return '/teams';
  if (pathname.startsWith('/players')) return '/players';
  if (pathname.startsWith('/hlae')) return '/hlae';
  if (pathname.startsWith('/settings')) return '/settings';
  return '/hud';
}

function StageXShell() {
  const { isServerHydrated, forceRefreshNonce, branding } = useStageX();
  const hudFonts = resolveHudFonts(branding);
  const hudFontVars = buildHudFontCssVars(hudFonts);
  const customFontsActive = hasCustomHudFonts(hudFonts);
  const fontScalesActive = hasCustomHudFontScales(hudFonts);
  const [route, setRoute] = useState<StageXRoute>(() =>
    typeof window !== 'undefined' ? resolveRoute(window.location.pathname) : '/hud',
  );
  const [isObsMode, setIsObsMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('obs') === 'true';
  });
  const [isOverlayMode, setIsOverlayMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('overlay') === 'true';
  });
  const [hudBackdrop, setHudBackdrop] = useState<HudPreviewBackdrop>('MAP_STAGE');
  const [isTraySuspended, setIsTraySuspended] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.visibilityState === 'hidden',
  );

  useEffect(() => {
    if (isObsMode) {
      setIsTraySuspended(false);
      return undefined;
    }
    const syncFromVisibility = () => {
      setIsTraySuspended(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', syncFromVisibility);
    const unsubDesktop = window.stagexDesktop?.onWindowHiddenChange?.((hidden) => {
      setIsTraySuspended(hidden);
    });
    return () => {
      document.removeEventListener('visibilitychange', syncFromVisibility);
      unsubDesktop?.();
    };
  }, [isObsMode]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(resolveRoute(window.location.pathname));
      const params = new URLSearchParams(window.location.search);
      setIsObsMode(params.get('obs') === 'true');
      setIsOverlayMode(params.get('overlay') === 'true');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const isMinimapRoute = route === '/minimap';
  const isTransparentBroadcastRoute = isObsMode || route === '/hud';

  useEffect(() => {
    if (isObsMode) {
      document.documentElement.setAttribute('data-obs-mode', 'true');
    } else {
      document.documentElement.removeAttribute('data-obs-mode');
    }
    if (isTransparentBroadcastRoute) {
      document.documentElement.style.background = 'transparent';
      document.body.style.background = 'transparent';
      document.body.style.overflow = 'hidden';
      return;
    }

    if (route === '/copilot') {
      document.documentElement.style.background = '#070B14';
      document.body.style.background = '#070B14';
      document.body.style.overflowX = 'hidden';
      document.body.style.overflowY = 'auto';
      return;
    }

    const isDarkViewportRoute = isMinimapRoute;
    const bgColor = isDarkViewportRoute ? '#07090E' : '#FAFAFA';
    document.documentElement.style.background = bgColor;
    document.body.style.background = bgColor;
    document.body.style.overflowX = 'hidden';
    document.body.style.overflowY = isDarkViewportRoute ? 'hidden' : 'auto';
  }, [isTransparentBroadcastRoute, isObsMode, route, isMinimapRoute]);

  const unsavedGuardRef = useRef<UnsavedChangesGuard | null>(null);
  const registerUnsavedGuard = useCallback((guard: UnsavedChangesGuard | null) => {
    unsavedGuardRef.current = guard;
  }, []);

  const navigate = (nextRoute: StageXRoute) => {
    if (nextRoute === route) return;
    const doNavigate = () => {
      window.history.pushState({}, '', nextRoute);
      setRoute(nextRoute);
    };
    if (unsavedGuardRef.current?.isDirty()) {
      unsavedGuardRef.current.requestLeave(doNavigate);
      return;
    }
    doNavigate();
  };

  if (isObsMode) {
    if (!isServerHydrated) {
      return (
        <div
          data-testid="obs-hydrating-frame"
          className="h-screen w-screen bg-transparent overflow-hidden"
        />
      );
    }
    if (route === '/minimap') {
      return (
        <>
          <HudFontsStyleSync />
          <main
            key={`obs-minimap-${forceRefreshNonce}`}
            data-testid="standalone-minimap-obs"
            data-stagex-minimap-canvas="true"
            data-stagex-custom-fonts={customFontsActive ? 'true' : 'false'}
            data-stagex-font-scaled={fontScalesActive ? 'true' : 'false'}
            style={hudFontVars}
            className="flex h-screen w-screen items-center justify-center bg-transparent overflow-hidden"
          >
            <BroadcastMinimap sizePx={920} maxHeightPx={1048} standalone />
          </main>
        </>
      );
    }
    return (
      <>
        <HudFontsStyleSync />
        <HudCanvas key={`obs-hud-${forceRefreshNonce}`} isObsMode />
      </>
    );
  }

  if (route === '/copilot') {
    return (
      <>
        <HudFontsStyleSync />
        <GlobalHotkeyManager />
        <MobileCopilotPage onNavigateDesktop={() => navigate('/hud')} />
      </>
    );
  }

  const canSuspendInBackground = route !== '/hud' && !isMinimapRoute;
  const shouldMountPersistentShellAudio =
    !isObsMode && !isOverlayMode && route !== '/hud' && !isMinimapRoute;

  return (
    <>
      <GlobalHotkeyManager disabled={route === '/hud' || isMinimapRoute} />
      {shouldMountPersistentShellAudio && (
        <HudAudioStingerLayer audioOnly allowAllCategoriesWhenNoObs />
      )}
      {canSuspendInBackground && isTraySuspended ? null : (
        <div
          className={`flex min-h-screen w-full ${
            isTransparentBroadcastRoute
              ? 'bg-transparent text-slate-900'
              : isMinimapRoute
              ? 'bg-[#07090E] text-slate-100'
              : 'bg-[#FAFAFA] text-[#0F172A]'
          }`}
        >
          <HudFontsStyleSync />
          <TopSwitcherBar
            route={route}
            onNavigate={navigate}
            hudBackdrop={hudBackdrop}
            onChangeHudBackdrop={setHudBackdrop}
          />
          <div className="flex-1 min-w-0">
            {route === '/hud' && <HudCanvas backdrop={hudBackdrop} />}
            {isMinimapRoute && (
              <main
                data-testid="standalone-minimap-preview"
                data-stagex-minimap-canvas="true"
                data-stagex-custom-fonts={customFontsActive ? 'true' : 'false'}
                data-stagex-font-scaled={fontScalesActive ? 'true' : 'false'}
                style={hudFontVars}
                className="flex h-screen w-full items-center justify-center bg-[#07090E] overflow-hidden"
              >
                <BroadcastMinimap sizePx={760} maxHeightPx={920} standalone />
              </main>
            )}
            {route === '/live' && <LivePage />}
            {route === '/match' && <MatchOverlaysTab />}
            {route === '/teams' && <TeamsPage />}
            {route === '/players' && <PlayersPage />}
            {route === '/hlae' && <HlaePage />}
            {route === '/settings' && (
              <SettingsPage onRegisterUnsavedGuard={registerUnsavedGuard} />
            )}
          </div>
        </div>
      )}
    </>
  );
}

class StageXErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: unknown }
> {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error: unknown) {
    return { hasError: true, error };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo) {
    console.error('StageX Error Boundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      const err = this.state.error as any;
      const errMessage = err?.message || String(err || 'An unexpected error occurred.');
      return (
        <ErrorBoundaryFallbackView
          errMessage={errMessage}
          onReset={() => {
            this.setState({ hasError: false, error: null });
            window.location.href = '/hud';
          }}
        />
      );
    }
    return this.props.children;
  }
}

function ErrorBoundaryFallbackView({
  errMessage,
  onReset,
}: {
  errMessage: string;
  onReset: () => void;
}) {
  const { ui } = useUiTranslation();
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 shadow-lg">
        <h2 className="text-2xl font-bold text-[#0F172A] uppercase tracking-wide">
          {ui.errorBoundary.title}
        </h2>
        <p className="text-sm text-[#475569]">{errMessage || ui.errorBoundary.defaultMessage}</p>
        <button
          onClick={onReset}
          className="px-5 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-sm transition-colors shadow-sm cursor-pointer"
        >
          {ui.errorBoundary.resetAndReload}
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const isObsPureHudRoute =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('obs') === 'true';

  return (
    <StageXErrorBoundary>
      <StageXProvider>
        <LanguageProvider>
          {isObsPureHudRoute ? (
            <StageXShell />
          ) : (
            <SmartObserverProvider>
              <StageXShell />
            </SmartObserverProvider>
          )}
        </LanguageProvider>
      </StageXProvider>
    </StageXErrorBoundary>
  );
}
