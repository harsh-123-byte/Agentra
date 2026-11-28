export function BrandMark({
  className = "h-4 w-4",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2v20" />
      <path d="M12 7L6.5 3.5v7L12 7z" />
      <path d="M12 7l5.5-3.5v7L12 7z" />
      <path d="M5 11.5v7l7 3.5" />
      <path d="M19 11.5v7L12 22" />
      <path d="M5 11.5h14" />
    </svg>
  );
}
