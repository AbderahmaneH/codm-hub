/**
 * Browser-side media processing, so uploads stay small on the free Supabase plan.
 *
 * Screenshots: decoded and redrawn on a canvas, then saved as WebP (JPEG on old Safari).
 * Redrawing strips EXIF metadata such as GPS location, and anything that isn't a real
 * image fails to decode, so disguised files never get uploaded.
 *
 * Clips: played into a canvas at a lower resolution and recorded with MediaRecorder,
 * which trims to 30 seconds and re-encodes at a modest bitrate in one pass.
 */
import { CLIP_MAX_SECONDS, MAX_CLIP_MB, MAX_SCREENSHOT_MB } from "./constants";

const MAX_IMAGE_SIDE = 1920;
const MAX_VIDEO_SIDE = 960;
const VIDEO_BPS = 1_400_000;
const AUDIO_BPS = 96_000;

function canvasToBlob(c: HTMLCanvasElement, type: string, q: number) {
  return new Promise<Blob | null>((res) => c.toBlob(res, type, q));
}

export async function compressImage(file: File): Promise<File> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("That file isn't a valid image. Use a PNG, JPG or WebP screenshot.");
  }
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close();

  let blob = await canvasToBlob(c, "image/webp", 0.8);
  // Safari before 16 ignores WebP and silently returns PNG
  if (!blob || blob.type !== "image/webp") blob = await canvasToBlob(c, "image/jpeg", 0.82);
  if (!blob) throw new Error("Couldn't process that image. Try another screenshot.");
  if (blob.size > MAX_SCREENSHOT_MB * 1024 * 1024) throw new Error(`That image is still over ${MAX_SCREENSHOT_MB} MB after compression. Try a smaller screenshot.`);
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `screenshot.${ext}`, { type: blob.type });
}

export interface VideoInfo { duration: number; width: number; height: number }

export function probeVideo(file: File): Promise<VideoInfo> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = (fn: () => void) => { URL.revokeObjectURL(url); v.removeAttribute("src"); fn(); };
    v.preload = "metadata"; v.muted = true; v.playsInline = true;
    v.onerror = () => done(() => reject(new Error("Couldn't read that video. Use an MP4, MOV or WebM file.")));
    v.onloadedmetadata = () => {
      const finish = () => done(() => resolve({ duration: v.duration, width: v.videoWidth, height: v.videoHeight }));
      if (Number.isFinite(v.duration)) return finish();
      // Some recordings report Infinity until you seek to the end
      v.ontimeupdate = () => { v.ontimeupdate = null; finish(); };
      v.currentTime = 1e9;
    };
    v.src = url;
  });
}

function recorderMime() {
  if (typeof MediaRecorder === "undefined") return null;
  const types = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  return types.find((t) => MediaRecorder.isTypeSupported(t)) ?? null;
}

export function canCompressVideo() {
  return typeof document !== "undefined" && "captureStream" in HTMLCanvasElement.prototype && !!recorderMime();
}

/** Re-encode `length` seconds of `file` starting at `start`. Real-time: a 30s clip takes about 30s. */
export async function compressVideo(file: File, start: number, onProgress: (p: number) => void): Promise<File> {
  const mime = recorderMime();
  if (!mime) throw new Error("This browser can't compress video.");
  const info = await probeVideo(file);
  const length = Math.min(CLIP_MAX_SECONDS, info.duration - start);
  const scale = Math.min(1, MAX_VIDEO_SIDE / Math.max(info.width, info.height));
  const w = Math.round((info.width * scale) / 2) * 2;
  const h = Math.round((info.height * scale) / 2) * 2;

  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.playsInline = true; video.preload = "auto"; video.src = url;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  // Route the soundtrack into the recording only, so the user doesn't hear it play
  let audio: AudioContext | null = null;
  const tracks = [...canvas.captureStream(30).getVideoTracks()];
  try {
    audio = new AudioContext();
    const src = audio.createMediaElementSource(video);
    const dest = audio.createMediaStreamDestination();
    src.connect(dest);
    tracks.push(...dest.stream.getAudioTracks());
    await audio.resume();
  } catch { video.muted = true; }

  const stream = new MediaStream(tracks);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: VIDEO_BPS, audioBitsPerSecond: AUDIO_BPS });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };

  const cleanup = () => {
    stream.getTracks().forEach((t) => t.stop());
    audio?.close().catch(() => {});
    video.pause(); video.removeAttribute("src"); video.load();
    URL.revokeObjectURL(url);
  };

  try {
    if (video.readyState < 2) {
      await new Promise<void>((res, rej) => { video.onloadeddata = () => res(); video.onerror = () => rej(new Error("Couldn't read that video.")); });
    }
    video.currentTime = start;
    await new Promise<void>((res) => { video.onseeked = () => res(); });

    const finished = new Promise<void>((res) => { rec.onstop = () => res(); });
    rec.start(1000);
    try { await video.play(); } catch { video.muted = true; await video.play(); }

    await new Promise<void>((res, rej) => {
      const end = start + length;
      let last = performance.now();
      let lastT = video.currentTime;
      const stall = setInterval(() => {
        if (video.currentTime !== lastT) { lastT = video.currentTime; last = performance.now(); return; }
        if (performance.now() - last > 8000) { clearInterval(stall); rej(new Error("Compression stalled. Keep this tab open and on screen while it runs.")); }
      }, 1000);
      const draw = () => {
        ctx.drawImage(video, 0, 0, w, h);
        onProgress(Math.min(1, (video.currentTime - start) / length));
        if (video.currentTime >= end || video.ended) { clearInterval(stall); return res(); }
        if ("requestVideoFrameCallback" in video) video.requestVideoFrameCallback(draw);
        else requestAnimationFrame(draw);
      };
      draw();
    });
    rec.stop();
    await finished;
  } finally {
    cleanup();
  }

  const type = mime.split(";")[0];
  const blob = new Blob(chunks, { type });
  if (blob.size > MAX_CLIP_MB * 1024 * 1024) throw new Error(`The clip is still over ${MAX_CLIP_MB} MB after compression. Try a shorter section.`);
  onProgress(1);
  return new File([blob], `clip.${type === "video/mp4" ? "mp4" : "webm"}`, { type });
}
