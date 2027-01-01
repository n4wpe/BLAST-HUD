import React, { useEffect, useMemo, useState } from 'react';
import { useStageX } from '../../../context/StageXContext';
import { getLogoColorFilter } from '../../../utils/logoColorMode';
import { HudComponentAnchor } from '../HudComponentAnchor';
import { MAINHUD_COLORS, MAINHUD_GEOMETRY } from './palette';

export const MainSponsorCard: React.FC = React.memo(() => {
  const { branding, overlayFlags } = useStageX();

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

  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());

  const validSponsors = useMemo(
    () => activeSponsors.filter((item) => !failedUrls.has(item.logoUrl)),
    [activeSponsors, failedUrls],
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [hasRotated, setHasRotated] = useState(false);

  useEffect(() => {
    setFailedUrls(new Set());
  }, [activeSponsors]);

  useEffect(() => {
    setActiveIndex(0);
    setHasRotated(false);
    if (validSponsors.length <= 1) return undefined;
    const intervalMs = Math.max(3000, branding.sponsorRotationIntervalMs || 8000);
    const id = window.setInterval(() => {
      setHasRotated(true);
      setActiveIndex((prev) => (prev + 1) % validSponsors.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [validSponsors.length, branding.sponsorRotationIntervalMs]);

  if ((overlayFlags.showSponsor ?? true) === false) {
    return null;
  }

  const currentSponsor = validSponsors[activeIndex % Math.max(1, validSponsors.length)] ?? null;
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
        className="mainhud-contain-strict pointer-events-none absolute z-25 flex items-center justify-center px-[15px] py-[8px] select-none"
      >
        <div className="flex h-[40px] w-[248px] items-center justify-center overflow-hidden">
          {currentSponsor?.logoUrl ? (
            <img
              key={`${currentSponsor.id}-${currentSponsor.logoUrl}`}
              src={currentSponsor.logoUrl}
              alt={currentSponsor.name || branding.sponsorName || 'Sponsor'}
              onError={() => {
                setFailedUrls((prev) => {
                  const next = new Set(prev);
                  next.add(currentSponsor.logoUrl);
                  return next;
                });
              }}
              style={sponsorFilter ? { filter: sponsorFilter } : undefined}
              className={`max-h-[40px] max-w-[248px] bg-transparent object-contain ${
                hasRotated ? 'animate-mainhud-sponsor-wipe' : ''
              }`}
            />
          ) : branding.sponsorName ? (
            <span className="truncate text-[16px] font-extrabold uppercase tracking-[0.06em] text-white">
              {branding.sponsorName}
            </span>
          ) : (
            <span className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-white/35">
              SPONSOR
            </span>
          )}
        </div>
      </div>
    </HudComponentAnchor>
  );
});
MainSponsorCard.displayName = 'MainSponsorCard';
