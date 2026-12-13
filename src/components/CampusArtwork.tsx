export function HeroCampusIllustration() {
  return (
    <svg viewBox="0 0 400 412" fill="none" style={{ width: "100%", height: "100%", display: "block" }} aria-hidden="true">
      <defs>
        <linearGradient id="skyWash" x1="0" y1="0" x2="400" y2="412" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6EEFF" />
          <stop offset="55%" stopColor="#D4E2FF" />
          <stop offset="100%" stopColor="#B8D0FF" />
        </linearGradient>
        <linearGradient id="archGlass" x1="120" y1="90" x2="280" y2="310" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2B67F6" />
          <stop offset="100%" stopColor="#0C266D" />
        </linearGradient>
      </defs>
      <rect width="400" height="412" fill="url(#skyWash)" />
      {/* Sunlit architectural halo */}
      <circle cx="315" cy="86" r="56" fill="#FFFFFF" fillOpacity="0.68" />
      <circle cx="315" cy="86" r="34" fill="#FFFFFF" fillOpacity="0.85" />
      {/* Subtle clouds */}
      <ellipse cx="96" cy="82" rx="44" ry="14" fill="#FFFFFF" fillOpacity="0.6" />
      <ellipse cx="128" cy="76" rx="28" ry="11" fill="#FFFFFF" fillOpacity="0.7" />
      {/* Campus main building */}
      <path d="M52 292V164L200 104L348 164V292H52Z" fill="#FFFFFF" fillOpacity="0.92" />
      <path d="M74 292V176L200 124L326 176V292H74Z" fill="#F4F8FF" />
      {/* Pediment & Clock emblem */}
      <path d="M118 164L200 128L282 164H118Z" fill="#DCE8FF" />
      <circle cx="200" cy="150" r="10" fill="#1B5CFF" />
      <circle cx="200" cy="150" r="5" fill="#FFFFFF" />
      {/* Tall glass windows & entrance colonnade */}
      <rect x="96" y="186" width="28" height="68" rx="6" fill="#CBE0FF" />
      <rect x="136" y="186" width="28" height="68" rx="6" fill="#CBE0FF" />
      <rect x="236" y="186" width="28" height="68" rx="6" fill="#CBE0FF" />
      <rect x="276" y="186" width="28" height="68" rx="6" fill="#CBE0FF" />
      {/* Central arched gate */}
      <path d="M174 292V208C174 193.64 185.64 182 200 182C214.36 182 226 193.64 226 208V292H174Z" fill="url(#archGlass)" />
      <path d="M182 292V212C182 202.06 190.06 194 200 194C209.94 194 218 202.06 218 212V292H182Z" fill="#4E87FF" fillOpacity="0.45" />
      {/* Courtyard steps & trees */}
      <rect x="24" y="292" width="352" height="120" fill="#D5E3FF" />
      <rect x="148" y="292" width="104" height="14" rx="4" fill="#FFFFFF" />
      <rect x="136" y="306" width="128" height="14" rx="4" fill="#EDF3FF" />
      <circle cx="52" cy="258" r="26" fill="#8DB4FF" fillOpacity="0.7" />
      <circle cx="348" cy="252" r="30" fill="#8DB4FF" fillOpacity="0.7" />
      <rect x="49" y="274" width="6" height="22" rx="3" fill="#4B6FB8" />
      <rect x="345" y="272" width="6" height="24" rx="3" fill="#4B6FB8" />
    </svg>
  );
}

export function CampusSpaceIllustration({ kind }: { kind: "lab" | "sports" | "library" }) {
  if (kind === "lab") {
    return (
      <svg viewBox="0 0 360 365" fill="none" style={{ width: "100%", height: "100%", display: "block" }} aria-hidden="true">
        <defs>
          <linearGradient id="labBg" x1="0" y1="0" x2="360" y2="365" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ECEAFF" />
            <stop offset="100%" stopColor="#D7E5FF" />
          </linearGradient>
        </defs>
        <rect width="360" height="365" fill="url(#labBg)" />
        <rect x="44" y="44" width="272" height="156" rx="18" fill="#FFFFFF" fillOpacity="0.72" />
        {/* Lab shelves & glass flasks */}
        <rect x="70" y="220" width="220" height="14" rx="7" fill="#0F2C6B" fillOpacity="0.16" />
        <path d="M126 112H154L168 188C169 194 164 200 158 200H122C116 200 111 194 112 188L126 112Z" fill="#FFFFFF" stroke="#1B5CFF" strokeWidth="4" />
        <path d="M120 164H160L165 188C166 193 162 197 157 197H123C118 197 114 193 115 188L120 164Z" fill="#3B7BFF" fillOpacity="0.82" />
        {/* Microscope */}
        <path d="M214 96L236 104L222 148L200 140L214 96Z" fill="#0A2259" />
        <path d="M226 124C244 132 250 154 240 174C234 186 220 194 202 194" stroke="#1B5CFF" strokeWidth="8" strokeLinecap="round" />
        <rect x="184" y="192" width="70" height="12" rx="6" fill="#0A2259" />
        <circle cx="144" cy="90" r="8" fill="#60A5FA" />
        <circle cx="158" cy="76" r="5" fill="#93C5FD" />
      </svg>
    );
  }

  if (kind === "sports") {
    return (
      <svg viewBox="0 0 360 180" fill="none" style={{ width: "100%", height: "100%", display: "block" }} aria-hidden="true">
        <defs>
          <linearGradient id="sportBg" x1="0" y1="0" x2="360" y2="180" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E6EEFF" />
            <stop offset="100%" stopColor="#CFE0FF" />
          </linearGradient>
        </defs>
        <rect width="360" height="180" fill="url(#sportBg)" />
        <path d="M24 148C86 110 274 110 336 148V180H24V148Z" fill="#2563EB" fillOpacity="0.18" />
        <path d="M52 162C110 128 250 128 308 162" stroke="#1B5CFF" strokeWidth="3" strokeDasharray="6 6" />
        <circle cx="180" cy="76" r="34" fill="#FFFFFF" fillOpacity="0.85" stroke="#1B5CFF" strokeWidth="4" />
        <path d="M154 64C168 74 192 74 206 64M154 88C168 78 192 78 206 88M180 42V110" stroke="#1B5CFF" strokeWidth="3" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 360 180" fill="none" style={{ width: "100%", height: "100%", display: "block" }} aria-hidden="true">
      <defs>
        <linearGradient id="libBg" x1="0" y1="0" x2="360" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EAE6FF" />
          <stop offset="100%" stopColor="#D6E4FF" />
        </linearGradient>
      </defs>
      <rect width="360" height="180" fill="url(#libBg)" />
      {/* Sunlit library books */}
      <rect x="64" y="132" width="232" height="10" rx="5" fill="#0A2259" fillOpacity="0.22" />
      <rect x="86" y="54" width="28" height="78" rx="5" fill="#1B5CFF" />
      <rect x="118" y="64" width="26" height="68" rx="5" fill="#0A2259" />
      <rect x="148" y="48" width="32" height="84" rx="5" fill="#FFFFFF" stroke="#1B5CFF" strokeWidth="3" />
      <rect x="184" y="68" width="28" height="64" rx="5" fill="#60A5FA" />
      <rect x="218" y="56" width="28" height="76" rx="5" fill="#1D4ED8" transform="rotate(-8 218 56)" />
    </svg>
  );
}
