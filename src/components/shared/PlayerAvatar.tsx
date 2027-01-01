import React, { useEffect, useState } from 'react';
import type { PlayerAvatarFallbackMode } from '../../types/stagex';
import {
  analyzeLoadedAvatarImage,
  computeFocusedAvatarImgStyle,
  computeHeadshotAvatarImgStyle,
  type AvatarFramingAnalysis,
} from '../../utils/avatarFraming';

function resolveContrastTextHex(hexColor: string): string {
  const clean = hexColor.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return '#FFFFFF';
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0B0E14' : '#FFFFFF';
}

export interface TeamLogoAccentPlaceholderProps {
  logoUrl?: string | null;
  accentColor: string;
  logoFilter?: string;
  teamShortName?: string | null;
  alt?: string;
  className?: string;
  logoClassName?: string;
  tagClassName?: string;
  testId?: string;
}

/**
 * Broadcast placeholder displaying a centered Team Logo over the Team's primary accent background
 * with a subtle studio sheen gradient. Used across player avatar slots and cam placeholders.
 */
export function TeamLogoAccentPlaceholder({
  logoUrl,
  accentColor,
  logoFilter,
  teamShortName,
  alt = 'Team Logo',
  className = 'h-full w-full',
  logoClassName = 'h-[62%] w-[62%]',
  tagClassName = 'text-[18px]',
  testId,
}: TeamLogoAccentPlaceholderProps) {
  const cleanLogoUrl = (logoUrl ?? '').trim();
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedLogoUrl(null);
  }, [cleanLogoUrl]);

  const showLogo = Boolean(cleanLogoUrl) && failedLogoUrl !== cleanLogoUrl;
  const fallbackTag = (teamShortName ?? '').trim().slice(0, 4).toUpperCase() || 'TEAM';
  const tagColor = resolveContrastTextHex(accentColor);

  return (
    <div
      data-testid={testId}
      data-team-accent={accentColor}
      style={{
        backgroundColor: accentColor,
        backgroundImage:
          'linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 46%, rgba(0,0,0,0.22) 100%)',
      }}
      className={`relative flex items-center justify-center overflow-hidden select-none ${className}`}
    >
      {showLogo ? (
        <img
          src={cleanLogoUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailedLogoUrl(cleanLogoUrl)}
          style={logoFilter ? { filter: logoFilter } : undefined}
          className={`relative z-10 object-contain object-center ${logoClassName}`}
        />
      ) : (
        <span
          style={{ color: tagColor }}
          className={`relative z-10 font-legend font-bold uppercase leading-none tracking-[0.04em] ${tagClassName}`}
        >
          <span className="optical-legend">{fallbackTag}</span>
        </span>
      )}
    </div>
  );
}

interface PlayerAvatarProps {
  avatarUrl?: string | null;
  alt: string;
  className?: string;
  iconClassName?: string;
  testId?: string;
  fallbackMode?: PlayerAvatarFallbackMode;
  teamLogoUrl?: string | null;
  teamLogoBgColor?: string | null;
  teamLogoFilter?: string;
  teamShortName?: string | null;
  logoClassName?: string;
  tagClassName?: string;
  cropMode?: 'cover' | 'headshot' | 'headchest';
  cropWidthPx?: number;
  cropHeightPx?: number;
  damageOverlayColor?: string | null;
  damageOverlayTestId?: string;
  flashOverlayOpacity?: number;
  flashOverlayTestId?: string;
}

/**
 * Unified StageX Player Avatar component.
 * Renders a single `avatarUrl` with uniform `object-fit: cover; object-position: top center`
 * framing, or a configurable fallback (broadcast bust silhouette OR centered team logo on team primary accent).
 */
export function PlayerAvatar({
  avatarUrl,
  alt,
  className = '',
  iconClassName = 'h-[62%] w-[62%] text-white/25',
  testId,
  fallbackMode = 'SILHOUETTE',
  teamLogoUrl,
  teamLogoBgColor,
  teamLogoFilter,
  teamShortName,
  logoClassName = 'h-[62%] w-[62%]',
  tagClassName = 'text-[16px]',
  cropMode = 'cover',
  cropWidthPx,
  cropHeightPx,
  damageOverlayColor = null,
  damageOverlayTestId,
  flashOverlayOpacity = 0,
  flashOverlayTestId,
}: PlayerAvatarProps) {
  const cleanUrl = (avatarUrl ?? '').trim();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AvatarFramingAnalysis | null>(null);

  useEffect(() => {
    setFailedUrl(null);
    setAnalysis(null);
  }, [cleanUrl]);

  const showImage = Boolean(cleanUrl) && failedUrl !== cleanUrl;
  const showTeamLogoFallback =
    !showImage && fallbackMode === 'TEAM_LOGO' && Boolean((teamLogoBgColor ?? '').trim());

  const hasCropDims =
    typeof cropWidthPx === 'number' &&
    typeof cropHeightPx === 'number' &&
    cropWidthPx > 0 &&
    cropHeightPx > 0;
  const useHeadshot = cropMode === 'headshot' && hasCropDims;
  const useHeadChest = cropMode === 'headchest' && hasCropDims;
  const usePositionedFraming = useHeadshot || useHeadChest;

  const imgStyle: React.CSSProperties = useHeadshot
    ? computeHeadshotAvatarImgStyle(analysis, cropWidthPx, cropHeightPx)
    : useHeadChest
      ? computeFocusedAvatarImgStyle(analysis, cropWidthPx, cropHeightPx)
      : {
          objectFit: 'cover',
          objectPosition: cropMode === 'headshot' ? '50% 10%' : 'top center',
        };

  const showDamageOverlay = Boolean(damageOverlayColor);
  const clampedFlashOpacity =
    Number.isFinite(flashOverlayOpacity) && flashOverlayOpacity > 0
      ? Math.min(1, flashOverlayOpacity)
      : 0;
  const showFlashOverlay = clampedFlashOpacity > 0;

  const safeMaskUrl = showImage ? `url("${cleanUrl.replace(/["\\]/g, '\\$&')}")` : undefined;
  const isAbsoluteFramed = imgStyle.position === 'absolute';
  const maskedOverlayBaseStyle: React.CSSProperties = isAbsoluteFramed
    ? {
        position: 'absolute',
        left: imgStyle.left,
        top: imgStyle.top,
        width: imgStyle.width,
        height: imgStyle.height,
        maxWidth: 'none',
        maxHeight: 'none',
        WebkitMaskImage: safeMaskUrl,
        maskImage: safeMaskUrl,
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskSize: '100% 100%',
        maskSize: '100% 100%',
        WebkitMaskPosition: '0 0',
        maskPosition: '0 0',
      }
    : {
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        WebkitMaskImage: safeMaskUrl,
        maskImage: safeMaskUrl,
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskSize: imgStyle.objectFit === 'contain' ? 'contain' : 'cover',
        maskSize: imgStyle.objectFit === 'contain' ? 'contain' : 'cover',
        WebkitMaskPosition: String(imgStyle.objectPosition ?? 'top center'),
        maskPosition: String(imgStyle.objectPosition ?? 'top center'),
      };

  const bustPathD =
    'M12 12a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5Zm0 2c-3.87 0-7 2.24-7 5v1.25c0 .41.34.75.75.75h12.5c.41 0 .75-.34.75-.75V19c0-2.76-3.13-5-7-5Z';

  return (
    <div
      data-testid={testId}
      data-has-avatar={String(showImage)}
      data-fallback-mode={showImage ? 'AVATAR' : showTeamLogoFallback ? 'TEAM_LOGO' : 'SILHOUETTE'}
      data-crop-mode={cropMode}
      className={`relative flex items-center justify-center overflow-hidden select-none ${className}`}
    >
      {showImage ? (
        <>
          <img
            src={cleanUrl}
            alt={alt}
            referrerPolicy="no-referrer"
            onLoad={
              usePositionedFraming
                ? (e) => {
                    const next = analyzeLoadedAvatarImage(cleanUrl, e.currentTarget);
                    setAnalysis(next);
                  }
                : undefined
            }
            onError={() => setFailedUrl(cleanUrl)}
            style={imgStyle}
            className={usePositionedFraming ? '' : 'h-full w-full'}
          />
          {showDamageOverlay && (
            <div
              data-testid={damageOverlayTestId}
              data-masked="true"
              style={{
                ...maskedOverlayBaseStyle,
                backgroundColor: damageOverlayColor!,
              }}
              className="pointer-events-none z-10"
            />
          )}
          {showFlashOverlay && (
            <div
              data-testid={flashOverlayTestId}
              data-masked="true"
              style={{
                ...maskedOverlayBaseStyle,
                backgroundColor: '#FFFFFF',
                opacity: clampedFlashOpacity,
              }}
              className="pointer-events-none z-20"
            />
          )}
        </>
      ) : showTeamLogoFallback ? (
        <TeamLogoAccentPlaceholder
          logoUrl={teamLogoUrl}
          accentColor={teamLogoBgColor!}
          logoFilter={teamLogoFilter}
          teamShortName={teamShortName}
          alt={`${alt} team logo`}
          className="h-full w-full"
          logoClassName={logoClassName}
          tagClassName={tagClassName}
        />
      ) : (
        <>
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            className={iconClassName}
          >
            <path d={bustPathD} />
          </svg>
          {showDamageOverlay && (
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              data-testid={damageOverlayTestId}
              data-masked="true"
              style={{ color: damageOverlayColor! }}
              fill="currentColor"
              className={`pointer-events-none absolute z-10 ${iconClassName}`}
            >
              <path d={bustPathD} />
            </svg>
          )}
          {showFlashOverlay && (
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              data-testid={flashOverlayTestId}
              data-masked="true"
              style={{ color: '#FFFFFF', opacity: clampedFlashOpacity }}
              fill="currentColor"
              className={`pointer-events-none absolute z-20 ${iconClassName}`}
            >
              <path d={bustPathD} />
            </svg>
          )}
        </>
      )}
    </div>
  );
}
