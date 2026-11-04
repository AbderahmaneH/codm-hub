/** Shown instantly while a page loads: a spinning reticle instead of a frozen screen. */
export default function Loading() {
  return (
    <div className="grid min-h-[60dvh] place-items-center" role="status" aria-label="Loading">
      <div className="relative h-16 w-16">
        <svg viewBox="0 0 64 64" className="absolute inset-0 animate-sweep [animation-duration:1.2s]" aria-hidden>
          <circle cx="32" cy="32" r="24" fill="none" stroke="rgb(var(--line))" strokeWidth="2" />
          <path d="M32 8a24 24 0 0 1 24 24" fill="none" stroke="rgb(var(--accent))" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <svg viewBox="0 0 64 64" className="absolute inset-0" aria-hidden>
          <path d="M32 18v8M32 38v8M18 32h8M38 32h8" stroke="rgb(var(--accent))" strokeWidth="2" />
          <circle cx="32" cy="32" r="2" fill="rgb(var(--heat))" />
        </svg>
      </div>
    </div>
  );
}
