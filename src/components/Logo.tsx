import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND } from '../config/brand';

interface LogoProps {
  tone?: 'ink' | 'light';
  asLink?: boolean;
  size?: 'md' | 'lg';
}

/** Posea mark: a small portrait silhouette inside a porcelain-ink tile. */
export function LogoMark({ tone = 'ink', size = 36 }: { tone?: 'ink' | 'light'; size?: number }) {
  const tile = tone === 'ink' ? '#23272C' : '#F3F0E9';
  const mark = tone === 'ink' ? '#F7F6F2' : '#23272C';
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="38" height="38" rx="12" fill={tile} />
      <rect x="1.75" y="1.75" width="36.5" height="36.5" rx="11.25" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
      <circle cx="20" cy="15.6" r="4" fill={mark} />
      <path d="M11.4 29.2c1.1-5 4.4-7.6 8.6-7.6s7.5 2.6 8.6 7.6" fill="none" stroke={mark} strokeWidth="2.7" strokeLinecap="round" />
      <circle cx="30.2" cy="10.2" r="2.2" fill="#D4C3A3" />
    </svg>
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
    document.title = title ? `${title} — ${BRAND.name}` : `${BRAND.name} — ${BRAND.tagline}`;
  }, [title]);
}
