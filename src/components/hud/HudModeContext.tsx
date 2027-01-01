import React, { createContext, useContext } from 'react';
import type { VerticalRailTransitionKind } from '../../utils/stagexLogic';

interface HudTransitionContextValue {
  embedded: boolean;
  railTransitionKind: VerticalRailTransitionKind;
  isTransitioning: boolean;
}

const HudEmbeddedContext = createContext<boolean>(false);
const HudTransitionContext = createContext<HudTransitionContextValue>({
  embedded: false,
  railTransitionKind: 'SETTLED',
  isTransitioning: false,
});

export const HudEmbeddedProvider: React.FC<{
  embedded: boolean;
  railTransitionKind?: VerticalRailTransitionKind;
  isTransitioning?: boolean;
  children: React.ReactNode;
}> = ({
  embedded,
  railTransitionKind = embedded ? 'SETTLED' : 'FIRST_ENTRY',
  isTransitioning = false,
  children,
}) => (
  <HudEmbeddedContext.Provider value={embedded}>
    <HudTransitionContext.Provider
      value={{
        embedded,
        railTransitionKind: embedded ? 'SETTLED' : railTransitionKind,
        isTransitioning: embedded ? false : isTransitioning,
      }}
    >
      {children}
    </HudTransitionContext.Provider>
  </HudEmbeddedContext.Provider>
);

export type HudDemoPhasePreview = 'live' | 'freezetime';
export type HudDemoBombPreview = 'none' | 'planted' | 'exploded';

export interface HudDemoPreviewContextValue {
  demoCardsEnabled: boolean;
  setDemoCardsEnabled: (enabled: boolean) => void;
  demoPhasePreview: HudDemoPhasePreview;
  setDemoPhasePreview: (phase: HudDemoPhasePreview) => void;
  demoBombPreview: HudDemoBombPreview;
  setDemoBombPreview: (state: HudDemoBombPreview) => void;
  demoExplosionNonce: number;
  triggerDemoBombExplosion: () => void;
  demoFocusedSteamId: string | null;
  setDemoFocusedSteamId: (steamId64: string | null) => void;
  demoFlashValue: number;
  setDemoFlashValue: (val: number) => void;
  demoUrgentTimerEnabled: boolean;
  setDemoUrgentTimerEnabled: (enabled: boolean) => void;
  isObsMode: boolean;
  isOverlayMode: boolean;
}

const HudDemoPreviewContext = createContext<HudDemoPreviewContextValue>({
  demoCardsEnabled: false,
  setDemoCardsEnabled: () => {},
  demoPhasePreview: 'live',
  setDemoPhasePreview: () => {},
  demoBombPreview: 'none',
  setDemoBombPreview: () => {},
  demoExplosionNonce: 0,
  triggerDemoBombExplosion: () => {},
  demoFocusedSteamId: null,
  setDemoFocusedSteamId: () => {},
  demoFlashValue: 0,
  setDemoFlashValue: () => {},
  demoUrgentTimerEnabled: false,
  setDemoUrgentTimerEnabled: () => {},
  isObsMode: false,
  isOverlayMode: false,
});

export const HudDemoPreviewProvider: React.FC<{
  value: HudDemoPreviewContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <HudDemoPreviewContext.Provider value={value}>{children}</HudDemoPreviewContext.Provider>
);

export interface HudLayoutScaleContextValue {
  componentScale: number;
  isAdaptiveLayout: boolean;
}

const HudLayoutScaleContext = createContext<HudLayoutScaleContextValue>({
  componentScale: 1,
  isAdaptiveLayout: false,
});

export const HudLayoutScaleProvider: React.FC<{
  componentScale: number;
  isAdaptiveLayout: boolean;
  children: React.ReactNode;
}> = ({ componentScale, isAdaptiveLayout, children }) => (
  <HudLayoutScaleContext.Provider value={{ componentScale, isAdaptiveLayout }}>
    {children}
  </HudLayoutScaleContext.Provider>
);

export function useHudEmbedded(): boolean {
  return useContext(HudEmbeddedContext);
}

export function useHudTransition(): HudTransitionContextValue {
  return useContext(HudTransitionContext);
}

export function useHudDemoPreview(): HudDemoPreviewContextValue {
  return useContext(HudDemoPreviewContext);
}

export function useHudLayoutScale(): HudLayoutScaleContextValue {
  return useContext(HudLayoutScaleContext);
}

