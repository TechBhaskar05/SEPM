/**
 * FinTrack's mark: a rupee sign merging into an upward trend arrow.
 *
 * Drawn in `currentColor` so the surrounding brand container controls the
 * contrast in both light and dark mode.
 */
export default function BrandMark({ className = 'size-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 6.5h8" />
      <path d="M4 10.5h8" />
      <path d="M4 6.5c4 0 4 8 0 8h2.2l4.3 4.5" />
      <path d="M13.5 19 21 11.5" />
      <path d="M16 11.5h5v5" />
    </svg>
  );
}
