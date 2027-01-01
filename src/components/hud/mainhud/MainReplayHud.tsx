import React from 'react';
import type { TeamSide } from '../../../types/stagex';
import type { NormalizedPlayer } from '../../../utils/gsiDataHandler';
import { PlayerAvatar } from '../../shared/PlayerAvatar';
import { HudComponentAnchor } from '../HudComponentAnchor';
import {
  MAINHUD_COLORS,
  MAINHUD_GEOMETRY,
  MAINHUD_REPLAY_FONT_FAMILY,
  MAINHUD_REPLAY_GEOMETRY,
  MAINHUD_TEXT_STYLE,
} from './palette';

/**
 * Top-left REPLAY badge matching svg/newreplay.svg:
 * outer box 243x47 at (35, 29), rx=10, fill=#211739, stroke=3px solid #FC365B,
 * centered "REPLAY" in Radiona Black Italic (#FC365B).
 */
export const MainReplayBadge: React.FC = () => {
  return (
    <HudComponentAnchor anchor="top-left" zIndex={30}>
      <div
        data-testid="mainhud-replay-badge"
        style={{
          left: `${MAINHUD_REPLAY_GEOMETRY.badgeLeft}px`,
          top: `${MAINHUD_REPLAY_GEOMETRY.badgeTop}px`,
          width: `${MAINHUD_REPLAY_GEOMETRY.badgeWidth}px`,
          height: `${MAINHUD_REPLAY_GEOMETRY.badgeHeight}px`,
          borderRadius: `${MAINHUD_REPLAY_GEOMETRY.badgeRadius}px`,
          backgroundColor: MAINHUD_COLORS.surface,
          border: `${MAINHUD_REPLAY_GEOMETRY.badgeBorderWidth}px solid ${MAINHUD_COLORS.t}`,
          boxSizing: 'border-box',
        }}
        className="mainhud-contain-strict pointer-events-none absolute z-30 flex items-center justify-center select-none animate-mainhud-label-in"
      >
        <span
          data-testid="mainhud-replay-badge-label"
          style={{
            fontFamily: MAINHUD_REPLAY_FONT_FAMILY,
            fontWeight: 900,
            fontStyle: 'italic',
            fontSize: '30px',
            lineHeight: 1,
            letterSpacing: '0.01em',
            color: MAINHUD_COLORS.t,
            transform: 'translateX(-1px)',
          }}
          className="uppercase"
        >
          REPLAY
        </span>
      </div>
    </HudComponentAnchor>
  );
};

export interface MainReplayAliveStripProps {
  players: NormalizedPlayer[];
  side: TeamSide;
  align: 'left' | 'right';
  focusedSteamId?: string | null;
  onSelectPlayer: (steamId64: string) => void;
}

/**
 * Bottom alive-player strip matching svg/newreplay.svg (y=961..1077, bottom=3px):
 * - Innermost 114x116 count tile with bold white alive count (proportional numerals).
 * - 5px gap, then 110x116 headshot tiles spaced 9px apart extending outward.
 * - Spectated/focused player tile lights up in bright side color (#4A7FFC / #FC365B).
 */
export const MainReplayAliveStrip: React.FC<MainReplayAliveStripProps> = ({
  players,
  side,
  align,
  focusedSteamId,
  onSelectPlayer,
}) => {
  const isLeft = align === 'left';
  const isCt = side === 'CT';
  const alivePlayers = players.filter((p) => p.isAlive).slice(0, 5);
  const aliveCount = alivePlayers.length;

  const countTileBg = isCt ? MAINHUD_COLORS.replayCtTileGradient : MAINHUD_COLORS.t;
  const tileInactiveBg = isCt
    ? MAINHUD_COLORS.replayCtTileGradient
    : MAINHUD_COLORS.replayTTileBg;
  const tileActiveBg = isCt ? MAINHUD_COLORS.ct : MAINHUD_COLORS.t;

  const centerOffsetPx = isLeft
    ? MAINHUD_REPLAY_GEOMETRY.stripCenterOffsetLeft
    : MAINHUD_REPLAY_GEOMETRY.stripCenterOffsetRight;

  return (
    <HudComponentAnchor anchor="bottom-center" zIndex={25}>
      <div
        data-testid={`mainhud-replay-strip-${align}`}
        data-side={side}
        data-alive-count={aliveCount}
        style={{
          bottom: `${MAINHUD_REPLAY_GEOMETRY.stripBottom}px`,
          height: `${MAINHUD_REPLAY_GEOMETRY.stripHeight}px`,
          ...(isLeft
            ? { right: `calc(50% + ${centerOffsetPx}px)` }
            : { left: `calc(50% + ${centerOffsetPx}px)` }),
        }}
        className={`mainhud-contain animate-mainhud-focus-enter pointer-events-none absolute z-25 flex items-end select-none ${
          isLeft ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {/* Innermost Alive Count Tile (114x116, rx=10) */}
        <div
          data-testid={`mainhud-replay-count-${align}`}
          style={{
            ...MAINHUD_TEXT_STYLE,
            width: `${MAINHUD_REPLAY_GEOMETRY.countTileWidth}px`,
            height: `${MAINHUD_REPLAY_GEOMETRY.stripHeight}px`,
            borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
            background: countTileBg,
            ...(isLeft
              ? { marginLeft: 0 }
              : { marginRight: 0 }),
          }}
          className="flex shrink-0 items-center justify-center"
        >
          <span
            style={{
              ...MAINHUD_TEXT_STYLE,
              fontSize: '66px',
              fontWeight: 800,
              lineHeight: 1,
              color: MAINHUD_COLORS.white,
            }}
          >
            {aliveCount}
          </span>
        </div>

        {/* Alive Player Headshot Tiles (110x116, rx=10, 5px inner gap, 9px between tiles) */}
        {alivePlayers.length > 0 && (
          <div
            style={{
              gap: `${MAINHUD_REPLAY_GEOMETRY.avatarGap}px`,
              ...(isLeft
                ? { marginRight: `${MAINHUD_REPLAY_GEOMETRY.countToAvatarGap}px` }
                : { marginLeft: `${MAINHUD_REPLAY_GEOMETRY.countToAvatarGap}px` }),
            }}
            className={`flex shrink-0 items-end ${
              isLeft ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            {alivePlayers.map((player) => {
              const isActive =
                player.isSpectated ||
                (Boolean(focusedSteamId) && player.steamId64 === focusedSteamId);
              return (
                <button
                  key={player.steamId64}
                  type="button"
                  onClick={() => onSelectPlayer(player.steamId64)}
                  data-testid={`mainhud-replay-player-${player.steamId64}`}
                  data-focused={String(isActive)}
                  title={player.alias}
                  style={{
                    width: `${MAINHUD_REPLAY_GEOMETRY.avatarTileWidth}px`,
                    height: `${MAINHUD_REPLAY_GEOMETRY.stripHeight}px`,
                    borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
                    background: isActive ? tileActiveBg : tileInactiveBg,
                    transition: 'background 200ms ease, opacity 200ms ease',
                  }}
                  className="pointer-events-auto relative shrink-0 overflow-hidden cursor-pointer"
                >
                  <PlayerAvatar
                    avatarUrl={player.avatarUrl}
                    alt={player.alias}
                    className="h-full w-full bg-transparent"
                    iconClassName="h-[68%] w-[68%] text-white/35"
                    cropMode="headshot"
                    cropWidthPx={MAINHUD_REPLAY_GEOMETRY.avatarTileWidth}
                    cropHeightPx={MAINHUD_REPLAY_GEOMETRY.stripHeight}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </HudComponentAnchor>
  );
};
