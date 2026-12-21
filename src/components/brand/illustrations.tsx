/* Decorative SVG illustrations — geometric, lanterns, crescent and books only (no people). */
export function HeroIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 420" className={className} role="img" aria-label="Lanterns, a crescent moon and an open book under a night sky">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#30204F" /><stop offset="1" stopColor="#211638" /></linearGradient>
        <linearGradient id="glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F2B84B" stopOpacity=".9" /><stop offset="1" stopColor="#F2B84B" stopOpacity="0" /></linearGradient>
        <clipPath id="arch"><path d="M60 410V170c0-100 80-150 180-150s180 50 180 150v240z" /></clipPath>
      </defs>
      <path d="M60 410V170c0-100 80-150 180-150s180 50 180 150v240z" fill="url(#sky)" />
      <g clipPath="url(#arch)">
        {[[110, 90], [170, 60], [300, 70], [360, 120], [140, 160], [330, 180], [250, 110]].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${0.5 + (i % 3) * 0.25})`}><path d="M0-8 2-2 8 0 2 2 0 8-2 2-8 0-2-2z" fill="#FFF4E5" opacity=".85" /></g>
        ))}
        <circle cx="330" cy="105" r="34" fill="#FFF4E5" />
        <circle cx="345" cy="95" r="30" fill="#30204F" />
        <g fill="none" stroke="#F2B84B" strokeOpacity=".22">
          {Array.from({ length: 6 }).map((_, i) => (
            <g key={i} transform={`translate(${90 + i * 60} 360)`}><rect x="-18" y="-18" width="36" height="36" /><rect x="-18" y="-18" width="36" height="36" transform="rotate(45)" /></g>
          ))}
        </g>
        <path d="M60 330c60-30 120-30 180-10s120 20 180-10v130H60z" fill="#211638" />
      </g>
      {/* hanging lanterns */}
      {[[130, 0, 1], [390, 30, 0.85]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`} className="animate-float" style={{ animationDelay: `${i * 1.2}s` }}>
          <line x1="0" y1="0" x2="0" y2="70" stroke="#F2B84B" strokeWidth="2" />
          <ellipse cx="0" cy="140" rx="46" ry="60" fill="url(#glow)" opacity=".5" />
          <path d="M-16 70h32l6 14h-44z" fill="#F2B84B" />
          <path d="M-22 84h44l-6 64h-32z" fill="#E9A5B1" />
          <path d="M-14 92h28l-4 48h-20z" fill="#FFF4E5" opacity=".9" />
          <path d="M-16 148h32l-8 12h-16z" fill="#F2B84B" />
        </g>
      ))}
      {/* open book */}
      <g transform="translate(240 330)">
        <ellipse cx="0" cy="58" rx="150" ry="14" fill="#211638" opacity=".35" />
        <path d="M0 0C-40-24-100-26-140-10v62c40-14 100-12 140 12z" fill="#FFF4E5" />
        <path d="M0 0c40-24 100-26 140-10v62C100 38 40 40 0 64z" fill="#FFFFFF" />
        <path d="M0 0v64" stroke="#E9A5B1" strokeWidth="3" />
        {[10, 22, 34].map((y) => (<g key={y}><path d={`M-120 ${y}c30-10 70-10 104 4`} stroke="#B6A6D4" strokeWidth="3" fill="none" strokeLinecap="round" /><path d={`M16 ${y + 4}c34-14 74-14 104-4`} stroke="#B6A6D4" strokeWidth="3" fill="none" strokeLinecap="round" /></g>))}
        <path d="M-6 66h12l-6 40z" fill="#F2B84B" />
      </g>
    </svg>
  );
}

export function StarBadge({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <g transform="translate(50 50)">
        <rect x="-32" y="-32" width="64" height="64" rx="8" fill="#F2B84B" />
        <rect x="-32" y="-32" width="64" height="64" rx="8" fill="#F2B84B" transform="rotate(45)" />
        <circle r="24" fill="#FFF4E5" />
        <path d="M0-14 4-4 14-4 6 3 9 13 0 7-9 13-6 3-14-4-4-4z" fill="#30204F" />
      </g>
    </svg>
  );
}
