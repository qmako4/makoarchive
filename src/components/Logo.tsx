/** Geometric "MA" monogram — original mark for MakoArchive. */
export function Monogram({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <rect width="32" height="32" rx="8" className="fill-ink dark:fill-paper" />
      <g fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-paper dark:stroke-ink">
        <path d="M7 23V9l5 8 5-8v14" />
        <path d="M18.5 23 22 9l3.5 14M19.6 18.5h4.8" />
      </g>
    </svg>
  );
}

export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <a
      href="/"
      onClick={(e) => {
        if (onClick) {
          e.preventDefault();
          onClick();
        }
      }}
      className="flex items-center gap-2.5"
      aria-label="MakoArchive home"
    >
      <Monogram />
      <span className="font-serif text-[1.55rem] leading-none tracking-tight">
        Mako<span className="italic">Archive</span>
      </span>
    </a>
  );
}
