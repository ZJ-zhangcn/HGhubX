import { useSyncExternalStore, type ReactNode } from "react";
import { cover, fmtTime } from "../../shared/api/api";
import { pickThumbCue, type ThumbCue } from "../playback/thumbnailTrack";

export type ScrubPreview = number | null;

export type ScrubPreviewStore = {
  getSnapshot: () => ScrubPreview;
  subscribe: (listener: () => void) => () => void;
  set: (next: ScrubPreview) => void;
};

/** Keeps 60–120 Hz scrub preview fractions out of Feed's page-sized React state tree. */
export function createScrubPreviewStore(): ScrubPreviewStore {
  let value: ScrubPreview = null;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => value,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    set: (next) => {
      const normalized = next !== null && Number.isFinite(next) ? Math.max(0, Math.min(1, next)) : null;
      if (normalized === value) return;
      value = normalized;
      listeners.forEach((listener) => listener());
    },
  };
}

const noopSubscribe = () => () => {};
const nullSnapshot = () => null;

export function ScrubTimePill({ previewStore, fallbackPct = null, duration, thumbnails }: {
  previewStore?: ScrubPreviewStore;
  fallbackPct?: number | null;
  duration: number;
  thumbnails?: ThumbCue[];
}) {
  const livePct = useSyncExternalStore(
    previewStore ? previewStore.subscribe : noopSubscribe,
    previewStore ? previewStore.getSnapshot : nullSnapshot,
    nullSnapshot,
  );
  const pct = livePct ?? fallbackPct;
  if (pct === null) return null;
  const cue = thumbnails?.length ? pickThumbCue(thumbnails, pct * (duration || 0)) : null;
  const scale = cue ? Math.min(1, 160 / cue.w) : 1;
  /* 跟着手指走，但左右各留半宽不贴出屏幕；无缩略图时按时间胶囊的半宽估算。 */
  const half = Math.round((cue ? cue.w * scale : 120) / 2);
  return (
    <div className="absolute bottom-full mb-2 flex flex-col items-center pointer-events-none elev-2"
      style={{ left: `clamp(${half}px, ${pct * 100}%, calc(100% - ${half}px))`, transform: "translateX(-50%)" }}>
      {cue && (
        <div className="mb-1 rounded-lg overflow-hidden shadow-lg" style={{ width: Math.round(cue.w * scale), height: Math.round(cue.h * scale), position: "relative", background: "#000" }}>
          <img
            src={cover(cue.url)}
            alt=""
            draggable={false}
            style={{ position: "absolute", left: -cue.x * scale, top: -cue.y * scale, transform: `scale(${scale})`, transformOrigin: "0 0", maxWidth: "none" }}
          />
        </div>
      )}
      <div
        className="px-3 py-1 rounded-full hg-chip-strong text-[13px] font-bold tabular-nums whitespace-nowrap"
        style={{ background: "rgba(14,18,25,.92)", boxShadow: "0 4px 16px rgba(0,0,0,.45), inset 0 0 0 1px rgba(255,255,255,.14)" }}
      >
        <span className="text-white">{fmtTime(pct * (duration || 0))}</span>
        <span className="hg-ink-4 font-medium"> / {fmtTime(duration)}</span>
      </div>
    </div>
  );
}

export function ScrubOrFallbackTime({ previewStore, duration, fallback }: {
  previewStore: ScrubPreviewStore;
  duration: number;
  fallback: ReactNode;
}) {
  const pct = useSyncExternalStore(previewStore.subscribe, previewStore.getSnapshot, previewStore.getSnapshot);
  return pct !== null ? <span>{fmtTime(pct * (duration || 0))}</span> : <>{fallback}</>;
}
