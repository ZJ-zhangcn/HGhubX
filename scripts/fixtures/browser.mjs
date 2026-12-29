// 浏览器测试共用的 Chromium 定位：BROWSER_EXECUTABLE 优先，其次常见安装路径；
// 都没命中时返回 undefined，交给 playwright 自己找（CI 用 playwright 缓存里的浏览器）。
import { access } from "node:fs/promises";

const CANDIDATES = [
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];

export async function resolveBrowserExecutable() {
  if (process.env.BROWSER_EXECUTABLE) return process.env.BROWSER_EXECUTABLE;
  for (const candidate of CANDIDATES) {
    if (await access(candidate).then(() => true, () => false)) return candidate;
  }
  return undefined;
}
