import React, { useEffect, useMemo, useState } from 'react';
import { useStageX } from '../../../context/StageXContext';
import {
  analyzeLoadedAvatarImage,
  computeFocusedAvatarImgStyle,
  type AvatarFramingAnalysis,
} from '../../../utils/avatarFraming';
import type { NormalizedPlayer } from '../../../utils/gsiDataHandler';
import { TeamLogo } from '../../shared/TeamLogo';
import { HudComponentAnchor } from '../HudComponentAnchor';
import {
  buildMainOpenerPanelData,
  buildMainTeamScoreboardRows,
  buildMainTopOfScoreboardData,
} from './freezetimePanelData';
import { MainRoundHistoryPanel } from './MainRoundHistoryPanel';
import {
  MAINHUD_COLORS,
  MAINHUD_PANEL_GEOMETRY,
  MAINHUD_TEXT_STYLE,
  resolveFreezetimePanelKind,
  resolveMatchPausedState,
  resolveSideHex,
  resolveTimeoutBannerState,
  type MainHudFreezetimePanelKind,
} from './palette';
import { usePresenceLatch } from './usePresenceLatch';

export interface MainFreezetimePanelHostProps {
  demoMode: boolean;
  demoBombState: 'none' | 'planted' | 'defusing' | 'defused' | 'exploded';
  isFreezetime: boolean;
  roundWinActiveSide: 'left' | 'right' | null;
  isReplayMode: boolean;
  leftPlayers: ReadonlyArray<NormalizedPlayer>;
  rightPlayers: ReadonlyArray<NormalizedPlayer>;
}

const MainOpenerEfficiencyPanel: React.FC<{ demoMode: boolean; exiting?: boolean }> = ({
  demoMode,
  exiting = false,
}) => {
  const { matchHistory, matchConfig, live, normalizedHud } = useStageX();

  const data = useMemo(
    () =>
      buildMainOpenerPanelData({
        matchHistory,
        matchConfig,
        live,
        leftTeam: normalizedHud.leftTeam,
        rightTeam: normalizedHud.rightTeam,
        isDemoMode: demoMode,
      }),
    [matchHistory, matchConfig, live, normalizedHud.leftTeam, normalizedHud.rightTeam, demoMode],
  );

  const rows = [
    {
      label: 'OPENING DUELS',
      left: data.leftDuelsLabel,
      right: data.rightDuelsLabel,
    },
    {
      label: 'OPENING KILL CONVERSION %',
      left: `${data.leftKillConvPct}%`,
      right: `${data.rightKillConvPct}%`,
    },
    {
      label: 'OPENING DEATH RECOVERY %',
      left: `${data.leftDeathRecPct}%`,
      right: `${data.rightDeathRecPct}%`,
    },
  ];

  return (
    <HudComponentAnchor anchor="top-center" zIndex={26}>
      <section
        data-testid="mainhud-opener-efficiency-panel"
        data-phase={exiting ? 'exit' : 'enter'}
        style={{
          ...MAINHUD_TEXT_STYLE,
          top: `${MAINHUD_PANEL_GEOMETRY.top}px`,
          width: `${MAINHUD_PANEL_GEOMETRY.opkOpdWidth}px`,
          height: `${MAINHUD_PANEL_GEOMETRY.opkOpdHeight}px`,
          borderRadius: `${MAINHUD_PANEL_GEOMETRY.radius}px`,
          backgroundColor: MAINHUD_COLORS.surface,
        }}
        className={`mainhud-contain pointer-events-none absolute left-1/2 flex -translate-x-1/2 flex-col justify-between px-[42px] pt-[12px] pb-[18px] ${
          exiting ? 'animate-mainhud-panel-exit' : 'animate-mainhud-panel-in'
        } select-none`}
      >
        <h2
          style={{ ...MAINHUD_TEXT_STYLE, fontSize: '26px', lineHeight: 1 }}
          className="text-center font-extrabold uppercase tracking-[0.02em] text-white"
        >
          OPENER EFFICIENCY
        </h2>

        <div className="flex flex-col gap-[11px]">
          {rows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-[120px_1fr_120px] items-center text-white"
            >
              <span
                style={{ ...MAINHUD_TEXT_STYLE, fontSize: '20px', lineHeight: 1 }}
                className="text-center font-extrabold"
              >
                {row.left}
              </span>
              <span
                style={{ ...MAINHUD_TEXT_STYLE, fontSize: '20px', lineHeight: 1 }}
                className="text-center font-extrabold uppercase tracking-[0.015em]"
              >
                {row.label}
              </span>
              <span
                style={{ ...MAINHUD_TEXT_STYLE, fontSize: '20px', lineHeight: 1 }}
                className="text-center font-extrabold"
              >
                {row.right}
              </span>
            </div>
          ))}
        </div>
      </section>
    </HudComponentAnchor>
  );
};

const MainTeamScoreboardPanel: React.FC<{
  demoMode: boolean;
  leftPlayers: ReadonlyArray<NormalizedPlayer>;
  rightPlayers: ReadonlyArray<NormalizedPlayer>;
  exiting?: boolean;
}> = ({ demoMode, leftPlayers, rightPlayers, exiting = false }) => {
  const { normalizedHud } = useStageX();
  const left = normalizedHud.leftTeam;
  const right = normalizedHud.rightTeam;

  const leftColor = resolveSideHex(left.side);
  const rightColor = resolveSideHex(right.side);

  const leftRows = useMemo(
    () => buildMainTeamScoreboardRows(leftPlayers, demoMode),
    [leftPlayers, demoMode],
  );
  const rightRows = useMemo(
    () => buildMainTeamScoreboardRows(rightPlayers, demoMode),
    [rightPlayers, demoMode],
  );

  const leftTag = (left.meta?.shortName || left.meta?.name || 'TMA').slice(0, 5).toUpperCase();
  const rightTag = (right.meta?.shortName || right.meta?.name || 'TMB').slice(0, 5).toUpperCase();

  // Exact alternating linear gradients from svg/teamscoreboard.svg
  const rowGradient = (idx: number, sideHex: string): string =>
    idx % 2 === 0
      ? `linear-gradient(90deg, ${MAINHUD_COLORS.surface} 0%, ${sideHex} 100%)`
      : `linear-gradient(90deg, ${sideHex} 0%, ${MAINHUD_COLORS.surface} 100%)`;

  return (
    <HudComponentAnchor anchor="top-center" zIndex={26}>
      <section
        data-testid="mainhud-team-scoreboard-panel"
        data-phase={exiting ? 'exit' : 'enter'}
        style={{
          ...MAINHUD_TEXT_STYLE,
          top: `${MAINHUD_PANEL_GEOMETRY.top}px`,
          width: `${MAINHUD_PANEL_GEOMETRY.teamScoreboardWidth}px`,
          height: `${MAINHUD_PANEL_GEOMETRY.teamScoreboardHeight}px`,
          borderRadius: `${MAINHUD_PANEL_GEOMETRY.radius}px`,
          backgroundColor: MAINHUD_COLORS.surface,
        }}
        className={`mainhud-contain pointer-events-none absolute left-1/2 flex -translate-x-1/2 flex-col justify-between px-[21px] pt-[12px] pb-[18px] ${
          exiting ? 'animate-mainhud-panel-exit' : 'animate-mainhud-panel-in'
        } select-none`}
      >
        <h2
          style={{ ...MAINHUD_TEXT_STYLE, fontSize: '26px', lineHeight: 1 }}
          className="text-center font-extrabold uppercase tracking-[0.02em] text-white"
        >
          TEAM SCOREBOARD
        </h2>

        <div className="flex items-start justify-between">
          {/* Left 5-player table (PLAYER | K/D | ADR) */}
          <div style={{ width: `${MAINHUD_PANEL_GEOMETRY.teamScoreboardTableWidth}px` }} className="flex flex-col">
            <div
              style={{ ...MAINHUD_TEXT_STYLE, fontSize: '13px', lineHeight: 1 }}
              className="mb-[6px] grid grid-cols-[1fr_48px_46px] items-center px-[8px] font-extrabold uppercase text-white"
            >
              <span className="text-left">PLAYER</span>
              <span className="text-center">K/D</span>
              <span className="text-right">ADR</span>
            </div>
            <div className="flex flex-col">
              {leftRows.map((row, idx) => (
                <div
                  key={row.steamId64}
                  style={{
                    height: `${MAINHUD_PANEL_GEOMETRY.teamScoreboardRowHeight}px`,
                    backgroundImage: rowGradient(idx, leftColor),
                    ...MAINHUD_TEXT_STYLE,
                    fontSize: '13.5px',
                    lineHeight: 1,
                  }}
                  className="grid grid-cols-[1fr_48px_46px] items-center px-[8px] font-extrabold text-white"
                >
                  <span className="truncate text-left uppercase">{row.name}</span>
                  <span className="text-center">
                    {row.kills}/{row.deaths}
                  </span>
                  <span className="text-right">{row.adr}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Center team logos + short tags */}
          <div className="flex flex-1 items-start justify-center gap-[44px] pt-[0px]">
            <div className="flex w-[64px] flex-col items-center gap-[6px]">
              <div className="flex h-[34px] w-[39px] items-center justify-center">
                {left.meta?.logoUrl ? (
                  <TeamLogo team={left.meta} size={34} className="bg-transparent object-contain" />
                ) : (
                  <span className="text-[11px] font-extrabold text-white/75">{leftTag}</span>
                )}
              </div>
              <span
                style={{ ...MAINHUD_TEXT_STYLE, fontSize: '21px', lineHeight: 1 }}
                className="font-extrabold uppercase tracking-[0.02em] text-white"
              >
                {leftTag}
              </span>
            </div>

            <div className="flex w-[64px] flex-col items-center gap-[6px]">
              <div className="flex h-[34px] w-[39px] items-center justify-center">
                {right.meta?.logoUrl ? (
                  <TeamLogo team={right.meta} size={34} className="bg-transparent object-contain" />
                ) : (
                  <span className="text-[11px] font-extrabold text-white/75">{rightTag}</span>
                )}
              </div>
              <span
                style={{ ...MAINHUD_TEXT_STYLE, fontSize: '21px', lineHeight: 1 }}
                className="font-extrabold uppercase tracking-[0.02em] text-white"
              >
                {rightTag}
              </span>
            </div>
          </div>

          {/* Right 5-player table (ADR | K/D | PLAYER) */}
          <div style={{ width: `${MAINHUD_PANEL_GEOMETRY.teamScoreboardTableWidth}px` }} className="flex flex-col">
            <div
              style={{ ...MAINHUD_TEXT_STYLE, fontSize: '13px', lineHeight: 1 }}
              className="mb-[6px] grid grid-cols-[46px_48px_1fr] items-center px-[8px] font-extrabold uppercase text-white"
            >
              <span className="text-left">ADR</span>
              <span className="text-center">K/D</span>
              <span className="text-right">PLAYER</span>
            </div>
            <div className="flex flex-col">
              {rightRows.map((row, idx) => (
                <div
                  key={row.steamId64}
                  style={{
                    height: `${MAINHUD_PANEL_GEOMETRY.teamScoreboardRowHeight}px`,
                    backgroundImage: rowGradient(idx, rightColor),
                    ...MAINHUD_TEXT_STYLE,
                    fontSize: '13.5px',
                    lineHeight: 1,
                  }}
                  className="grid grid-cols-[46px_48px_1fr] items-center px-[8px] font-extrabold text-white"
                >
                  <span className="text-left">{row.adr}</span>
                  <span className="text-center">
                    {row.kills}/{row.deaths}
                  </span>
                  <span className="truncate text-right uppercase">{row.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </HudComponentAnchor>
  );
};

const TopPortrait: React.FC<{ avatarUrl?: string; alt: string; teamLogoUrl?: string }> = ({
  avatarUrl,
  alt,
  teamLogoUrl,
}) => {
  const cleanUrl = (avatarUrl ?? '').trim();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AvatarFramingAnalysis | null>(null);

  useEffect(() => {
    setFailedUrl(null);
    setAnalysis(null);
  }, [cleanUrl]);

  const showImg = Boolean(cleanUrl) && failedUrl !== cleanUrl;
  const imgStyle = computeFocusedAvatarImgStyle(
    analysis,
    MAINHUD_PANEL_GEOMETRY.topOfScoreboardPortraitWidth,
    MAINHUD_PANEL_GEOMETRY.topOfScoreboardPortraitHeight,
  );

  return (
    <div
      style={{
        width: `${MAINHUD_PANEL_GEOMETRY.topOfScoreboardPortraitWidth}px`,
        height: `${MAINHUD_PANEL_GEOMETRY.topOfScoreboardPortraitHeight}px`,
      }}
      className="relative flex shrink-0 items-end justify-center overflow-hidden bg-transparent"
    >
      {showImg ? (
        <img
          src={cleanUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onLoad={(e) => setAnalysis(analyzeLoadedAvatarImage(cleanUrl, e.currentTarget))}
          onError={() => setFailedUrl(cleanUrl)}
          style={imgStyle}
        />
      ) : teamLogoUrl ? (
        <img
          src={teamLogoUrl}
          alt={alt}
          className="h-[110px] w-[110px] self-center bg-transparent object-contain opacity-85"
        />
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className="h-[155px] w-[155px] self-end text-white/25"
        >
          <path d="M12 12a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5Zm0 2c-3.87 0-7 2.24-7 5v1.25c0 .41.34.75.75.75h12.5c.41 0 .75-.34.75-.75V19c0-2.76-3.13-5-7-5Z" />
        </svg>
      )}
    </div>
  );
};

const MainTopOfScoreboardPanel: React.FC<{
  demoMode: boolean;
  leftPlayers: ReadonlyArray<NormalizedPlayer>;
  rightPlayers: ReadonlyArray<NormalizedPlayer>;
  exiting?: boolean;
}> = ({ demoMode, leftPlayers, rightPlayers, exiting = false }) => {
  const { matchHistory, matchConfig, live, normalizedHud } = useStageX();

  const data = useMemo(
    () =>
      buildMainTopOfScoreboardData({
        matchHistory,
        matchConfig,
        live,
        leftTeam: { ...normalizedHud.leftTeam, players: [...leftPlayers] },
        rightTeam: { ...normalizedHud.rightTeam, players: [...rightPlayers] },
        isDemoMode: demoMode,
      }),
    [matchHistory, matchConfig, live, normalizedHud.leftTeam, normalizedHud.rightTeam, leftPlayers, rightPlayers, demoMode],
  );

  const statRows = [
    { label: 'KILLS', value: String(data.kills) },
    { label: 'DEATHS', value: String(data.deaths) },
    { label: 'ASSISTS', value: String(data.assists) },
    { label: 'ADR', value: String(data.adr) },
    { label: 'CLUTCH WIN %', value: String(data.clutchWinPct) },
    { label: 'TRADE %', value: String(data.tradePct) },
  ];

  return (
    <HudComponentAnchor anchor="top-center" zIndex={26}>
      <section
        data-testid="mainhud-top-of-scoreboard-panel"
        data-phase={exiting ? 'exit' : 'enter'}
        style={{
          ...MAINHUD_TEXT_STYLE,
          top: `${MAINHUD_PANEL_GEOMETRY.top}px`,
          width: `${MAINHUD_PANEL_GEOMETRY.topOfScoreboardWidth}px`,
          height: `${MAINHUD_PANEL_GEOMETRY.topOfScoreboardHeight}px`,
          borderRadius: `${MAINHUD_PANEL_GEOMETRY.radius}px`,
          backgroundColor: MAINHUD_COLORS.surface,
        }}
        className={`mainhud-contain pointer-events-none absolute left-1/2 flex -translate-x-1/2 flex-col justify-between px-[40px] pt-[12px] pb-[18px] ${
          exiting ? 'animate-mainhud-panel-exit' : 'animate-mainhud-panel-in'
        } select-none`}
      >
        <h2
          style={{ ...MAINHUD_TEXT_STYLE, fontSize: '26px', lineHeight: 1 }}
          className="text-center font-extrabold uppercase tracking-[0.02em] text-white"
        >
          TOP OF THE SCOREBOARD
        </h2>

        <div className="flex flex-1 items-end justify-between pt-[10px]">
          <div className="flex w-[275px] flex-col gap-[16px] pb-[6px]">
            {statRows.map((row) => (
              <div
                key={row.label}
                style={{ ...MAINHUD_TEXT_STYLE, fontSize: '19px', lineHeight: 1 }}
                className="flex items-center justify-between font-extrabold uppercase text-white"
              >
                <span>{row.label}</span>
                <span className="w-[62px] text-center">{row.value}</span>
              </div>
            ))}
          </div>

          <div className="flex w-[310px] flex-col items-center">
            <TopPortrait
              avatarUrl={data.avatarUrl}
              alt={data.name}
              teamLogoUrl={data.teamLogoUrl}
            />
            <span
              style={{ ...MAINHUD_TEXT_STYLE, fontSize: '30px', lineHeight: 1.02 }}
              className="mt-[2px] max-w-full truncate text-center font-extrabold uppercase tracking-[0.02em] text-white"
            >
              {data.name}
            </span>
            <span
              style={{ ...MAINHUD_TEXT_STYLE, fontSize: '15px', lineHeight: 1.15 }}
              className="max-w-full truncate text-center font-extrabold uppercase tracking-[0.02em] text-white/95"
            >
              {data.teamName}
            </span>
          </div>
        </div>
      </section>
    </HudComponentAnchor>
  );
};

export const MainFreezetimePanelHost: React.FC<MainFreezetimePanelHostProps> = ({
  demoMode,
  demoBombState,
  isFreezetime,
  roundWinActiveSide,
  isReplayMode,
  leftPlayers,
  rightPlayers,
}) => {
  const { normalizedHud, live, overlayFlags, timeoutState } = useStageX();

  const bombState = demoMode
    ? demoBombState !== 'none'
      ? demoBombState
      : null
    : normalizedHud.c4.state;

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
    leftSide: normalizedHud.leftTeam.side,
    rightSide: normalizedHud.rightTeam.side,
  });

  const panelKind = resolveFreezetimePanelKind({
    isReplayMode,
    isFreezetime,
    showRoundHistory: overlayFlags.showRoundHistory,
    testFreezetimePanel: overlayFlags.testFreezetimePanel,
    isMatchPaused,
    timeoutActive: timeoutBanner.isActive,
    bombState,
    roundWinActiveSide,
  });

  const panelLatch = usePresenceLatch<Exclude<MainHudFreezetimePanelKind, 'NONE'>>(
    panelKind === 'NONE' ? null : panelKind,
    220,
  );

  if (!panelLatch.mounted || !panelLatch.value) {
    return null;
  }

  if (panelLatch.value === 'OPENER_EFFICIENCY') {
    return <MainOpenerEfficiencyPanel demoMode={demoMode} exiting={panelLatch.isExiting} />;
  }
  if (panelLatch.value === 'ROUND_HISTORY') {
    return <MainRoundHistoryPanel demoMode={demoMode} exiting={panelLatch.isExiting} />;
  }
  if (panelLatch.value === 'TEAM_SCOREBOARD') {
    return (
      <MainTeamScoreboardPanel
        demoMode={demoMode}
        leftPlayers={leftPlayers}
        rightPlayers={rightPlayers}
        exiting={panelLatch.isExiting}
      />
    );
  }
  if (panelLatch.value === 'TOP_OF_SCOREBOARD') {
    return (
      <MainTopOfScoreboardPanel
        demoMode={demoMode}
        leftPlayers={leftPlayers}
        rightPlayers={rightPlayers}
        exiting={panelLatch.isExiting}
      />
    );
  }
  return null;
};
