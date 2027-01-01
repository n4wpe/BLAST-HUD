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
const KILLFEED_TEXT_SHADOW = '0 4px 4px rgba(0, 0, 0, 0.25)';
const KILLFEED_NAME_OUTLINE: React.CSSProperties = {
  WebkitTextStroke: '1px #FFFFFF',
  paintOrder: 'stroke fill',
};

const KillfeedRow: React.FC<{ event: KillfeedEvent }> = ({ event }) => {
  const isSuicide = Boolean(event.isSuicide || !event.killer);
  const killerColor = event.killer ? resolveSideHex(event.killer.side) : MAINHUD_COLORS.white;
  const victimColor = resolveSideHex(event.victim.side);
  const assisterColor = event.assister ? resolveSideHex(event.assister.side) : MAINHUD_COLORS.white;

  return (
    <div
      data-testid={`mainhud-killfeed-row-${event.id}`}
      style={{
        ...MAINHUD_TEXT_STYLE,
        height: `${MAINHUD_GEOMETRY.killfeedRowHeight}px`,
        borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
        backgroundColor: MAINHUD_COLORS.killfeedSurface,
        paddingLeft: `${MAINHUD_GEOMETRY.killfeedPaddingX}px`,
        paddingRight: `${MAINHUD_GEOMETRY.killfeedPaddingX}px`,
        gap: '10px',
      }}
      className="flex w-fit shrink-0 items-center whitespace-nowrap select-none animate-mainhud-killfeed-in"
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
              ...KILLFEED_NAME_OUTLINE,
              fontSize: '20px',
              fontWeight: 700,
              lineHeight: 1,
              color: killerColor,
              textShadow: KILLFEED_TEXT_SHADOW,
            }}
          >
            {event.killer.name}
          </span>
          {event.assister && (
            <>
              <span
                style={{ fontSize: '18px', fontWeight: 700, lineHeight: 1, color: 'rgba(255,255,255,0.65)' }}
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
                  ...KILLFEED_NAME_OUTLINE,
                  fontSize: '20px',
                  fontWeight: 700,
                  lineHeight: 1,
                  color: assisterColor,
                  textShadow: KILLFEED_TEXT_SHADOW,
                }}
              >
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
              maxWidth: '58px',
              width: 'auto',
              height: '20px',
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
          ...KILLFEED_NAME_OUTLINE,
          fontSize: '20px',
          fontWeight: 700,
          lineHeight: 1,
          color: victimColor,
          textShadow: KILLFEED_TEXT_SHADOW,
        }}
      >
        {event.victim.name}
      </span>
    </div>
  );
};

export const MainKillfeed: React.FC = () => {
  const { killfeedEvents, killfeedClockOffsetMs, overlayFlags } = useStageX();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (killfeedEvents.length === 0) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [killfeedEvents.length]);

  const visibleEvents = useMemo(() => {
    const syncedNow = nowMs + killfeedClockOffsetMs;
    return killfeedEvents
      .filter((ev) => !ev.expiresAtMs || ev.expiresAtMs > syncedNow)
      .slice(-MAX_VISIBLE_ROWS);
  }, [killfeedEvents, killfeedClockOffsetMs, nowMs]);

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
        className="pointer-events-none absolute z-25 flex flex-col items-end"
      >
        {visibleEvents.map((ev) => (
          <KillfeedRow key={ev.id} event={ev} />
        ))}
      </div>
    </HudComponentAnchor>
  );
};
