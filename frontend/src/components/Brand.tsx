export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 36 36"
      role="img"
      aria-label="SourceTrail mark"
    >
      <rect width="36" height="36" rx="10" fill="#B54B2B" />
      <path
        d="M9 25.5L17.5 18L25.5 21.5"
        fill="none"
        stroke="#F8F4EA"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M17.5 18L22 9.5" fill="none" stroke="#F8F4EA" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="9" cy="25.5" r="2.7" fill="#F8F4EA" />
      <circle cx="17.5" cy="18" r="3" fill="#F8F4EA" />
      <circle cx="22" cy="9.5" r="2.7" fill="#F8F4EA" />
      <circle cx="25.5" cy="21.5" r="2.7" fill="#F8F4EA" />
    </svg>
  );
}
