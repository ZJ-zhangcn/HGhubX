import assert from "node:assert/strict";
import { createServer } from "vite";

const vite = await createServer({ root: new URL("../", import.meta.url).pathname, server: { middlewareMode: true }, appType: "custom" });
try {
  const { parseThumbnailVtt, pickThumbCue } = await vite.ssrLoadModule("/src/features/playback/thumbnailTrack.ts");
  const vtt = "WEBVTT\n\n00:00:00.000 --> 00:00:05.000\nsprite.jpg#xywh=0,0,160,90\n\n00:00:05.000 --> 00:00:10.000\nsprite.jpg#xywh=160,0,160,90\n\n00:00:10.000 --> 00:00:15.000\nhttps://cdn.example/s2.jpg#xywh=0,90,320,180\n";
  const cues = parseThumbnailVtt(vtt, "https://cdn.example/vtt/t.vtt");
  assert.equal(cues.length, 3);
  assert.equal(cues[0].url, "https://cdn.example/vtt/sprite.jpg");
  assert.equal(cues[1].x, 160);
  assert.equal(pickThumbCue(cues, 0).x, 0);
  assert.equal(pickThumbCue(cues, 7).x, 160);
  assert.equal(pickThumbCue(cues, 12).w, 320);
  assert.equal(pickThumbCue(cues, 999).w, 320);
  console.log("thumbnail-track: ok");
} finally {
  await vite.close();
}
