//! 外挂字幕拉取（`/sub` 路由）：插件在 playback 里声明字幕轨，前端经本地协议取文本，
//! 避免 WebView 直连字幕 CDN 时的 CORS / 防盗链问题。分片与 key 的请求头作用域沿用当前播放会话。
//!
//! 和 `media_range` / `media_referer` 一样放在 `media/` 之外的顶层，路由只留一行给 `media::handle_body`。

use crate::media::proxy_err_status;
use crate::media_range::{respond_body, respond_error, MediaBody};
use tauri::http::Response;

/// 单份字幕上限，防止误把视频/大文件当字幕拉进 WebView。
const MAX_SUBTITLE_BYTES: usize = 2 * 1024 * 1024;

/// `/sub` 路由入口：只接受上游 https 地址，返回 `text/vtt`。
pub(crate) async fn respond_subtitle(url: &str) -> Response<MediaBody> {
    match load_subtitle(url).await {
        Ok(bytes) => respond_body(200, "text/vtt; charset=utf-8", MediaBody::Owned(bytes), "no-store"),
        Err(e) => respond_error(proxy_err_status(&e), e),
    }
}

/// 取字幕原文（WebVTT / SRT 由前端按 `<track>` 解析）；只接受上游 https 地址。
async fn load_subtitle(url: &str) -> Result<Vec<u8>, String> {
    let parsed = url::Url::parse(url).map_err(|_| "HTTP 400 invalid subtitle url".to_string())?;
    if !crate::media_referer::strict_https_target_ok(&parsed) {
        return Err("HTTP 400 subtitle url must be https".to_string());
    }
    let (_final_url, _ctype, bytes) = crate::net::fetch_bytes_with_url(url).await?;
    if bytes.len() > MAX_SUBTITLE_BYTES {
        return Err("HTTP 413 subtitle too large".to_string());
    }
    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn rejects_non_https_subtitle_url() {
        assert!(load_subtitle("http://example.com/a.vtt").await.is_err());
        assert!(load_subtitle("not a url").await.is_err());
    }
}
