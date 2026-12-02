// Shown while the Monday numbers load: a small boat on a wave.
export default function BoatLoader() {
  return (
    <div
      className="loader-delay flex min-h-[60vh] flex-col items-center justify-center gap-3"
      role="status"
    >
      <svg
        width="120"
        height="72"
        viewBox="0 0 120 72"
        aria-hidden="true"
        className="overflow-hidden"
      >
        <g className="boat-bob">
          <path d="M38 40 L82 40 L74 52 L46 52 Z" fill="#13315c" />
          <rect x="58" y="16" width="3" height="24" fill="#13315c" />
          <path d="M61 18 L78 36 L61 36 Z" fill="#1f4e8c" />
        </g>
        <g className="wave-drift">
          <path
            d="M0 56 Q10 50 20 56 T40 56 T60 56 T80 56 T100 56 T120 56 T140 56 T160 56"
            fill="none"
            stroke="#1f4e8c"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      </svg>
      <p className="text-sm text-neutral-600">
        Loading this week&apos;s numbers…
      </p>
    </div>
  );
}
