import assert from "node:assert/strict";
import { createServer } from "vite";

const vite = await createServer({ root: new URL("../", import.meta.url).pathname, server: { middlewareMode: true }, appType: "custom" });
try {
  const { toVtt, subtitleLangFromName } = await vite.ssrLoadModule("/src/features/playback/subtitleFile.ts");
  assert.deepEqual(subtitleLangFromName("SNOS-461.chs.srt"), { lang: "zh-CN", label: "简体中文" });
  assert.deepEqual(subtitleLangFromName("movie.zh-Hant.ass"), { lang: "zh-TW", label: "繁体中文" });
  assert.deepEqual(subtitleLangFromName("ep01.eng.srt"), { lang: "en", label: "English" });
  assert.equal(subtitleLangFromName("SNOS-461.srt"), null);
  const srt = "1\r\n00:00:01,000 --> 00:00:03,500\r\n你好\r\n\r\n2\r\n00:00:04,000 --> 00:00:06,000\r\n世界\r\n";
  const vtt = toVtt(srt);
  assert.ok(vtt.startsWith("WEBVTT\n\n"));
  assert.ok(vtt.includes("00:00:01.000 --> 00:00:03.500"));
  assert.ok(!vtt.includes(","), "comma timestamps must be converted");
  assert.equal(toVtt(vtt), vtt, "vtt passthrough");
  const shortHour = toVtt("1\n0:00:01,250 --> 0:00:02,000\n单数字小时\n");
  assert.ok(shortHour.includes("00:00:01.250 --> 00:00:02.000"), shortHour);
  console.log("subtitle-file: ok");
} finally {
  await vite.close();
}
