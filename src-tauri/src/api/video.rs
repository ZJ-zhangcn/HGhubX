//! Video detail, playback and comments (100% plugin-driven).

use super::Api;
use crate::source::commands::normalize_play_info;
use serde_json::{json, Value};
use tauri::State;

#[tauri::command]
pub async fn api_video(state: State<'_, Api>, id: i64) -> Result<Value, String> {
    state.source_call("detail", json!({ "id": id })).await
}

#[tauri::command]
pub async fn api_play(state: State<'_, Api>, id: i64, ep: u32, interactive: Option<bool>) -> Result<Value, String> {
    let mut info = crate::media_session::playback(&state.session, async {
        crate::source::commands::invoke_active_with_interaction(
            "playback", json!({ "id": id, "ep": ep }), state.optional_token(), None, interactive.unwrap_or(false),
        ).await
    }).await?;
    normalize_play_info(&mut info);
    crate::media_referer::register_play_info_media(&mut info);
    Ok(info)
}

#[tauri::command]
pub async fn api_comments(
    state: State<'_, Api>,
    id: i64,
    ep: u32,
    page: u32,
    size: u32,
) -> Result<Value, String> {
    state
        .source_call("comments", json!({ "id": id, "ep": ep, "page": page, "size": size }))
        .await
}

#[tauri::command]
pub async fn api_comment_send(
    state: State<'_, Api>,
    id: i64,
    ep: u32,
    text: String,
    reply_id: Option<i64>,
) -> Result<Value, String> {
    state
        .account_source_call(
            "commentSend",
            json!({ "id": id, "ep": ep, "text": text, "replyId": reply_id }),
            None,
            None,
        )
        .await
}

#[cfg(test)]
mod tests {
    use crate::source::commands::{has_play_url, normalize_play_info};
    use serde_json::json;

    #[test]
    fn hevc_only_stream_is_recognized_as_playable_fallback() {
        let mut info = json!({
            "id": "42",
            "ep": 1,
            "streams": {
                "main": "",
                "hevc": "https://cdn.example/video/hevc.m3u8"
            }
        });
        normalize_play_info(&mut info);
        assert!(has_play_url(&info));
        assert_eq!(info["video_url_hevc"], "https://cdn.example/video/hevc.m3u8");
        assert_eq!(info["video_url"], "https://cdn.example/video/hevc.m3u8");
    }

    #[test]
    fn subtitle_tracks_are_sanitized() {
        let mut info = json!({
            "video_url": "https://cdn.example/a.m3u8",
            "subtitles": [
                { "lang": "zh", "label": "中文", "url": "https://cdn.example/zh.vtt", "default": true },
                { "lang": "en", "label": "<bad>", "url": "http://insecure.example/en.vtt" },
                { "lang": "ja", "label": "日本語", "url": "https://cdn.example/ja.vtt" },
                { "lang": "zh", "label": "dup", "url": "https://cdn.example/zh.vtt" }
            ]
        });
        normalize_play_info(&mut info);
        let tracks = info["subtitles"].as_array().expect("subtitles kept");
        assert_eq!(tracks.len(), 2);
        assert_eq!(tracks[0]["label"], "中文");
        assert_eq!(tracks[0]["default"], true);
        assert_eq!(tracks[1]["lang"], "ja");
        assert!(tracks[1].get("default").is_none());
    }

    #[test]
    fn empty_subtitle_tracks_are_dropped() {
        let mut info = json!({ "video_url": "https://cdn.example/a.m3u8", "subtitles": [] });
        normalize_play_info(&mut info);
        assert!(info.get("subtitles").is_none());
    }

    #[test]
    fn thumbnails_must_be_https() {
        let mut info = json!({ "video_url": "https://cdn.example/a.m3u8", "thumbnails": "https://cdn.example/t.vtt" });
        normalize_play_info(&mut info);
        assert_eq!(info["thumbnails"], "https://cdn.example/t.vtt");

        let mut bad = json!({ "video_url": "https://cdn.example/a.m3u8", "thumbnails": "http://cdn.example/t.vtt" });
        normalize_play_info(&mut bad);
        assert!(bad.get("thumbnails").is_none());

        let mut ctl = json!({ "video_url": "https://cdn.example/a.m3u8", "thumbnails": "https://cdn.example/t.vtt\n" });
        normalize_play_info(&mut ctl);
        assert!(ctl.get("thumbnails").is_none());
    }
}
