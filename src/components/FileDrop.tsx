"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, Film, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function FileDrop({ kind, file, onFile, maxMb, prompt }: { kind: "image" | "video"; file: File | null; onFile: (f: File | null, err?: string) => void; maxMb: number; prompt?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const accept = kind === "image" ? ["image/png", "image/jpeg", "image/webp"] : ["video/mp4", "video/webm", "video/quicktime"];
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function take(f: File | undefined) {
    if (!f) return;
    if (!accept.includes(f.type)) return onFile(null, kind === "image" ? "Use a PNG, JPG or WebP screenshot." : "Use an MP4, MOV or WebM video.");
    if (f.size > maxMb * 1024 * 1024) return onFile(null, `That file is over ${maxMb} MB. Compress or trim it first.`);
    onFile(f);
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}
      className={cn("relative flex min-h-[160px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-md border-2 border-dashed p-4 text-center transition-colors",
        over ? "border-accent bg-accent/5" : "border-line hover:border-accent/50")}
      onClick={() => input.current?.click()}
      role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") input.current?.click(); }}
    >
      <input ref={input} type="file" accept={accept.join(",")} className="hidden" onChange={(e) => take(e.target.files?.[0])} />
      {preview ? (
        <>
          {kind === "image"
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={preview} alt="Selected screenshot" className="max-h-72 w-auto rounded" />
            : <video src={preview} className="max-h-72 w-auto rounded" muted playsInline controls />}
          <button type="button" onClick={(e) => { e.stopPropagation(); onFile(null); }} className="absolute right-2 top-2 rounded bg-bg/80 p-1.5 text-muted hover:text-fg" aria-label="Remove file"><X className="h-4 w-4" /></button>
          <span className="text-xs text-muted">{file?.name} · {((file?.size ?? 0) / 1024 / 1024).toFixed(1)} MB</span>
        </>
      ) : (
        <>
          {kind === "image" ? <ImagePlus className="h-8 w-8 text-accent" /> : <Film className="h-8 w-8 text-accent" />}
          <p className="font-semibold">{prompt ?? (kind === "image" ? "Drop your Gunsmith screenshot" : "Drop your clip")} or tap to choose</p>
          <p className="text-xs text-muted">{kind === "image" ? "PNG, JPG or WebP" : "MP4, MOV or WebM"} · up to {maxMb} MB</p>
        </>
      )}
    </div>
  );
}
