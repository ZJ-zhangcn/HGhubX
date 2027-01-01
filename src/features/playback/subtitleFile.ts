/** 把 SRT 文本转成 WebVTT（已是 VTT 则原样返回）。 */
export function toVtt(text: string): string {
  const body = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (/^WEBVTT/.test(body.trimStart())) return body;
  /* SRT 常见 `0:00:01,000` 这种单位数小时，先补零再换逗号。 */
  const cues = body.replace(/(\d{1,2}):(\d{2}):(\d{2}),(\d{3})/g, (_, h, m, s, ms) => `${h.padStart(2, "0")}:${m}:${s}.${ms}`);
  return `WEBVTT\n\n${cues.trim()}\n`;
}

/** 按 UTF-8 解码，失败再退回 GBK（国内 SRT 常见 GB18030 编码）。 */
async function decodeText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    try { return new TextDecoder("gbk").decode(buf); } catch { return new TextDecoder().decode(buf); }
  }
}

/** 本地导入字幕：从文件名识别语言，显示语言名而不是整串文件名。 */
const SUB_LANG_RULES: Array<[RegExp, string, string]> = [
  [/(?:^|[\s._\-[\]()])(?:cht|zh[-_]?(?:tw|hk|hant)|hant)(?:$|[\s._\-[\]()])|繁体|繁體|繁中/i, "zh-TW", "繁体中文"],
  [/(?:^|[\s._\-[\]()])(?:chs|zh[-_]?(?:cn|sg|hans)|hans|chi|sc)(?:$|[\s._\-[\]()])|简体|简中|中文|中字/i, "zh-CN", "简体中文"],
  [/(?:^|[\s._\-[\]()])(?:ja|jp|jpn|japanese)(?:$|[\s._\-[\]()])|日本語|日文|日语/i, "ja", "日本語"],
  [/(?:^|[\s._\-[\]()])(?:ko|kor|korean)(?:$|[\s._\-[\]()])|韩文|韩语|한국어/i, "ko", "한국어"],
  [/(?:^|[\s._\-[\]()])(?:en|eng|english)(?:$|[\s._\-[\]()])/i, "en", "English"],
];

export function subtitleLangFromName(name: string): { lang: string; label: string } | null {
  const stem = String(name || "").replace(/\.[^.]+$/, "");
  for (const [re, lang, label] of SUB_LANG_RULES) {
    if (re.test(stem)) return { lang, label };
  }
  return null;
}

/** 读取用户选择的字幕文件，返回可直接给 `<track>` 用的 blob 地址与显示名。 */
export async function readSubtitleFile(file: File): Promise<{ label: string; lang: string; url: string }> {
  const vtt = toVtt(await decodeText(file));
  const named = subtitleLangFromName(file.name);
  const label = named ? named.label : (file.name.replace(/\.[^.]+$/, "").slice(0, 32) || "字幕");
  return { label, lang: named ? named.lang : "und", url: URL.createObjectURL(new Blob([vtt], { type: "text/vtt" })) };
}
