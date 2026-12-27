/** 把 SRT 文本转成 WebVTT（已是 VTT 则原样返回）。 */
export function toVtt(text: string): string {
  const body = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (/^WEBVTT/.test(body.trimStart())) return body;
  return `WEBVTT\n\n${body.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2").trim()}\n`;
}

/** 读取用户选择的字幕文件，返回可直接给 `<track>` 用的 blob 地址与显示名。 */
export async function readSubtitleFile(file: File): Promise<{ label: string; lang: string; url: string }> {
  const vtt = toVtt(await file.text());
  const label = file.name.replace(/\.[^.]+$/, "").slice(0, 32) || "字幕";
  return { label, lang: "und", url: URL.createObjectURL(new Blob([vtt], { type: "text/vtt" })) };
}
