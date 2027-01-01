import React, { useEffect, useState } from 'react';
import { getVpkIconUrl, resolveVpkIconFilename } from '../../utils/vpkIcons';

interface UploadedWeaponIconProps {
  weaponKey: string;
  fallbackWeaponKey?: string;
  fallbackSrc?: string;
  isActive?: boolean;
  flipHorizontal?: boolean;
  className?: string;
  alt?: string;
  tintColor?: string;
  style?: React.CSSProperties;
}

export const UploadedWeaponIcon = React.memo(function UploadedWeaponIcon({
  weaponKey,
  fallbackWeaponKey,
  fallbackSrc,
  isActive = true,
  flipHorizontal = false,
  className = '',
  alt,
  tintColor,
  style,
}: UploadedWeaponIconProps) {
  const [useFallback, setUseFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const activeKey = useFallback && fallbackWeaponKey ? fallbackWeaponKey : weaponKey;
  const filename = resolveVpkIconFilename(activeKey);
  const src = useFallback && fallbackSrc ? fallbackSrc : getVpkIconUrl(activeKey);

  useEffect(() => {
    setUseFallback(false);
    setFailed(false);
  }, [weaponKey, fallbackWeaponKey, fallbackSrc]);

  if (failed || (!activeKey && !(useFallback && fallbackSrc))) {
    return null;
  }

  const isWhiteTint =
    typeof tintColor === 'string' &&
    /^(?:#fff|#ffffff|white)$/i.test(tintColor.trim());

  if (tintColor && !isWhiteTint) {
    return (
      <span
        role="img"
        aria-label={alt ?? filename}
        data-vpk-icon={filename}
        style={{
          backgroundColor: tintColor,
          WebkitMaskImage: `url(${src})`,
          maskImage: `url(${src})`,
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskPosition: 'center',
          WebkitMaskSize: 'contain',
          maskSize: 'contain',
          ...style,
        }}
        className={`inline-block select-none pointer-events-none shrink-0 ${
          isActive ? 'opacity-100' : 'opacity-45'
        } ${flipHorizontal ? 'scale-x-[-1]' : ''} ${className}`}
      />
    );
  }

  const resolvedFilter = isWhiteTint
    ? style?.filter
      ? `${style.filter} brightness(0) invert(1)`
      : 'brightness(0) invert(1)'
    : style?.filter;

  return (
    <img
      src={src}
      alt={alt ?? filename}
      draggable={false}
      onError={() => {
        if (!useFallback && (fallbackSrc || (fallbackWeaponKey && fallbackWeaponKey !== weaponKey))) {
          setUseFallback(true);
        } else {
          setFailed(true);
        }
      }}
      data-vpk-icon={filename}
      style={resolvedFilter !== undefined ? { ...style, filter: resolvedFilter } : style}
      className={`select-none pointer-events-none shrink-0 object-contain ${
        isActive ? 'opacity-100' : 'opacity-45'
      } ${flipHorizontal ? 'scale-x-[-1]' : ''} ${className}`}
    />
  );
});
