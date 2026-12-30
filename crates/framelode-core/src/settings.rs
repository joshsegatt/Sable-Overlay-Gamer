//! Ajustes em disco, lidos pelo app, pelo HUD e pelo serviço. Só o app grava.

use crate::{data_dir, AppSettings};
use std::{fs, io, path::{Path, PathBuf}};

pub fn settings_path() -> PathBuf {
    data_dir().join("config").join("settings.json")
}

/// Sem arquivo, ou com um ilegível, vale o padrão.
pub fn read_settings(path: &Path) -> AppSettings {
    let mut settings: AppSettings = fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default();
    // O FPS é a base do HUD e não tem mais botão: quem o escondeu na beta precisa vê-lo de volta.
    settings.overlay.show_fps = true;
    settings
}

/// Grava ao lado e troca no fim: uma queda não deixa o arquivo pela metade.
pub fn write_json<T: serde::Serialize>(path: &Path, value: &T) -> io::Result<()> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let partial = path.with_extension("parte");
    fs::write(&partial, serde_json::to_string_pretty(value)?)?;
    fs::rename(&partial, path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::OverlayPosition;

    #[test]
    fn saved_settings_survive_a_restart() {
        let path = std::env::temp_dir().join(format!("framelode-ajustes-{}.json", std::process::id()));
        // Arquivo como a beta gravava.
        fs::write(
            &path,
            r#"{"launch_on_startup":true,"start_minimized":false,"auto_apply_presets":false,
                "telemetry_interval_ms":1000,"expert_mode":false,"theme":"dark",
                "overlay":{"enabled":true,"position":"BottomRight","scale":1.3,"opacity":0.85,
                "show_fps":false,"show_frametime":false,"show_gpu_usage":true,"show_cpu_usage":true,
                "show_gpu_temp":true,"show_vram":true,"show_ram":false,"streamer_mode":true,"bg_fill":true}}"#,
        )
        .unwrap();
        let mut settings = read_settings(&path);
        assert!(settings.launch_on_startup);
        assert!(settings.overlay.streamer_mode);
        assert!(settings.overlay.show_fps, "o FPS volta para quem o escondeu");

        settings.overlay.position = OverlayPosition::TopRight;
        write_json(&path, &settings).unwrap();
        assert_eq!(read_settings(&path).overlay.position, OverlayPosition::TopRight);

        fs::remove_file(&path).unwrap();
        assert!(!read_settings(&path).launch_on_startup, "sem arquivo, usa o padrão");
    }
}
