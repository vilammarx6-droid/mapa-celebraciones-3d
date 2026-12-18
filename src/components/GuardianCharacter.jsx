import React from 'react';

// Large (>=280px) custom illustrated SVG Guardians for fullscreen z-[9999] scenes
export default function GuardianCharacter({ guardianName = 'Papá Noel', mode = 'reward' }) {
  const isAngry = mode === 'coal';

  if (guardianName === 'Reyes Magos') {
    return (
      <svg
        viewBox="0 0 260 300"
        className="w-[240px] h-[280px] sm:w-[270px] sm:h-[310px] drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)]"
        aria-label="Reyes Magos"
      >
        <defs>
          <radialGradient id="kingGlow" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor={isAngry ? '#ea580c' : '#f59e0b'} stopOpacity="0.45" />
            <stop offset="100%" stopColor="#061a14" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="130" cy="140" r="120" fill="url(#kingGlow)" />
        {/* Royal Cape */}
        <path d="M55 280 C62 175 198 175 205 280 Z" fill="#1e1b4b" stroke="#f59e0b" strokeWidth="3" />
        <path d="M85 280 L102 185 L158 185 L175 280 Z" fill="#065f46" />
        {/* Face */}
        <circle cx="130" cy="118" r="40" fill="#d9a06c" />
        {/* Crown */}
        <path d="M86 92 L98 54 L116 78 L130 44 L144 78 L162 54 L174 92 Z" fill="#f59e0b" stroke="#fef08a" strokeWidth="2.5" />
        <circle cx="130" cy="64" r="5" fill="#10b981" />
        {/* Beard */}
        <path d="M92 128 C94 176 166 176 168 128 C154 140 106 140 92 128 Z" fill="#e2e8f0" />
        {/* Eyes & Brows */}
        <circle cx="115" cy="112" r="4.5" fill="#111827" />
        <circle cx="145" cy="112" r="4.5" fill="#111827" />
        {isAngry ? (
          <>
            <path d="M104 100 L124 108" stroke="#1f2937" strokeWidth="4" strokeLinecap="round" />
            <path d="M156 100 L136 108" stroke="#1f2937" strokeWidth="4" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M106 103 Q115 97 124 103" stroke="#1f2937" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M136 103 Q145 97 154 103" stroke="#1f2937" strokeWidth="3" fill="none" strokeLinecap="round" />
          </>
        )}
        {/* Hand holding Flare or Coal */}
        {isAngry ? (
          <g className="animate-coal-throw">
            <polygon points="180,155 215,148 228,176 205,200 174,186" fill="#1c1917" stroke="#ea580c" strokeWidth="3.5" />
            <circle cx="200" cy="174" r="10" fill="#ea580c" opacity="0.7" />
          </g>
        ) : (
          <g>
            <rect x="184" y="138" width="12" height="62" rx="5" fill="#f59e0b" />
            <circle cx="190" cy="126" r="18" fill="#fef08a" opacity="0.9" />
            <circle cx="190" cy="126" r="9" fill="#10b981" />
          </g>
        )}
      </svg>
    );
  }

  // Default & December Hero: Detailed Illustrated Papá Noel (280px+ tall)
  return (
    <svg
      viewBox="0 0 260 300"
      className="w-[245px] h-[285px] sm:w-[275px] sm:h-[315px] drop-shadow-[0_18px_38px_rgba(0,0,0,0.68)]"
      aria-label={guardianName}
    >
      <defs>
        <radialGradient id="santaAura" cx="50%" cy="42%" r="56%">
          <stop offset="0%" stopColor={isAngry ? '#ea580c' : '#10b981'} stopOpacity="0.45" />
          <stop offset="100%" stopColor="#061a14" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="suitRed" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
        <radialGradient id="flareCore" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="130" cy="145" r="122" fill="url(#santaAura)" />

      {/* Red Coat Body */}
      <path d="M52 288 C58 186 202 186 208 288 Z" fill="url(#suitRed)" stroke="#fef08a" strokeWidth="2.5" />
      {/* White Fur Trim + Belt */}
      <rect x="118" y="198" width="24" height="90" fill="#f8fafc" />
      <rect x="64" y="236" width="132" height="20" rx="4" fill="#18181b" />
      <rect x="114" y="231" width="32" height="30" rx="5" fill="none" stroke="#f59e0b" strokeWidth="5" />

      {/* Santa Hat */}
      <path d="M84 96 C92 38 168 34 196 84 L176 96 Z" fill="url(#suitRed)" />
      <circle cx="198" cy="84" r="13" fill="#f8fafc" />
      <rect x="78" y="88" width="104" height="20" rx="10" fill="#f8fafc" />

      {/* Face */}
      <circle cx="130" cy="128" r="40" fill="#fed7aa" />
      <circle cx="106" cy="136" r="7" fill="#fca5a5" opacity="0.65" />
      <circle cx="154" cy="136" r="7" fill="#fca5a5" opacity="0.65" />

      {/* Fluffy Beard */}
      <path
        d="M86 134 C82 188 108 214 130 218 C152 214 178 188 174 134 C160 152 100 152 86 134 Z"
        fill="#f8fafc"
      />
      {/* Mustache */}
      <path d="M98 144 Q114 132 130 144 Q146 132 162 144 Q146 156 130 148 Q114 156 98 144 Z" fill="#ffffff" />
      {/* Nose */}
      <circle cx="130" cy="135" r="7" fill="#f87171" />

      {/* Eyes & Brows */}
      <circle cx="114" cy="121" r="4.8" fill="#111827" />
      <circle cx="146" cy="121" r="4.8" fill="#111827" />
      {isAngry ? (
        <>
          <path d="M101 108 L124 117" stroke="#f8fafc" strokeWidth="5" strokeLinecap="round" />
          <path d="M159 108 L136 117" stroke="#f8fafc" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="130" cy="157" rx="10" ry="7" fill="#7f1d1d" />
        </>
      ) : (
        <>
          <path d="M103 112 Q114 104 124 112" stroke="#f8fafc" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <path d="M136 112 Q146 104 157 112" stroke="#f8fafc" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <path d="M118 156 Q130 166 142 156" stroke="#991b1b" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      )}

      {/* Raised Arm + Magic Flare OR Giant Burning Coal */}
      <path d="M174 218 Q206 196 206 164" stroke="#dc2626" strokeWidth="22" strokeLinecap="round" fill="none" />
      <circle cx="206" cy="160" r="13" fill="#18181b" />

      {isAngry ? (
        <g>
          <polygon
            points="182,124 222,114 238,144 214,172 178,158"
            fill="#1c1917"
            stroke="#ea580c"
            strokeWidth="4"
          />
          <circle cx="208" cy="142" r="14" fill="#ea580c" opacity="0.75" />
          <circle cx="208" cy="142" r="6" fill="#fef08a" />
        </g>
      ) : (
        <g>
          <rect x="200" y="106" width="12" height="58" rx="4" fill="#f59e0b" stroke="#fef08a" strokeWidth="2" />
          <circle cx="206" cy="92" r="34" fill="url(#flareCore)" />
          <circle cx="206" cy="92" r="11" fill="#fef9c3" />
          {/* Sparks */}
          <line x1="206" y1="52" x2="206" y2="68" stroke="#fef08a" strokeWidth="3" strokeLinecap="round" />
          <line x1="172" y1="74" x2="184" y2="82" stroke="#10b981" strokeWidth="3" strokeLinecap="round" />
          <line x1="240" y1="74" x2="228" y2="82" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
          <line x1="176" y1="112" x2="188" y2="104" stroke="#fef08a" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="236" y1="112" x2="224" y2="104" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
