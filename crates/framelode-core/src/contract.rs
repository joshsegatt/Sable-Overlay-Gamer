//! `src/lib/contract.ts` sai daqui. Se um tipo mudar e o arquivo não, o teste falha.
//! Para regravar: `UPDATE_CONTRACT=1 cargo test -p framelode-core contract`

use crate::*;
use ts_rs::{Config, TS};

#[test]
fn contract_matches_the_screen() {
    let cfg = Config::new().with_large_int("number");
    macro_rules! decls {
        ($($t:ty),* $(,)?) => { [$(<$t>::decl(&cfg)),*] };
    }
    let decls = decls![
        GamePlatform, GameEntry, GpuVendor, GpuInfo, GpuMetrics, CpuMetrics, FrameMetrics, TelemetrySnapshot,
        RiskLevel, PresetChange, Preset, BenchmarkMetricsSet, BenchmarkSession, BottleneckKind, BottleneckDiagnosis,
        SystemInfo, OverlayPosition, OverlayConfig, AppSettings,
    ];
    let mut expected = String::from("// Gerado de crates/framelode-core. Não edite: rode `UPDATE_CONTRACT=1 cargo test -p framelode-core contract`.\n");
    expected += &format!("\nexport const SERVICE_OFFLINE = {SERVICE_OFFLINE:?};\n");
    for decl in decls {
        expected += &format!("\nexport {decl}\n");
    }
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../../src/lib/contract.ts");
    if std::env::var_os("UPDATE_CONTRACT").is_some() {
        std::fs::write(path, &expected).unwrap();
    }
    let current = std::fs::read_to_string(path).unwrap_or_default().replace("\r\n", "\n");
    assert!(current == expected, "src/lib/contract.ts não bate com os tipos do Rust; regrave com UPDATE_CONTRACT=1");
}
