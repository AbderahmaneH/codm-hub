import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap flex flex-col items-start gap-4 py-28">
      <span className="eyebrow">Error 404 · Out of bounds</span>
      <h1 className="h-display text-6xl">Return to the map</h1>
      <p className="text-muted">This page doesn&apos;t exist or was moved.</p>
      <Link href="/" className="rounded bg-accent px-5 py-3 font-display font-bold uppercase tracking-[.12em] text-[#1b1300]">Back to home</Link>
    </div>
  );
}
