import React, { useEffect, useRef, useState } from 'react';
import type { TeamSide } from '../../../types/stagex';
import type { NormalizedPlayer } from '../../../utils/gsiDataHandler';
import {
  resolvePlayerUtilityLoadout,
  resolveSidebarGrenadeActiveState,
  resolveSidebarWeaponSlots,
} from '../../../utils/sidebarWeapons';
import { computeFlashOpacity } from '../../../utils/stagexLogic';
import {
  DeathsEliminationIcon,
  HudSvgMaskIcon,
  KillsReticleIcon,
} from '../../shared/KdaBroadcastIcons';
import { PlayerAvatar } from '../../shared/PlayerAvatar';
import { UploadedWeaponIcon } from '../../shared/UploadedWeaponIcon';
import { HudComponentAnchor } from '../HudComponentAnchor';
import {
  MAINHUD_COLORS,
  MAINHUD_GEOMETRY,
  MAINHUD_TEXT_STYLE,
  resolveSideHex,
} from './palette';

export interface MainPlayerRailProps {
  players: NormalizedPlayer[];
  side: TeamSide;
  align: 'left' | 'right';
  isFreezetime: boolean;
  highlightMode?: boolean;
  onSelectPlayer: (steamId64: string) => void;
}

const HP_GHOST_TRANSITION = 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1) 700ms';
const DAMAGE_FLASH_DURATION_MS = 1400;

const MainPlayerCard: React.FC<{
  player: NormalizedPlayer;
  side: TeamSide;
  align: 'left' | 'right';
  isFreezetime: boolean;
  highlightMode: boolean;
  onSelect: () => void;
}> = ({ player, side, align, isFreezetime, highlightMode, onSelect }) => {
  const isLeft = align === 'left';
  const isCt = side === 'CT';
  const sideColor = resolveSideHex(side);
  const hpPercent = player.isAlive ? Math.max(0, Math.min(100, player.hp)) : 0;

  const prevHpRef = useRef(hpPercent);
  const [ghostHp, setGhostHp] = useState(hpPercent);
  const [recentDamage, setRecentDamage] = useState(0);
  const damageResetTimerRef = useRef<number | null>(null);
  const ghostResetTimerRef = useRef<number | null>(null);
  const isHpIncreasing = hpPercent > prevHpRef.current;

  useEffect(() => {
    const prevHp = prevHpRef.current;
    prevHpRef.current = hpPercent;

    if (isFreezetime || !player.isAlive) {
      setGhostHp(hpPercent);
      setRecentDamage(0);
      if (damageResetTimerRef.current !== null) {
        window.clearTimeout(damageResetTimerRef.current);
        damageResetTimerRef.current = null;
      }
      if (ghostResetTimerRef.current !== null) {
        window.clearTimeout(ghostResetTimerRef.current);
        ghostResetTimerRef.current = null;
      }
      return;
    }

    if (hpPercent < prevHp) {
      const lost = Math.round(prevHp - hpPercent);
      setRecentDamage((cur) => cur + lost);
      setGhostHp((cur) => Math.max(cur, prevHp));

      if (damageResetTimerRef.current !== null) {
        window.clearTimeout(damageResetTimerRef.current);
      }
      damageResetTimerRef.current = window.setTimeout(() => {
        setRecentDamage(0);
        damageResetTimerRef.current = null;
      }, DAMAGE_FLASH_DURATION_MS);

      if (ghostResetTimerRef.current !== null) {
        window.clearTimeout(ghostResetTimerRef.current);
      }
      ghostResetTimerRef.current = window.setTimeout(() => {
        setGhostHp(hpPercent);
        ghostResetTimerRef.current = null;
      }, 1050);
    } else if (hpPercent > prevHp) {
      setGhostHp(hpPercent);
    }
  }, [hpPercent, isFreezetime, player.isAlive]);

  useEffect(() => {
    return () => {
      if (damageResetTimerRef.current !== null) {
        window.clearTimeout(damageResetTimerRef.current);
      }
      if (ghostResetTimerRef.current !== null) {
        window.clearTimeout(ghostResetTimerRef.current);
      }
    };
  }, []);

  const flashOpacity = player.isAlive ? computeFlashOpacity(player.flashed ?? 0) : 0;
  const showDamageState = player.isAlive && recentDamage > 0;

  const { row1Weapon, row1Active } = resolveSidebarWeaponSlots(
    player.weapons,
    player.activeWeapon,
  );
  const utilityLoadout = resolvePlayerUtilityLoadout(player.utility, player.weapons);
  const grenadeActive = resolveSidebarGrenadeActiveState(player.activeWeapon);
  const hasObjective = (isCt && player.hasDefuseKit) || (!isCt && player.hasBomb);

  const utilities: Array<{
    key: string;
    weapon: 'incgrenade' | 'molotov' | 'smoke' | 'flash' | 'he' | 'decoy';
    active: boolean;
  }> = [];
  if (utilityLoadout.incgrenadeCount > 0) {
    utilities.push({ key: 'inc', weapon: 'incgrenade', active: grenadeActive.incgrenadeActive });
  }
  if (utilityLoadout.molotovCount > 0) {
    utilities.push({ key: 'mol', weapon: 'molotov', active: grenadeActive.molotovActive });
  }
  if (utilityLoadout.smokeCount > 0) {
    utilities.push({ key: 'smk', weapon: 'smoke', active: grenadeActive.smokeActive });
  }
  if (utilityLoadout.flashCount >= 1) {
    utilities.push({ key: 'fl1', weapon: 'flash', active: grenadeActive.flash1Active });
  }
  if (utilityLoadout.flashCount >= 2) {
    utilities.push({ key: 'fl2', weapon: 'flash', active: grenadeActive.flash2Active });
  }
  if (utilityLoadout.heCount > 0) {
    utilities.push({ key: 'he', weapon: 'he', active: grenadeActive.heActive });
  }
  if (utilityLoadout.decoyCount > 0) {
    utilities.push({ key: 'dec', weapon: 'decoy', active: grenadeActive.decoyActive });
  }

  const deadGradient = isLeft
    ? `linear-gradient(270deg, ${MAINHUD_COLORS.deadStripFade} 0%, ${MAINHUD_COLORS.deadStripEdge} 100%)`
    : `linear-gradient(90deg, ${MAINHUD_COLORS.deadStripFade} 0%, ${MAINHUD_COLORS.deadStripEdge} 100%)`;

  const cardWidth = player.isAlive
    ? MAINHUD_GEOMETRY.cardAliveWidth
    : MAINHUD_GEOMETRY.cardDeadWidth;

  const showArmorBadge = player.isAlive && player.armor > 0;

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={onSelect}
      data-testid={`player-card-${player.steamId64}`}
      data-alive={String(player.isAlive)}
      data-spectated={String(player.isSpectated)}
      data-flashed={String(flashOpacity > 0)}
      data-taking-damage={String(showDamageState)}
      style={{
        ...MAINHUD_TEXT_STYLE,
        width: `${cardWidth}px`,
        height: `${MAINHUD_GEOMETRY.cardHeight}px`,
        backgroundColor: MAINHUD_COLORS.surface,
        borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
        opacity: player.isAlive ? 1 : 0.7,
        outline: player.isSpectated && player.isAlive ? `2px solid ${MAINHUD_COLORS.white}` : 'none',
        outlineOffset: '1px',
        transition: 'width 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease',
      }}
      className="pointer-events-auto relative shrink-0 overflow-hidden text-left select-none"
    >
      {/* Top 24px HP / Dead header strip */}
      <div
        style={{ height: `${MAINHUD_GEOMETRY.cardTopStripHeight}px` }}
        className="pointer-events-none absolute top-0 right-0 left-0 overflow-hidden rounded-t-[10px]"
      >
        {player.isAlive ? (
          <>
            <div
              data-testid={`player-hp-ghost-${player.steamId64}`}
              style={{
                backgroundColor: MAINHUD_COLORS.hpLoss,
                transform: `scaleX(${Math.max(hpPercent, ghostHp) / 100})`,
                transformOrigin: isLeft ? 'left center' : 'right center',
                opacity: isHpIncreasing || isFreezetime ? 0 : 1,
                transition: isHpIncreasing || isFreezetime ? 'none' : HP_GHOST_TRANSITION,
              }}
              className="absolute inset-0"
            />
            <div
              data-testid={`player-hp-bar-${player.steamId64}`}
              style={{
                backgroundColor: sideColor,
                transform: `scaleX(${hpPercent / 100})`,
                transformOrigin: isLeft ? 'left center' : 'right center',
                transition: isHpIncreasing
                  ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="absolute inset-0"
            />
          </>
        ) : (
          <div
            style={{
              width: '136px',
              background: deadGradient,
              ...(isLeft ? { left: 0 } : { right: 0 }),
            }}
            className="absolute top-0 bottom-0"
          />
        )}
      </div>

      {/* Player Avatar (81x83 at outer edge + 11px, top 2px) with flashed & taking-damage states */}
      <div
        style={{
          top: '2px',
          width: `${MAINHUD_GEOMETRY.cardAvatarWidth}px`,
          height: `${MAINHUD_GEOMETRY.cardAvatarHeight}px`,
          filter: player.isAlive ? 'none' : 'grayscale(1)',
          ...(isLeft ? { left: '11px' } : { right: '11px' }),
        }}
        className="pointer-events-none absolute z-10 overflow-hidden"
      >
        <PlayerAvatar
          avatarUrl={player.avatarUrl}
          alt={player.alias}
          className="h-full w-full bg-transparent"
          iconClassName="h-[72%] w-[72%] text-white/30"
          cropMode="headshot"
          cropWidthPx={MAINHUD_GEOMETRY.cardAvatarWidth}
          cropHeightPx={MAINHUD_GEOMETRY.cardAvatarHeight}
        />

        {/* #playeravatar(takingdamage) red tint + centered bold -XX */}
        {showDamageState && (
          <div
            data-testid={`player-damage-overlay-${player.steamId64}`}
            style={{ backgroundColor: MAINHUD_COLORS.damageOverlay }}
            className="absolute inset-0 z-10 flex items-center justify-center"
          >
            <span
              style={{
                ...MAINHUD_TEXT_STYLE,
                fontSize: '34px',
                fontWeight: 800,
                lineHeight: 1,
                textShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
              }}
              className="text-white"
            >
              -{recentDamage}
            </span>
          </div>
        )}

        {/* #playeravatar(flashed) bright white flash wash */}
        {flashOpacity > 0 && (
          <div
            data-testid={`player-flash-overlay-${player.steamId64}`}
            style={{
              backgroundColor: '#FFFFFF',
              opacity: Math.min(0.86, Math.max(0.28, flashOpacity * 0.9)),
            }}
            className="pointer-events-none absolute inset-0 z-20"
          />
        )}
      </div>

      {/* Name + HP inside top 24px strip */}
      <div
        style={{ height: `${MAINHUD_GEOMETRY.cardTopStripHeight}px` }}
        className="pointer-events-none absolute top-0 right-0 left-0 z-20"
      >
        <span
          style={{
            ...MAINHUD_TEXT_STYLE,
            top: 0,
            bottom: 0,
            maxWidth: player.isAlive ? '175px' : '118px',
            fontSize: '19px',
            lineHeight: 1,
            ...(isLeft ? { left: '105px' } : { right: '105px' }),
          }}
          className="absolute flex items-center truncate font-bold text-white"
        >
          {player.alias}
        </span>

        {player.isAlive && (
          <span
            data-testid={`player-hp-value-${player.steamId64}`}
            style={{
              ...MAINHUD_TEXT_STYLE,
              top: 0,
              bottom: 0,
              fontSize: '19px',
              lineHeight: 1,
              ...(isLeft ? { right: '19px' } : { left: '19px' }),
            }}
            className="absolute flex items-center font-bold text-white"
          >
            {player.hp}
          </span>
        )}
      </div>

      {/* Row 2: Money ($ 16000 in #4DCB82, hidden in Highlight HUD) + Round Kill Count */}
      {(!highlightMode || (player.roundKills ?? 0) > 0) && (
        <div
          style={{
            top: '36px',
            ...(isLeft ? { left: '105px' } : { right: '105px' }),
          }}
          className={`pointer-events-none absolute z-20 flex items-center gap-[10px] ${
            isLeft ? 'flex-row' : 'flex-row-reverse'
          }`}
        >
          {!highlightMode && (
            <span
              data-testid={`player-money-${player.steamId64}`}
              style={{
                ...MAINHUD_TEXT_STYLE,
                fontSize: '14px',
                lineHeight: 1,
                color: MAINHUD_COLORS.money,
              }}
              className="font-bold whitespace-nowrap"
            >
              $ {player.money}
            </span>
          )}
          {(player.roundKills ?? 0) > 0 && (
            <span
              data-testid={`player-round-kills-${player.steamId64}`}
              style={{
                ...MAINHUD_TEXT_STYLE,
                fontSize: '14px',
                lineHeight: 1,
                color: MAINHUD_COLORS.white,
              }}
              className={`inline-flex items-center gap-[3px] font-bold whitespace-nowrap ${
                isLeft ? 'flex-row' : 'flex-row-reverse'
              }`}
            >
              <KillsReticleIcon color={MAINHUD_COLORS.white} sizePx={13} />
              <span>{player.roundKills}</span>
            </span>
          )}
        </div>
      )}

      {/* Kills & Deaths — visible alive & dead */}
      <div
        style={{
          top: '61px',
          ...(isLeft ? { left: '105px' } : { right: '105px' }),
        }}
        className={`pointer-events-none absolute z-20 flex items-center gap-[18px] ${
          isLeft ? 'flex-row' : 'flex-row-reverse'
        }`}
      >
        <span
          className={`inline-flex items-center gap-[5px] ${
            isLeft ? 'flex-row' : 'flex-row-reverse'
          }`}
        >
          <KillsReticleIcon color={MAINHUD_COLORS.white} sizePx={16} />
          <span
            data-testid={`player-kills-${player.steamId64}`}
            style={{ ...MAINHUD_TEXT_STYLE, fontSize: '14px', lineHeight: 1 }}
            className="min-w-[18px] font-bold text-white"
          >
            {player.kills}
          </span>
        </span>
        <span
          className={`inline-flex items-center gap-[5px] ${
            isLeft ? 'flex-row' : 'flex-row-reverse'
          }`}
        >
          <DeathsEliminationIcon color={MAINHUD_COLORS.white} sizePx={15} />
          <span
            data-testid={`player-deaths-${player.steamId64}`}
            style={{ ...MAINHUD_TEXT_STYLE, fontSize: '14px', lineHeight: 1 }}
            className="min-w-[16px] font-bold text-white"
          >
            {player.deaths}
          </span>
        </span>
      </div>

      {/* Alive-only Primary Weapon (96x29) */}
      {player.isAlive && row1Weapon && (
        <div
          style={{
            top: '29px',
            width: '96px',
            height: '29px',
            ...(isLeft ? { right: '19px' } : { left: '19px' }),
          }}
          className={`pointer-events-none absolute z-20 flex items-center overflow-hidden ${
            isLeft ? 'justify-end' : 'justify-start'
          }`}
        >
          <UploadedWeaponIcon
            weaponKey={row1Weapon}
            isActive={row1Active}
            flipHorizontal={!isLeft}
            style={{
              maxWidth: '96px',
              maxHeight: '28px',
              width: 'auto',
              height: 'auto',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </div>
      )}

      {/* Alive-only Defuse Kit / C4 (15x18) */}
      {player.isAlive && hasObjective && (
        <div
          style={{
            top: '60px',
            width: '15px',
            height: '18px',
            ...(isLeft ? { left: '251px' } : { right: '251px' }),
          }}
          className="pointer-events-none absolute z-20 flex items-center justify-center"
        >
          <UploadedWeaponIcon
            weaponKey={isCt ? 'defusekit' : 'c4'}
            isActive
            tintColor={MAINHUD_COLORS.white}
            className="h-[17px] w-[15px]"
          />
        </div>
      )}

      {/* Alive-only Utility Row (61x18) */}
      {player.isAlive && utilities.length > 0 && (
        <div
          style={{
            top: '60px',
            width: '61px',
            height: '18px',
            ...(isLeft ? { right: '19px' } : { left: '19px' }),
          }}
          className={`pointer-events-none absolute z-20 flex items-center gap-[2px] ${
            isLeft ? 'flex-row justify-end' : 'flex-row-reverse justify-end'
          }`}
        >
          {utilities.slice(0, 4).map((u) => (
            <div key={u.key} className="flex h-[18px] w-[14px] shrink-0 items-center justify-center">
              <UploadedWeaponIcon
                weaponKey={u.weapon}
                isActive={u.active}
                style={{
                  maxWidth: '13px',
                  maxHeight: '17px',
                  width: 'auto',
                  height: 'auto',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            </div>
          ))}
        </div>
      )}
    </button>

      {showArmorBadge && (
        <div
          data-testid={`player-armor-${player.steamId64}`}
          data-armor-kind={player.helmet ? 'helmet' : 'kevlar'}
          style={{
            top: 0,
            width: `${MAINHUD_GEOMETRY.cardTopStripHeight}px`,
            height: `${MAINHUD_GEOMETRY.cardTopStripHeight}px`,
            borderRadius: `${MAINHUD_GEOMETRY.sideBadgeRadius}px`,
            backgroundColor: MAINHUD_COLORS.surface,
            ...(isLeft
              ? { left: `${cardWidth + 5}px` }
              : { right: `${cardWidth + 5}px` }),
          }}
          className="pointer-events-none absolute z-20 flex items-center justify-center"
        >
          <HudSvgMaskIcon
            src={player.helmet ? '/icons/kevlar-helmet.svg' : '/icons/kevlar.svg'}
            color={MAINHUD_COLORS.white}
            widthPx={13}
            heightPx={15}
          />
        </div>
      )}
    </div>
  );
};

export const MainPlayerRail: React.FC<MainPlayerRailProps> = ({
  players,
  side,
  align,
  isFreezetime,
  highlightMode = false,
  onSelectPlayer,
}) => {
  const isLeft = align === 'left';

  return (
    <HudComponentAnchor anchor={isLeft ? 'bottom-left' : 'bottom-right'} zIndex={20}>
      <div
        data-testid={`mainhud-rail-${align}`}
        style={{
          bottom: `${MAINHUD_GEOMETRY.railBottom}px`,
          gap: `${MAINHUD_GEOMETRY.cardGap}px`,
          ...(isLeft
            ? { left: `${MAINHUD_GEOMETRY.railEdgeX}px` }
            : { right: `${MAINHUD_GEOMETRY.railEdgeX}px` }),
        }}
        className={`pointer-events-none absolute z-20 flex flex-col ${
          isLeft ? 'items-start' : 'items-end'
        }`}
      >
        {players.slice(0, 5).map((player) => (
          <MainPlayerCard
            key={player.steamId64}
            player={player}
            side={side}
            align={align}
            isFreezetime={isFreezetime}
            highlightMode={highlightMode}
            onSelect={() => onSelectPlayer(player.steamId64)}
          />
        ))}
      </div>
    </HudComponentAnchor>
  );
};
