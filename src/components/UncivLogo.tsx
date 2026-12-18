export function UncivLogo({ className = 'h-7 w-7' }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="32,3 57,17.5 57,46.5 32,61 7,46.5 7,17.5"
        fill="#1e3a5f"
        stroke="#d4af37"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <polygon
        points="32,10 51,21 51,43 32,54 13,43 13,21"
        fill="#142b47"
        stroke="#d4af37"
        strokeOpacity="0.48"
        strokeWidth="1.25"
      />
      <path
        d="M19 41 L22 25 L28 31 L32 21 L36 31 L42 25 L45 41 Z"
        fill="#d4af37"
        stroke="#fef3c7"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="20" y="42.5" width="24" height="3.5" rx="1.5" fill="#f3d673" />
    </svg>
  );
}
