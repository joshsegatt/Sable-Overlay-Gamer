//! Sensores da placa pelo PresentMon, que os entrega mesmo sem jogo aberto.

use anyhow::{Context, Result};
use framelode_core::GpuMetrics;
use framelode_presentmon::{Metric, Session, Stat};
use std::{sync::{Arc, Mutex}, thread::sleep, time::Duration};
use tracing::warn;

const RETRY: Duration = Duration::from_secs(30);
const INTERVAL: Duration = Duration::from_millis(500);
const WANTED: [(Metric, Stat); 4] = [
    (Metric::GpuUtilization, Stat::Avg),
    (Metric::GpuTemperature, Stat::Avg),
    (Metric::GpuFrequency, Stat::Avg),
    (Metric::GpuMemUsed, Stat::Avg),
];

/// `None` enquanto o PresentMon não responde.
pub type Shared = Arc<Mutex<Option<GpuMetrics>>>;

pub fn watch(out: Shared) {
    loop {
        if let Err(e) = read(&out) {
            warn!("PresentMon sensors unavailable, retrying later: {e:#}");
        }
        *out.lock().unwrap_or_else(|p| p.into_inner()) = None;
        sleep(RETRY);
    }
}

fn read(out: &Shared) -> Result<()> {
    let mut session = Session::open()?;
    // O PresentMon só responde sobre um processo acompanhado; o próprio serviço serve.
    let pid = std::process::id();
    session.track(pid)?;
    let main = framelode_gpu::get_gpu_info().map(|g| g.name).unwrap_or_default();
    let gpus = session.gpus();
    let gpu = gpus.iter().find(|g| g.name == main).or(gpus.first()).context("nenhuma placa de vídeo")?.id;
    let query = session.query(gpu, &WANTED, 1000.0)?;
    loop {
        let rows = query.poll(pid)?;
        *out.lock().unwrap_or_else(|p| p.into_inner()) = rows.first().map(|r| metrics(r));
        sleep(INTERVAL);
    }
}

fn metrics(row: &[Option<f64>]) -> GpuMetrics {
    // A placa ligada nunca está a 0 °C, 0 MHz ou com 0 MB: zero aqui é leitura que falhou.
    let real = |i: usize| row[i].filter(|v| *v > 0.0);
    GpuMetrics {
        gpu_usage_pct: row[0].map(|v| v as f32),
        gpu_temp_c: real(1).map(|v| v as f32),
        core_clock_mhz: real(2).map(|v| v as u32),
        // shortcut: na AMD vem em MiB × 1.000.000; conferir a unidade em NVIDIA e Intel na etapa 8.
        vram_used_mb: real(3).map(|v| (v / 1e6) as u64),
        ..Default::default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_failed_reading_is_missing_but_an_idle_card_is_zero() {
        let m = metrics(&[Some(0.0), Some(0.0), None, Some(3_825_000_000.0)]);
        assert_eq!(m.gpu_usage_pct, Some(0.0));
        assert_eq!(m.gpu_temp_c, None);
        assert_eq!(m.core_clock_mhz, None);
        assert_eq!(m.vram_used_mb, Some(3825));
    }
}
