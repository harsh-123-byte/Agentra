export function BrandMark({
  className = "h-4 w-4",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Architectural A-frame legs */}
      <path
        d="M12 4.5L5.5 19.5M12 4.5L18.5 19.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Signal bridge crossbar */}
      <path
        d="M8.1 14.75C10.4 13.1 13.6 13.1 15.9 14.75"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* Agent core & triad anchor nodes */}
      <circle cx="12" cy="10.25" r="1.45" fill="currentColor" />
      <circle cx="12" cy="4.5" r="1.65" fill="currentColor" />
      <circle cx="5.5" cy="19.5" r="1.45" fill="currentColor" />
      <circle cx="18.5" cy="19.5" r="1.45" fill="currentColor" />
    </svg>
  );
}
