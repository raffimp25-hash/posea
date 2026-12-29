import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND } from '../config/brand';

interface LogoProps {
  tone?: 'ink' | 'light';
  asLink?: boolean;
  size?: 'md' | 'lg';
}

/** Posea mark: custom obsidian & violet-sparkle P emblem. */
export function LogoMark({ size = 36 }: { tone?: 'ink' | 'light'; size?: number }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}logo-posea.png`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      className="logo-mark-img"
      decoding="async"
    />
  );
}

export function Logo({ tone = 'ink', asLink = true, size = 'md' }: LogoProps) {
  const content = (
    <>
      <LogoMark tone={tone} size={size === 'lg' ? 44 : 36} />
      <span className="logo-word" style={size === 'lg' ? { fontSize: 31 } : undefined}>
        {BRAND.name}
      </span>
    </>
  );
  if (!asLink) return <span className="logo">{content}</span>;
  return (
    <Link to="/" className="logo" aria-label={`${BRAND.name} — beranda`}>
      {content}
    </Link>
  );
}

export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} — ${BRAND.name}` : BRAND.name;
  }, [title]);
}
