//! Prova do motor: `probe` lista o que a máquina entrega sem acompanhar processo algum;
//! `probe <pid> [segundos]` mede e compara o FPS com o ETW atual do Framelode.

use anyhow::{ensure, Context, Result};
use framelode_presentmon::{Metric as M, Session, Stat as S};
use std::time::Duration;

const WANTED: &[(M, S)] = &[
    (M::PresentedFps, S::Avg),
    (M::ApplicationFps, S::Avg),
    (M::DisplayedFps, S::Avg),
    (M::PresentedFps, S::P01),
    (M::PresentedFrameTime, S::Avg),
    (M::PresentedFrameTime, S::P99),
    (M::GpuBusy, S::Avg),
    (M::GpuTime, S::Avg),
    (M::DisplayLatency, S::Avg),
    (M::PresentMode, S::MidPoint),
    (M::PresentRuntime, S::MidPoint),
    (M::FrameType, S::MidPoint),
    (M::GpuUtilization, S::Avg),
    (M::GpuTemperature, S::Avg),
    (M::GpuPower, S::Avg),
    (M::GpuCardPower, S::Avg),
    (M::GpuFrequency, S::Avg),
    (M::GpuMemUsed, S::Avg),
    (M::GpuPowerLimited, S::Avg),
    (M::GpuTemperatureLimited, S::Avg),
    (M::CpuUtilization, S::Avg),
    (M::CpuTemperature, S::Avg),
    (M::CpuFrequency, S::Avg),
    (M::PsoCompileCount, S::Avg),
];

fn main() -> Result<()> {
    let args: Vec<u32> = std::env::args().skip(1).map(|a| a.parse()).collect::<Result<_, _>>().context("uso: probe [pid] [segundos]")?;
    let mut session = Session::open()?;
    for g in session.gpus() {
        println!("gpu {} | {} | luid {:02x?}", g.id, g.name, g.luid);
    }
    // shortcut: primeira GPU da lista, casar pelo LUID do jogo quando houver mais de uma
    let gpu = session.gpus().first().context("nenhuma GPU")?.id;
    if let Some(&pid) = args.first() {
        session.track(pid)?;
    }
    let query = session.query(gpu, WANTED, 1000.0)?;
    let missing: Vec<_> = query.missing().collect();
    for (i, (metric, stat)) in WANTED.iter().enumerate() {
        let why = missing.iter().find(|(m, _)| *m == i).map_or("ok".into(), |(_, e)| format!("{e:?}"));
        println!("{metric:?}/{stat:?}: {why}");
    }
    let Some(&pid) = args.first() else { return Ok(()) };

    let seconds = args.get(1).copied().unwrap_or(12);
    let etw = framelode_etw::EtwSession::new();
    etw.start()?;
    let mut fps = vec![];
    for s in 1..=seconds {
        std::thread::sleep(Duration::from_secs(1));
        for (chain, row) in query.poll(pid)?.iter().enumerate() {
            println!("--- {s}s swapchain {chain}");
            for ((metric, stat), v) in WANTED.iter().zip(row) {
                println!("{metric:?}/{stat:?} = {}", v.map_or("—".into(), |v| format!("{v:.2}")));
            }
            // Os dois primeiros segundos ainda enchem a janela.
            if chain == 0 && s > 2 {
                fps.extend(row[0]);
            }
        }
    }
    let reference = etw.get_metrics_for_process(pid).fps_avg;
    etw.stop();
    ensure!(!fps.is_empty(), "o processo {pid} não apresentou frames");
    let measured = fps.iter().sum::<f64>() / fps.len() as f64;
    println!("== FPS PresentMon {measured:.1} | ETW do Framelode {reference:?}");
    if let Some(r) = reference {
        println!("== diferença {:.2}%", (measured - r as f64).abs() / r as f64 * 100.0);
    }
    Ok(())
}
