import React, { useId } from 'react';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };

// The small line icons used only around the table.
export function StarGlyph({ className = 'glyph' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 2.5c.9 5.6 3.4 8.3 9.5 9.5-6.1 1.2-8.6 3.9-9.5 9.5-.9-5.6-3.4-8.3-9.5-9.5 6.1-1.2 8.6-3.9 9.5-9.5Z" fill="currentColor" />
    </svg>
  );
}

export function CardsGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="glyph" aria-hidden="true">
      <path d="M8 6.5 16.5 4a1.5 1.5 0 0 1 1.9 1l3 10.4a1.5 1.5 0 0 1-1 1.9L17 18.2M4 7h8.5A1.5 1.5 0 0 1 14 8.5v11a1.5 1.5 0 0 1-1.5 1.5H4a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 4 7Z" {...stroke} />
    </svg>
  );
}

// `lit` runs from 0 (new moon) to 1 (full): the shadow slides off the disc.
export function MoonGlyph({ lit = 0 }) {
  const mask = `moon${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 24 24" className="glyph moon-glyph" aria-hidden="true">
      <mask id={mask}>
        <rect width="24" height="24" fill="#fff" />
        <circle cx={12 + lit * 20} cy={12 - lit * 5} r="9" fill="#000" />
      </mask>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".45" />
      <circle cx="12" cy="12" r="9" fill="currentColor" mask={`url(#${mask})`} />
    </svg>
  );
}

const ICONS = {
  leave: 'm10 6-6 6 6 6M4 12h12M16 5h3a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-3',
  codex: 'M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5V5.5ZM12 6v13.5',
  chronicle: 'M5 3h11a3 3 0 0 1 3 3v15H7a3 3 0 0 1-3-3V4a1 1 0 0 1 1-1Zm2 14h12M8 7h7M8 11h7',
  muted: 'M5 10v4h4l5 4V6l-5 4H5Zm12-1 4 6m0-6-4 6',
  sound: 'M5 10v4h4l5 4V6l-5 4H5Zm12-1c1.5 1.7 1.5 4.3 0 6m2.5-8.5c3 3.1 3 7.9 0 11',
};

export function ToolButton({ icon, label, title, ...props }) {
  return (
    <button type="button" className="icon-button" aria-label={label} title={title || label} {...props}>
      <svg viewBox="0 0 24 24" className="glyph" aria-hidden="true"><path d={ICONS[icon]} {...stroke} /></svg>
    </button>
  );
}
