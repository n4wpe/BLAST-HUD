import React, { useEffect, useMemo, useState } from 'react';
import { useStageX } from '../../../context/StageXContext';
import type { KillfeedEvent } from '../../../types/stagex';
import { HudSvgMaskIcon } from '../../shared/KdaBroadcastIcons';
import { UploadedWeaponIcon } from '../../shared/UploadedWeaponIcon';
import { HudComponentAnchor } from '../HudComponentAnchor';
import {
  MAINHUD_COLORS,
  MAINHUD_GEOMETRY,
  MAINHUD_TEXT_STYLE,
  resolveSideHex,
} from './palette';

const MAX_VISIBLE_ROWS = 5;
const KILLFEED_EXIT_MS = 200;
const KILLFEED_TEXT_SHADOW = '0 4px 4px rgba(0, 0, 0, 0.25)';

const KillfeedRow: React.FC<{
  event: KillfeedEvent;
  isExiting: boolean;
  showTeamTags: boolean;
  ctTag: string;
  tTag: string;
}> = React.memo(({ event, isExiting, showTeamTags, ctTag, tTag }) => {
  const isSuicide = Boolean(event.isSuicide || !event.killer);
  const killerColor = event.killer ? resolveSideHex(event.killer.side) : MAINHUD_COLORS.white;
  const victimColor = resolveSideHex(event.victim.side);
  const assisterColor = event.assister ? resolveSideHex(event.assister.side) : MAINHUD_COLORS.white;

  const resolveTag = (side: 'CT' | 'T' | null | undefined, name: string): string => {
    if (!showTeamTags) return '';
    const tag = side === 'CT' ? ctTag : side === 'T' ? tTag : '';
    if (!tag) return '';
    if (name.toUpperCase().startsWith(`${tag.toUpperCase()} `)) return '';
    return tag;
  };
  const killerTag = event.killer ? resolveTag(event.killer.side, event.killer.name) : '';
  const assisterTag = event.assister ? resolveTag(event.assister.side, event.assister.name) : '';
  const victimTag = resolveTag(event.victim.side, event.victim.name);

  return (
      <div
        data-testid={`mainhud-killfeed-row-${event.id}`}
        data-phase={isExiting ? 'exit' : 'enter'}
        style={{
          ...MAINHUD_TEXT_STYLE,
          height: `${MAINHUD_GEOMETRY.killfeedRowHeight}px`,
          borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
          backgroundColor: MAINHUD_COLORS.killfeedSurface,
          paddingLeft: `${MAINHUD_GEOMETRY.killfeedPaddingX}px`,
          paddingRight: `${MAINHUD_GEOMETRY.killfeedPaddingX}px`,
          gap: '10px',
        }}
        className={`flex w-fit shrink-0 items-center whitespace-nowrap select-none ${
          isExiting ? 'animate-mainhud-killfeed-exit' : 'animate-mainhud-killfeed-in'
        }`}
      >
      {!isSuicide && event.killer && (
        <span className="inline-flex items-center gap-[5px]">
          {event.attackerBlind && (
            <HudSvgMaskIcon
              src="/icons/blind_kill.svg"
              color={MAINHUD_COLORS.white}
              widthPx={16}
              heightPx={16}
            />
          )}
          <span
            data-testid="mainhud-killfeed-killer"
            style={{
              fontSize: '20px',
              fontWeight: 800,
              lineHeight: 1,
              color: killerColor,
              textShadow: KILLFEED_TEXT_SHADOW,
            }}
          >
            {killerTag ? <span className="mr-[5px] text-white/75">{killerTag}</span> : null}
            {event.killer.name}
          </span>
          {event.assister && (
            <>
              <span
                style={{ fontSize: '18px', fontWeight: 800, lineHeight: 1, color: 'rgba(255,255,255,0.65)' }}
              >
                +
              </span>
              {event.flashAssist && (
                <HudSvgMaskIcon
                  src="/icons/flashbang_assist.svg"
                  color={MAINHUD_COLORS.white}
                  widthPx={15}
                  heightPx={15}
                />
              )}
              <span
                data-testid="mainhud-killfeed-assister"
                style={{
                  fontSize: '20px',
                  fontWeight: 800,
                  lineHeight: 1,
                  color: assisterColor,
                  textShadow: KILLFEED_TEXT_SHADOW,
                }}
              >
                {assisterTag ? <span className="mr-[5px] text-white/75">{assisterTag}</span> : null}
                {event.assister.name}
              </span>
            </>
          )}
        </span>
      )}

      {/* Weapon / modifier boundary (h=23px per MAINHUD-withkillfeed.svg) */}
      <span
        style={{ height: `${MAINHUD_GEOMETRY.killfeedIconHeight}px` }}
        className="inline-flex shrink-0 items-center gap-[5px]"
      >
        {event.attackerInAir && (
          <HudSvgMaskIcon
            src="/icons/inairkill.svg"
            color={MAINHUD_COLORS.white}
            widthPx={15}
            heightPx={16}
          />
        )}
        {isSuicide ? (
          <HudSvgMaskIcon
            src="/icons/icon_suicide.svg"
            color={MAINHUD_COLORS.white}
            widthPx={20}
            heightPx={20}
          />
        ) : (
          <UploadedWeaponIcon
            weaponKey={event.weapon}
            isActive
            tintColor={MAINHUD_COLORS.white}
            style={{
              maxHeight: `${MAINHUD_GEOMETRY.killfeedIconHeight}px`,
              maxWidth: '72px',
              width: 'auto',
              height: `${MAINHUD_GEOMETRY.killfeedIconHeight}px`,
              objectFit: 'contain',
              display: 'block',
            }}
          />
        )}
        {event.noScope && (
          <HudSvgMaskIcon
            src="/icons/noscope.svg"
            color={MAINHUD_COLORS.white}
            widthPx={16}
            heightPx={16}
          />
        )}
        {event.throughSmoke && (
          <HudSvgMaskIcon
            src="/icons/smoke_kill.svg"
            color={MAINHUD_COLORS.white}
            widthPx={17}
            heightPx={17}
          />
        )}
        {event.wallbang && (
          <HudSvgMaskIcon
            src="/icons/penetrate.svg"
            color={MAINHUD_COLORS.white}
            widthPx={16}
            heightPx={16}
          />
        )}
        {event.headshot && (
          <HudSvgMaskIcon
            src="/icons/icon_headshot.svg"
            color={MAINHUD_COLORS.white}
            widthPx={17}
            heightPx={17}
          />
        )}
      </span>

      <span
        data-testid="mainhud-killfeed-victim"
        style={{
          fontSize: '20px',
          fontWeight: 800,
          lineHeight: 1,
          color: victimColor,
          textShadow: KILLFEED_TEXT_SHADOW,
        }}
      >
        {victimTag ? <span className="mr-[5px] text-white/75">{victimTag}</span> : null}
        {event.victim.name}
      </span>
    </div>
    );
  },
);
KillfeedRow.displayName = 'KillfeedRow';

export const MainKillfeed: React.FC = React.memo(() => {
  const { killfeedEvents, killfeedClockOffsetMs, overlayFlags, normalizedHud } = useStageX();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const syncedNow = nowMs + killfeedClockOffsetMs;
  const showTeamTags = overlayFlags.showKillfeedTeamTags ?? true;
  const ctTeam = normalizedHud.leftTeam.side === 'CT' ? normalizedHud.leftTeam : normalizedHud.rightTeam;
  const tTeam = normalizedHud.leftTeam.side === 'T' ? normalizedHud.leftTeam : normalizedHud.rightTeam;
  const ctTag = (ctTeam.meta?.shortName ?? '').trim();
  const tTag = (tTeam.meta?.shortName ?? '').trim();

  const visibleEvents = useMemo(
    () =>
      killfeedEvents
        .filter((ev) => !ev.expiresAtMs || ev.expiresAtMs > syncedNow)
        .slice(-MAX_VISIBLE_ROWS),
    [killfeedEvents, syncedNow],
  );

  useEffect(() => {
    if (visibleEvents.length === 0) return;
    const currentSyncedNow = Date.now() + killfeedClockOffsetMs;
    let nextBoundaryMs = Number.POSITIVE_INFINITY;
    for (const ev of visibleEvents) {
      if (typeof ev.expiresAtMs !== 'number' || ev.expiresAtMs <= currentSyncedNow) continue;
      const exitStartMs = ev.expiresAtMs - KILLFEED_EXIT_MS;
      const candidate = exitStartMs > currentSyncedNow ? exitStartMs : ev.expiresAtMs;
      if (candidate < nextBoundaryMs) {
        nextBoundaryMs = candidate;
      }
    }
    if (!Number.isFinite(nextBoundaryMs)) return;
    const delayMs = Math.max(16, Math.ceil(nextBoundaryMs - currentSyncedNow) + 16);
    const id = window.setTimeout(() => {
      setNowMs(Date.now());
    }, delayMs);
    return () => window.clearTimeout(id);
  }, [visibleEvents, killfeedClockOffsetMs]);

  if ((overlayFlags.showKillfeed ?? true) === false || visibleEvents.length === 0) {
    return null;
  }

  return (
    <HudComponentAnchor anchor="top-right" zIndex={25}>
      <div
        data-testid="mainhud-killfeed"
        style={{
          top: `${MAINHUD_GEOMETRY.killfeedTop}px`,
          right: `${MAINHUD_GEOMETRY.killfeedRight}px`,
          gap: `${MAINHUD_GEOMETRY.killfeedRowGap}px`,
        }}
        className="mainhud-contain pointer-events-none absolute z-25 flex flex-col items-end"
      >
        {visibleEvents.map((ev) => {
          const isExiting =
            typeof ev.expiresAtMs === 'number' && ev.expiresAtMs - syncedNow <= KILLFEED_EXIT_MS;
          return (
            <KillfeedRow
              key={ev.id}
              event={ev}
              isExiting={isExiting}
              showTeamTags={showTeamTags}
              ctTag={ctTag}
              tTag={tTag}
            />
          );
        })}
      </div>
    </HudComponentAnchor>
  );
});
MainKillfeed.displayName = 'MainKillfeed';
