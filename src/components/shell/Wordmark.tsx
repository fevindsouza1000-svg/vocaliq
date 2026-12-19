export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden className="text-brass">
        {/* Five bars of a voice spectrum */}
        {[4, 9, 14, 19].map((x, i) => (
          <rect key={x} x={x - 1} y={[9, 4, 7, 11][i]} width="2" height={[6, 16, 10, 2.5][i]} rx="1" fill="currentColor" />
        ))}
      </svg>
      <span className="font-display text-[22px] leading-none tracking-tight text-paper">
        Vocal<span className="italic text-brass">IQ</span>
      </span>
    </span>
  );
}
