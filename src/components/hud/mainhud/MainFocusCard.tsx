import React, { useEffect, useRef, useState } from 'react';
import { useStageX } from '../../../context/StageXContext';
import type { NormalizedPlayer } from '../../../utils/gsiDataHandler';
import { computeFlashOpacity } from '../../../utils/stagexLogic';
import {
  resolvePlayerUtilityLoadout,
  resolvePlayerZeusState,
  resolveSidebarGrenadeActiveState,
} from '../../../utils/sidebarWeapons';
import { resolveVpkIconFilename } from '../../../utils/vpkIcons';
import { getLogoColorFilter } from '../../../utils/logoColorMode';
import { HudSvgMaskIcon } from '../../shared/KdaBroadcastIcons';
import { UploadedWeaponIcon } from '../../shared/UploadedWeaponIcon';
import { HudComponentAnchor } from '../HudComponentAnchor';
import { VdoNinjaCamFrame } from '../VdoNinjaCamFrame';
import {
  MAINHUD_COLORS,
  MAINHUD_GEOMETRY,
  MAINHUD_TEXT_STYLE,
  resolveSideHex,
} from './palette';
import { usePresenceLatch } from './usePresenceLatch';

export interface MainFocusCardProps {
  player: NormalizedPlayer | null;
  allPlayers: NormalizedPlayer[];
  isFreezetime: boolean;
  embedded: boolean;
  bottomOffsetPx?: number;
}

const NO_AMMO_KEYS = new Set([
  'knife',
  'knife_t',
  'ctdefaultknife',
  'bayonet',
  'hegrenade',
  'smokegrenade',
  'flashbang',
  'molotov',
  'incendiarygrenade',
  'decoy',
  'c4',
  'planted_c4',
  'taser',
  'zeusx27',
]);

export const MainFocusCard: React.FC<MainFocusCardProps> = React.memo(({
  player,
  allPlayers,
  isFreezetime,
  embedded,
  bottomOffsetPx = MAINHUD_GEOMETRY.focusBottom,
}) => {
  const { normalizedHud, overlayFlags } = useStageX();
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isVdoCamActive, setIsVdoCamActive] = useState(false);
  const prevSteamIdRef = useRef<string | null>(player?.steamId64 ?? null);
  const [hasSwappedPlayer, setHasSwappedPlayer] = useState(false);

  const showFocusedCard = (overlayFlags.showFocusedPlayer ?? true) !== false;
  const focusLatch = usePresenceLatch<NormalizedPlayer>(
    showFocusedCard && player && !isFreezetime ? player : null,
    200,
  );
  const activePlayer = focusLatch.value;

  useEffect(() => {
    setAvatarFailed(false);
  }, [activePlayer?.avatarUrl]);

  useEffect(() => {
    const nextId = activePlayer?.steamId64 ?? null;
    if (prevSteamIdRef.current !== null && nextId !== null && prevSteamIdRef.current !== nextId) {
      setHasSwappedPlayer(true);
    }
    prevSteamIdRef.current = nextId;
  }, [activePlayer?.steamId64]);

  if (!focusLatch.mounted || !activePlayer) {
    return null;
  }

  const renderPlayer = activePlayer;
  const isCt = renderPlayer.teamSide === 'CT';
  const sideColor = resolveSideHex(renderPlayer.teamSide);
  const cleanWeapon = resolveVpkIconFilename(renderPlayer.activeWeapon);
  const showAmmo =
    !NO_AMMO_KEYS.has(cleanWeapon) &&
    !cleanWeapon.includes('knife') &&
    !cleanWeapon.includes('grenade');

  const zeusState = resolvePlayerZeusState(renderPlayer.weapons, renderPlayer.activeWeapon);
  const hasObjective = isCt ? renderPlayer.hasDefuseKit : renderPlayer.hasBomb;
  const utilityLoadout = resolvePlayerUtilityLoadout(renderPlayer.utility, renderPlayer.weapons);
  const grenadeActive = resolveSidebarGrenadeActiveState(renderPlayer.activeWeapon);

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

  const flashOpacity = renderPlayer.isAlive ? computeFlashOpacity(renderPlayer.flashed ?? 0) : 0;
  const barHeight =
    MAINHUD_GEOMETRY.focusWingTopHeight + MAINHUD_GEOMETRY.focusWingBottomHeight;
  const containerHeight = isVdoCamActive
    ? MAINHUD_GEOMETRY.focusCamHeight
    : MAINHUD_GEOMETRY.focusNoCamHeight;

  return (
    <HudComponentAnchor anchor="bottom-center" zIndex={30}>
      <div
        data-testid="mainhud-focuscard"
        data-focused-steamid={renderPlayer.steamId64}
        data-cam-mode={isVdoCamActive ? 'cam' : 'nocam-fallback'}
        data-phase={focusLatch.isExiting ? 'exit' : 'enter'}
        style={{
          ...MAINHUD_TEXT_STYLE,
          bottom: `${bottomOffsetPx}px`,
          width: `${MAINHUD_GEOMETRY.focusWidth}px`,
          height: `${containerHeight}px`,
        }}
        className={`mainhud-contain pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 select-none ${
          focusLatch.isExiting ? 'animate-mainhud-focus-exit' : 'animate-mainhud-focus-enter'
        }`}
      >
        {/* Bottom Horizontal Wing Bar — seamless 315+315 in no-cam fallback, split 214 + gap + 214 when live cam is active */}
        <div
          style={{ height: `${barHeight}px` }}
          className="absolute right-0 bottom-0 left-0 flex items-end"
        >
          {/* Left Wing */}
          <div
            style={{
              width: `${isVdoCamActive ? MAINHUD_GEOMETRY.focusWingWidth : MAINHUD_GEOMETRY.focusNoCamWingWidth}px`,
            }}
            className="flex shrink-0 flex-col overflow-hidden rounded-l-[10px]"
          >
            <div
              style={{
                height: `${MAINHUD_GEOMETRY.focusWingTopHeight}px`,
                backgroundColor: MAINHUD_COLORS.surface,
              }}
              className="flex w-full items-center justify-center pr-[12px] pl-[16px]"
            >
              <span
                key={renderPlayer.steamId64}
                data-testid="mainhud-focus-alias"
                style={{
                  ...MAINHUD_TEXT_STYLE,
                  fontSize: '21px',
                  lineHeight: 1,
                  paddingRight: isVdoCamActive ? '0px' : '111px',
                }}
                className={`truncate font-extrabold text-white ${
                  hasSwappedPlayer ? 'animate-mainhud-focus-swap' : ''
                }`}
              >
                {renderPlayer.alias}
              </span>
            </div>
            <div
              style={{
                height: `${MAINHUD_GEOMETRY.focusWingBottomHeight}px`,
                backgroundColor: sideColor,
                transition: 'background-color 220ms ease',
              }}
              className="flex w-full items-center justify-center gap-[6px] pr-[12px] pl-[16px]"
            >
              <div
                style={{ paddingRight: isVdoCamActive ? '0px' : '111px' }}
                className="flex items-center gap-[6px]"
              >
                {hasObjective && (
                  <UploadedWeaponIcon
                    weaponKey={isCt ? 'defusekit' : 'c4'}
                    isActive
                    tintColor={MAINHUD_COLORS.white}
                    style={{ height: '18px', width: '18px' }}
                  />
                )}
                {utilities.map((u) => (
                  <div key={u.key} className="flex h-[19px] w-[15px] shrink-0 items-center justify-center">
                    <UploadedWeaponIcon
                      weaponKey={u.weapon}
                      isActive
                      style={{
                        maxHeight: '19px',
                        maxWidth: '15px',
                        height: '18px',
                        width: 'auto',
                        objectFit: 'contain',
                        display: 'block',
                        opacity: u.active ? 1 : 0.85,
                      }}
                    />
                  </div>
                ))}
                {zeusState.hasZeus && (
                  <UploadedWeaponIcon
                    weaponKey="zeusx27"
                    isActive={zeusState.isZeusActive}
                    tintColor={MAINHUD_COLORS.white}
                    style={{
                      height: '18px',
                      width: 'auto',
                      maxWidth: '20px',
                      opacity: zeusState.isZeusActive ? 1 : 0.82,
                    }}
                  />
                )}
              </div>
            </div>
          </div>

          {isVdoCamActive && (
            <div
              style={{ width: `${MAINHUD_GEOMETRY.focusCamWidth}px` }}
              className="h-full shrink-0"
              aria-hidden="true"
            />
          )}

          {/* Right Wing */}
          <div
            style={{
              width: `${isVdoCamActive ? MAINHUD_GEOMETRY.focusWingWidth : MAINHUD_GEOMETRY.focusNoCamWingWidth}px`,
            }}
            className="flex shrink-0 flex-col overflow-hidden rounded-r-[10px]"
          >
            <div
              style={{
                height: `${MAINHUD_GEOMETRY.focusWingTopHeight}px`,
                backgroundColor: MAINHUD_COLORS.surface,
                paddingLeft: isVdoCamActive ? '25px' : '126px',
              }}
              className="relative flex w-full items-center justify-start gap-[22px] pr-[14px]"
            >
              {/* Exact #heathcross (15x15 at x=1086) from focuscard-nocamfallback.svg */}
              <svg width="15" height="15" viewBox="0 0 15 15" fill="none" className="shrink-0" aria-hidden="true">
                <rect x="6" y="0" width="3" height="15" fill="#FFFFFF" />
                <rect x="0" y="6" width="15" height="3" fill="#FFFFFF" />
              </svg>
              <span
                data-testid="mainhud-focus-hp"
                style={{
                  ...MAINHUD_TEXT_STYLE,
                  fontSize: '21px',
                  lineHeight: 1,
                }}
                className="min-w-[40px] font-extrabold text-white"
              >
                {renderPlayer.isAlive ? renderPlayer.hp : 0}
              </span>
              {renderPlayer.isAlive && renderPlayer.armor > 0 && (
                <div
                  style={{ left: isVdoCamActive ? '120px' : '221px' }}
                  className="absolute flex items-center"
                >
                  <HudSvgMaskIcon
                    src={renderPlayer.helmet ? '/icons/kevlar-helmet.svg' : '/icons/kevlar.svg'}
                    color={MAINHUD_COLORS.white}
                    widthPx={16}
                    heightPx={17}
                  />
                </div>
              )}
            </div>
            <div
              style={{
                height: `${MAINHUD_GEOMETRY.focusWingBottomHeight}px`,
                backgroundColor: sideColor,
                transition: 'background-color 220ms ease',
                paddingLeft: isVdoCamActive ? '26px' : '127px',
              }}
              className="flex w-full items-center justify-start pr-[14px]"
            >
              {showAmmo && (
                <div data-testid="mainhud-focus-ammo" className="flex items-center gap-[21px]">
                  {/* Exact #bulletsvg (14x16) from focuscard-nocamfallback.svg */}
                  <svg width="14" height="16" viewBox="0 0 14 16" fill="none" className="shrink-0" aria-hidden="true">
                    <rect x="0" y="14" width="6" height="2" fill="#FFFFFF" />
                    <rect x="8" y="14" width="6" height="2" fill="#FFFFFF" />
                    <rect x="0" y="5" width="6" height="8" fill="#FFFFFF" />
                    <rect x="8" y="5" width="6" height="8" fill="#FFFFFF" />
                    <path d="M3 0L6 5H0L3 0Z" fill="#FFFFFF" />
                    <path d="M11 0L14 5H8L11 0Z" fill="#FFFFFF" />
                  </svg>
                  <span
                    style={{
                      ...MAINHUD_TEXT_STYLE,
                      fontSize: '21px',
                      lineHeight: 1,
                    }}
                    className="font-extrabold text-white"
                  >
                    {renderPlayer.ammoClip}/{renderPlayer.ammoReserve}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Hidden mount / active framed VDO.Ninja cam box */}
        <div
          data-testid="mainhud-focus-cam"
          style={
            isVdoCamActive
              ? {
                  left: `${MAINHUD_GEOMETRY.focusWingWidth}px`,
                  bottom: 0,
                  width: `${MAINHUD_GEOMETRY.focusCamWidth}px`,
                  height: `${MAINHUD_GEOMETRY.focusCamHeight}px`,
                  borderWidth: `${MAINHUD_GEOMETRY.focusCamBorder}px`,
                  borderStyle: 'solid',
                  borderColor: sideColor,
                  backgroundColor: '#1B162A',
                  transition: 'border-color 220ms ease',
                }
              : {
                  left: '204px',
                  bottom: 0,
                  width: `${MAINHUD_GEOMETRY.focusNoCamPortraitWidth}px`,
                  height: `${MAINHUD_GEOMETRY.focusNoCamPortraitHeight}px`,
                  backgroundColor: 'transparent',
                }
          }
          className={`pointer-events-none absolute z-10 box-border shrink-0 overflow-hidden ${
            isVdoCamActive ? 'rounded-t-[10px]' : ''
          }`}
        >
          <VdoNinjaCamFrame
            players={allPlayers.length > 0 ? allPlayers : normalizedHud.players1To10}
            focusedPlayer={renderPlayer}
            isCardVisible
            embedded={embedded}
            suppressCamFrame={!isVdoCamActive}
            onCamActiveChange={setIsVdoCamActive}
          />

          {/* focuscard-nocamfallback.svg cutout portrait rising above the solid wing bar */}
          {!isVdoCamActive && renderPlayer.avatarUrl && !avatarFailed ? (
            <img
              key={renderPlayer.steamId64}
              src={renderPlayer.avatarUrl}
              alt={renderPlayer.alias}
              onError={() => setAvatarFailed(true)}
              style={{
                filter: renderPlayer.isAlive ? 'none' : 'grayscale(1) brightness(0.75)',
              }}
              className={`h-full w-full bg-transparent object-contain object-bottom ${
                hasSwappedPlayer ? 'animate-mainhud-focus-swap' : ''
              }`}
            />
          ) : !isVdoCamActive ? (() => {
            const fallbackMode = overlayFlags.focusedPlaceholderFallback ?? 'SILHOUETTE';
            if (fallbackMode === 'TRANSPARENT') return null;
            const teamMeta =
              normalizedHud.leftTeam.side === renderPlayer.teamSide
                ? normalizedHud.leftTeam.meta
                : normalizedHud.rightTeam.meta;
            if (fallbackMode === 'TEAM_LOGO' && teamMeta?.logoUrl) {
              const logoFilter = getLogoColorFilter(teamMeta.logoColorMode);
              return (
                <div className="flex h-full w-full items-center justify-center pb-[56px]">
                  <img
                    src={teamMeta.logoUrl}
                    alt={teamMeta.shortName || renderPlayer.alias}
                    style={logoFilter ? { filter: logoFilter } : undefined}
                    className="h-[92px] w-[92px] bg-transparent object-contain opacity-90"
                  />
                </div>
              );
            }
            return (
              <div className="flex h-full w-full items-end justify-center pb-[12px]">
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  className="h-[155px] w-[155px] text-white/25"
                >
                  <path d="M12 12a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5Zm0 2c-3.87 0-7 2.24-7 5v1.25c0 .41.34.75.75.75h12.5c.41 0 .75-.34.75-.75V19c0-2.76-3.13-5-7-5Z" />
                </svg>
              </div>
            );
          })() : null}

          {flashOpacity > 0 && isVdoCamActive && (
            <div
              style={{ opacity: flashOpacity }}
              className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-white/95"
            >
              <img src="/icons/flashbang_assist.svg" alt="Blinded" className="h-9 w-9 brightness-0" />
            </div>
          )}
        </div>
      </div>
    </HudComponentAnchor>
  );
});
MainFocusCard.displayName = 'MainFocusCard';
