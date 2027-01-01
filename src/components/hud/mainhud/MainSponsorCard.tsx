import React, { useEffect, useMemo, useState } from 'react';
import { useStageX } from '../../../context/StageXContext';
import { getLogoColorFilter } from '../../../utils/logoColorMode';
import { HudComponentAnchor } from '../HudComponentAnchor';
import { MAINHUD_COLORS, MAINHUD_GEOMETRY } from './palette';

export const MainSponsorCard: React.FC = () => {
  const { branding } = useStageX();

  const activeSponsors = useMemo(() => {
    const validRotation = (branding.sponsorLogos ?? []).filter(
      (item) => item && typeof item.logoUrl === 'string' && item.logoUrl.trim().length > 0,
    );
    if (validRotation.length > 0) {
      return validRotation;
    }
    if (branding.sponsorLogoUrl && branding.sponsorLogoUrl.trim().length > 0) {
      return [{ id: 'primary', name: branding.sponsorName, logoUrl: branding.sponsorLogoUrl }];
    }
    return [];
  }, [branding.sponsorLogos, branding.sponsorLogoUrl, branding.sponsorName]);

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
    if (activeSponsors.length <= 1) return undefined;
    const intervalMs = Math.max(3000, branding.sponsorRotationIntervalMs || 8000);
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % activeSponsors.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [activeSponsors.length, branding.sponsorRotationIntervalMs]);

  const currentSponsor = activeSponsors[activeIndex % Math.max(1, activeSponsors.length)] ?? null;
  const sponsorFilter = getLogoColorFilter(branding.sponsorLogoColorMode);

  return (
    <HudComponentAnchor anchor="top-right" zIndex={25}>
      <div
        data-testid="mainhud-sponsor"
        style={{
          top: `${MAINHUD_GEOMETRY.sponsorTop}px`,
          right: `${MAINHUD_GEOMETRY.sponsorRight}px`,
          width: `${MAINHUD_GEOMETRY.sponsorWidth}px`,
          height: `${MAINHUD_GEOMETRY.sponsorHeight}px`,
          backgroundColor: MAINHUD_COLORS.surface,
          borderRadius: `${MAINHUD_GEOMETRY.radius}px`,
        }}
        className="pointer-events-none absolute z-25 flex items-center justify-center px-[15px] py-[8px] select-none"
      >
        <div className="flex h-[40px] w-[248px] items-center justify-center overflow-hidden">
          {currentSponsor?.logoUrl ? (
            <img
              src={currentSponsor.logoUrl}
              alt={currentSponsor.name || branding.sponsorName || 'Sponsor'}
              style={sponsorFilter ? { filter: sponsorFilter } : undefined}
              className="max-h-[40px] max-w-[248px] bg-transparent object-contain"
            />
          ) : branding.sponsorName ? (
            <span className="truncate text-[16px] font-bold uppercase tracking-[0.06em] text-white">
              {branding.sponsorName}
            </span>
          ) : (
            <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/35">
              SPONSOR
            </span>
          )}
        </div>
      </div>
    </HudComponentAnchor>
  );
};
