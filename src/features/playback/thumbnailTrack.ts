export type ThumbCue = { start: number; end: number; url: string; x: number; y: number; w: number; h: number };

const MAX_THUMB_CUES = 5000;

const parseTs = (s: string) => {
  const [h, m, rest] = s.split(":");
  const [sec, ms] = rest.split(".");
  return Number(h) * 3600 + Number(m) * 60 + Number(sec) + Number((ms ?? "0").padEnd(3, "0").slice(0, 3)) / 1000;
};

/** 解析 WebVTT 缩略图轨；sprite 地址按 VTT 地址补全为绝对 URL。 */
export function parseThumbnailVtt(text: string, vttUrl: string): ThumbCue[] {
  const out: ThumbCue[] = [];
  // ponytail: 5000 条封顶（≈28 小时），超长的 VTT 只取前面，防止解析/二分表被灌爆；真遇到更长的剧再说。
  for (const block of text.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const ti = lines.findIndex((l) => l.includes("-->"));
    if (ti < 0) continue;
    const [a, b] = lines[ti].split("-->").map((s) => s.trim().split(/\s+/)[0]);
    const ref = lines[ti + 1];
    if (!ref) continue;
    const [rawUrl, frag = ""] = ref.split("#");
    let url: string;
    try { url = new URL(rawUrl, vttUrl).toString(); } catch { continue; }
    const m = /xywh=(\d+),(\d+),(\d+),(\d+)/.exec(frag);
    out.push({ start: parseTs(a), end: parseTs(b), url, x: m ? +m[1] : 0, y: m ? +m[2] : 0, w: m ? +m[3] : 160, h: m ? +m[4] : 90 });
    if (out.length >= MAX_THUMB_CUES) break;
  }
  return out;
}

/** 取 `start <= t` 的最后一条 cue（cue 按时间升序）。 */
export function pickThumbCue(cues: ThumbCue[], t: number): ThumbCue | null {
  let lo = 0, hi = cues.length - 1, hit = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= t) { hit = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return hit >= 0 ? cues[hit] : cues[0] ?? null;
}
