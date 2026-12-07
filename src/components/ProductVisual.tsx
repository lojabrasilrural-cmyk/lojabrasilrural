import { Package } from 'lucide-react';
import { useState } from 'react';

interface ProductVisualProps {
  src: string;
  alt: string;
  className?: string;
}

export function ProductVisual({ src, alt, className = 'w-full h-full object-cover' }: ProductVisualProps) {
  const [imgError, setImgError] = useState(false);

  if (src === 'svg:selvedge') {
    return (
      <div className="w-full h-full bg-[#ECECE9] flex flex-col items-center justify-center p-6 select-none">
        <svg viewBox="0 0 220 180" className="w-4/5 h-4/5" aria-label={alt}>
          <rect x="0" y="0" width="220" height="180" fill="none" />
          <path
            d="M66 18 L154 18 L164 162 L124 162 L110 74 L96 162 L56 162 Z"
            fill="#1D293D"
            stroke="#111315"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M66 32 L154 32" stroke="#E5A913" strokeWidth="2" strokeDasharray="4 3" />
          <path d="M110 18 L110 64" stroke="#E5A913" strokeWidth="1.5" />
          <path d="M64 44 C76 46 82 54 82 64" fill="none" stroke="#E5A913" strokeWidth="1.5" />
          <path d="M156 44 C144 46 138 54 138 64" fill="none" stroke="#E5A913" strokeWidth="1.5" />
          <rect x="56" y="152" width="40" height="10" fill="#162030" />
          <rect x="124" y="152" width="40" height="10" fill="#162030" />
          <circle cx="110" cy="25" r="3.2" fill="#E5A913" />
        </svg>
        <span className="mt-2 text-[11px] font-mono tracking-wider text-[#525860] uppercase">
          Denim Selvedge 14oz
        </span>
      </div>
    );
  }

  if (src === 'svg:botina') {
    return (
      <div className="w-full h-full bg-[#ECECE9] flex flex-col items-center justify-center p-6 select-none">
        <svg viewBox="0 0 220 180" className="w-4/5 h-4/5" aria-label={alt}>
          <path
            d="M52 44 L108 42 L114 96 C126 106 154 114 176 122 C182 124 184 138 176 142 L48 142 L48 124 L56 116 Z"
            fill="#5C3A21"
            stroke="#111315"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="68" y="54" width="24" height="44" rx="8" fill="#1C1F22" />
          <path d="M46 142 L178 142 L178 152 L112 152 L106 148 L82 148 L78 152 L46 152 Z" fill="#111315" />
          <path d="M80 42 L80 28 L92 28 L92 42" fill="none" stroke="#0B4F2C" strokeWidth="3" />
          <path d="M114 108 C132 114 148 120 162 125" fill="none" stroke="#E5A913" strokeWidth="1.5" strokeDasharray="3 3" />
        </svg>
        <span className="mt-2 text-[11px] font-mono tracking-wider text-[#525860] uppercase">
          Nobuck Hidro-Repelente
        </span>
      </div>
    );
  }

  if (src === 'svg:bone') {
    return (
      <div className="w-full h-full bg-[#ECECE9] flex flex-col items-center justify-center p-6 select-none">
        <svg viewBox="0 0 220 180" className="w-4/5 h-4/5" aria-label={alt}>
          <path
            d="M44 116 C44 68 78 46 112 46 C146 46 174 70 174 116 Z"
            fill="#0B4F2C"
            stroke="#111315"
            strokeWidth="2.5"
          />
          <path
            d="M112 46 C146 46 174 70 174 116 L112 116 Z"
            fill="#111315"
            opacity="0.88"
          />
          <path
            d="M32 116 C64 112 138 112 192 126 C182 136 148 138 104 130 C64 124 38 122 32 116 Z"
            fill="#083D22"
            stroke="#111315"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="66" y="74" width="32" height="16" rx="2" fill="none" stroke="#E5A913" strokeWidth="2" />
          <line x1="72" y1="82" x2="92" y2="82" stroke="#E5A913" strokeWidth="2.5" />
        </svg>
        <span className="mt-2 text-[11px] font-mono tracking-wider text-[#525860] uppercase">
          Sarja &amp; Tela Respirável
        </span>
      </div>
    );
  }

  if (imgError || !src) {
    return (
      <div className="w-full h-full bg-[#ECECE9] flex flex-col items-center justify-center p-6 text-center">
        <Package className="w-8 h-8 text-[#0B4F2C] mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium text-[#3B4045] max-w-[180px] truncate">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setImgError(true)}
      className={className}
    />
  );
}
