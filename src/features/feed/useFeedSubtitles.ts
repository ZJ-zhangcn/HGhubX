import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { subtitle } from "../../shared/api/api";
import type { PlaySubtitle } from "../../shared/api/types";
import { getLocale } from "../../shared/i18n";
import { readSubtitleFile } from "../playback/subtitleFile";
import { parseThumbnailVtt, type ThumbCue } from "../playback/thumbnailTrack";

const NO_SUBS: PlaySubtitle[] = [];
/** 记忆用的轨道标识：按 lang 记，切集后轨道顺序/数量变了也能找回同一条；本地导入用单独标记。 */
const OFF = "";
const LOCAL = "__local__";
const MAX_LOCAL_SUBS = 4;

function pickTrack(subs: PlaySubtitle[], remembered: string | null): number {
  if (!subs.length || remembered === OFF) return -1;
  if (remembered === LOCAL) {
    const i = subs.findIndex((s) => s.local);
    if (i >= 0) return i;
  } else if (remembered) {
    const i = subs.findIndex((s) => s.lang === remembered);
    if (i >= 0) return i;
  }
  /* 没手动选过（或记忆的轨这集没有）：UI 语言 → default 轨 → 第一轨。 */
  const ui = getLocale().toLowerCase().split("-")[0];
  let i = subs.findIndex((s) => { const l = s.lang?.toLowerCase() ?? ""; return l === ui || l.split("-")[0] === ui; });
  if (i < 0) i = subs.findIndex((s) => s.default);
  return i >= 0 ? i : 0;
}

/**
 * 外挂字幕与缩略图预览：源声明的轨 + 本地导入（按 `vidKey` 记忆，调用方须带源修订前缀）；
 * 记住用户选的轨（按 lang），切集沿用。
 */
export function useFeedSubtitles(vidKey: string, playKey: string, remoteSubs: PlaySubtitle[] | undefined, thumbsUrl: string | undefined) {
  const [localSubs, setLocalSubs] = useState<Map<string, PlaySubtitle>>(new Map());
  const localSub = localSubs.get(vidKey) ?? null;
  const localUrls = useRef(new Set<string>());
  useEffect(() => () => { localUrls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);
  const remote = remoteSubs ?? NO_SUBS;
  const subs = useMemo(() => (localSub ? [...remote, localSub] : remote), [remote, localSub]);
  const remembered = useRef<string | null>(null);
  const [subtitleTrack, setSubtitleTrack] = useState(-1);
  useEffect(() => { setSubtitleTrack(pickTrack(subs, remembered.current)); }, [playKey, subs]);
  const cycleSubtitle = useCallback(() => {
    if (!subs.length) return;
    setSubtitleTrack((cur) => {
      const next = cur + 1 >= subs.length ? -1 : cur + 1;
      remembered.current = next < 0 ? OFF : subs[next].local ? LOCAL : subs[next].lang;
      return next;
    });
  }, [subs]);
  /* 缩略图预览：源给了 thumbnails VTT 才拉，切集重拉。 */
  const [thumbCues, setThumbCues] = useState<ThumbCue[]>([]);
  useEffect(() => {
    setThumbCues([]);
    if (!thumbsUrl) return;
    let alive = true;
    fetch(subtitle(thumbsUrl))
      .then((r) => (r.ok ? r.text() : ""))
      .then((t) => { if (alive && t) setThumbCues(parseThumbnailVtt(t, thumbsUrl)); })
      .catch(() => {});
    return () => { alive = false; };
  }, [thumbsUrl]);
  const importSubtitle = useCallback(async (file?: File) => {
    if (!file) return;
    try {
      const { label, lang, url } = await readSubtitleFile(file);
      localUrls.current.add(url);
      setLocalSubs((prev) => {
        const next = new Map(prev);
        next.delete(vidKey); // 重导入视为最新，插入到末尾
        next.set(vidKey, { label, lang, url, local: true });
        for (const [key, old] of next) {
          if (next.size <= MAX_LOCAL_SUBS) break;
          next.delete(key);
          URL.revokeObjectURL(old.url);
          localUrls.current.delete(old.url);
        }
        return next;
      });
      remembered.current = LOCAL;
    } catch { /* 读取失败保持现状 */ }
  }, [vidKey]);
  /* 控制栏与手动导入的 props 一并返回，调用方一行展开，不必在页面里再拼一遍。 */
  const chromeProps = {
    subtitleOn: subtitleTrack >= 0,
    subtitleLabel: subtitleTrack >= 0 ? subs[subtitleTrack]?.label : undefined,
    hasSubtitleTracks: subs.length > 0,
    onCycleSubtitle: cycleSubtitle,
    onImportSubtitle: importSubtitle,
    thumbnails: thumbCues,
  };
  return { subs, subtitleTrack, hasThumbnails: thumbCues.length > 0, chromeProps };
}
