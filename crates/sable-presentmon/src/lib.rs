//! Cliente da API do PresentMon Service (Intel, MIT).
//! Os tipos seguem `PresentMonAPI.h` da versão 2.6.1 (API 3.4).

use anyhow::{bail, Context, Result};
use std::ffi::{c_char, c_void, CStr};
use std::os::windows::ffi::OsStrExt;
use std::path::PathBuf;
use std::ptr::null_mut;
use windows::core::{PCSTR, PCWSTR};
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};

const API_MAJOR: u16 = 3;
const MAX_SWAP_CHAINS: u32 = 8;

/// Valores de `PM_METRIC`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(i32)]
pub enum Metric {
    DisplayedFps = 11,
    PresentedFps = 12,
    GpuTime = 13,
    GpuBusy = 14,
    PresentMode = 20,
    PresentRuntime = 21,
    DisplayLatency = 24,
    GpuPower = 27,
    GpuFrequency = 29,
    GpuTemperature = 30,
    GpuUtilization = 32,
    GpuPowerLimited = 35,
    GpuTemperatureLimited = 36,
    GpuMemUsed = 46,
    CpuUtilization = 56,
    CpuTemperature = 59,
    CpuFrequency = 60,
    ApplicationFps = 62,
    FrameType = 63,
    GpuCardPower = 75,
    PresentedFrameTime = 87,
    PsoCompileCount = 89,
}

/// Valores de `PM_STAT`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(i32)]
pub enum Stat {
    Avg = 1,
    P99 = 2,
    P01 = 5,
    Max = 8,
    MidPoint = 10,
    NewestPoint = 12,
}

#[repr(C)]
struct ObjArray {
    data: *const *const c_void,
    size: usize,
}

#[repr(C)]
struct PmString {
    data: *const c_char,
}

#[repr(C)]
struct PmLuid {
    data: *const u8,
    size: u32,
}

#[repr(C)]
struct PmDevice {
    id: u32,
    kind: i32,
    vendor: i32,
    name: *const PmString,
    luid: *const PmLuid,
}

#[repr(C)]
struct PmDeviceMetric {
    device_id: u32,
    availability: i32,
    array_size: u32,
}

#[repr(C)]
struct PmTypeInfo {
    polled: i32,
    frame: i32,
    enum_id: i32,
}

#[repr(C)]
struct PmMetric {
    id: i32,
    kind: i32,
    unit: i32,
    preferred_unit: i32,
    type_info: *const PmTypeInfo,
    stats: *const ObjArray,
    devices: *const ObjArray,
}

#[repr(C)]
struct PmRoot {
    metrics: *const ObjArray,
    enums: *const ObjArray,
    devices: *const ObjArray,
    units: *const ObjArray,
}

#[repr(C)]
struct PmQueryElement {
    metric: i32,
    stat: i32,
    device_id: u32,
    array_index: u32,
    data_offset: u64,
    data_size: u64,
}

#[repr(C)]
#[derive(Default)]
struct PmVersion {
    major: u16,
    minor: u16,
    patch: u16,
    tag: [u8; 22],
    hash: [u8; 8],
    config: [u8; 4],
}

type Handle = *mut c_void;

struct Api {
    version: unsafe extern "C" fn(*mut PmVersion) -> i32,
    open: unsafe extern "C" fn(*mut Handle) -> i32,
    close: unsafe extern "C" fn(Handle) -> i32,
    track: unsafe extern "C" fn(Handle, u32) -> i32,
    untrack: unsafe extern "C" fn(Handle, u32) -> i32,
    introspect: unsafe extern "C" fn(Handle, *mut *const PmRoot) -> i32,
    free_root: unsafe extern "C" fn(*const PmRoot) -> i32,
    flush_period: unsafe extern "C" fn(Handle, u32) -> i32,
    register: unsafe extern "C" fn(Handle, *mut Handle, *mut PmQueryElement, u64, f64, f64) -> i32,
    free_query: unsafe extern "C" fn(Handle) -> i32,
    poll: unsafe extern "C" fn(Handle, u32, *mut u8, *mut u32) -> i32,
}

impl Api {
    fn load() -> Result<Self> {
        let dir = std::env::var_os("ProgramFiles").context("ProgramFiles não definido")?;
        // shortcut: só o caminho padrão do módulo da Intel, ler do registro se o instalador permitir outro
        let path = PathBuf::from(dir).join(r"Intel\PresentMonSharedService\PresentMonAPI2.dll");
        let wide: Vec<u16> = path.as_os_str().encode_wide().chain(Some(0)).collect();
        let lib = unsafe { LoadLibraryW(PCWSTR(wide.as_ptr())) }
            .with_context(|| format!("PresentMon não instalado em {}", path.display()))?;
        macro_rules! sym {
            ($name:literal) => {
                std::mem::transmute(
                    GetProcAddress(lib, PCSTR(concat!($name, "\0").as_ptr()))
                        .context(concat!($name, " ausente na DLL"))?,
                )
            };
        }
        unsafe {
            Ok(Self {
                version: sym!("pmGetApiVersion"),
                open: sym!("pmOpenSession"),
                close: sym!("pmCloseSession"),
                track: sym!("pmStartTrackingProcess"),
                untrack: sym!("pmStopTrackingProcess"),
                introspect: sym!("pmGetIntrospectionRoot"),
                free_root: sym!("pmFreeIntrospectionRoot"),
                flush_period: sym!("pmSetEtwFlushPeriod"),
                register: sym!("pmRegisterDynamicQuery"),
                free_query: sym!("pmFreeDynamicQuery"),
                poll: sym!("pmPollDynamicQuery"),
            })
        }
    }
}

fn check(status: i32, what: &str) -> Result<()> {
    if status != 0 {
        bail!("{what}: PM_STATUS {status}");
    }
    Ok(())
}

unsafe fn items<'a, T>(array: *const ObjArray) -> Vec<&'a T> {
    let Some(a) = array.as_ref() else { return vec![] };
    if a.data.is_null() {
        return vec![];
    }
    std::slice::from_raw_parts(a.data, a.size)
        .iter()
        .filter_map(|p| (*p as *const T).as_ref())
        .collect()
}

#[derive(Debug, Clone)]
pub struct Gpu {
    pub id: u32,
    pub name: String,
    pub luid: Option<[u8; 8]>,
}

/// Por que uma métrica não pode ser lida nesta máquina.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Missing {
    UnknownMetric,
    UnsupportedStat,
    /// Valor de `PM_METRIC_AVAILABILITY`.
    Unavailable(i32),
}

struct MetricInfo {
    id: i32,
    polled: i32,
    stats: Vec<i32>,
    /// (dispositivo, disponibilidade)
    devices: Vec<(u32, i32)>,
}

pub struct Session {
    api: Api,
    handle: Handle,
    metrics: Vec<MetricInfo>,
    gpus: Vec<Gpu>,
    tracked: Option<u32>,
}

impl Session {
    pub fn open() -> Result<Self> {
        let api = Api::load()?;
        let mut v = PmVersion::default();
        check(unsafe { (api.version)(&mut v) }, "pmGetApiVersion")?;
        if v.major != API_MAJOR {
            bail!("API do PresentMon {}.{} incompatível, esperado {API_MAJOR}.x", v.major, v.minor);
        }
        let mut handle = null_mut();
        check(unsafe { (api.open)(&mut handle) }, "pmOpenSession")?;
        let mut s = Self { api, handle, metrics: vec![], gpus: vec![], tracked: None };
        s.introspect()?;
        // Sem isto os frames chegam em lotes e o valor na tela atrasa.
        check(unsafe { (s.api.flush_period)(s.handle, 50) }, "pmSetEtwFlushPeriod")?;
        Ok(s)
    }

    fn introspect(&mut self) -> Result<()> {
        let mut root = std::ptr::null();
        check(unsafe { (self.api.introspect)(self.handle, &mut root) }, "pmGetIntrospectionRoot")?;
        unsafe {
            for d in items::<PmDevice>((*root).devices) {
                if d.kind != 1 {
                    continue;
                }
                let name = d.name.as_ref().filter(|n| !n.data.is_null());
                self.gpus.push(Gpu {
                    id: d.id,
                    name: name.map(|n| CStr::from_ptr(n.data).to_string_lossy().into_owned()).unwrap_or_default(),
                    luid: d.luid.as_ref().filter(|l| l.size == 8 && !l.data.is_null()).map(|l| {
                        let mut b = [0u8; 8];
                        b.copy_from_slice(std::slice::from_raw_parts(l.data, 8));
                        b
                    }),
                });
            }
            for m in items::<PmMetric>((*root).metrics) {
                self.metrics.push(MetricInfo {
                    id: m.id,
                    polled: m.type_info.as_ref().map_or(-1, |t| t.polled),
                    stats: items::<i32>(m.stats).into_iter().copied().collect(),
                    devices: items::<PmDeviceMetric>(m.devices)
                        .into_iter()
                        .map(|d| (d.device_id, d.availability))
                        .collect(),
                });
            }
            (self.api.free_root)(root);
        }
        Ok(())
    }

    pub fn gpus(&self) -> &[Gpu] {
        &self.gpus
    }

    /// Dispositivo a usar para a métrica, ou o motivo de não haver.
    fn resolve(&self, metric: Metric, stat: Stat, gpu: u32) -> Result<(u32, i32), Missing> {
        let info = self.metrics.iter().find(|m| m.id == metric as i32).ok_or(Missing::UnknownMetric)?;
        if !info.stats.contains(&(stat as i32)) {
            return Err(Missing::UnsupportedStat);
        }
        let is_gpu = |id: u32| self.gpus.iter().any(|g| g.id == id);
        let mut why = Missing::Unavailable(1);
        for &(id, availability) in info.devices.iter().filter(|(id, _)| *id == gpu || !is_gpu(*id)) {
            if availability == 0 {
                return Ok((id, info.polled));
            }
            why = Missing::Unavailable(availability);
        }
        Err(why)
    }

    /// Passa a acompanhar um único processo; troca o anterior.
    pub fn track(&mut self, pid: u32) -> Result<()> {
        if self.tracked == Some(pid) {
            return Ok(());
        }
        if let Some(old) = self.tracked.take() {
            unsafe { (self.api.untrack)(self.handle, old) };
        }
        check(unsafe { (self.api.track)(self.handle, pid) }, "pmStartTrackingProcess")?;
        self.tracked = Some(pid);
        Ok(())
    }

    /// Uma métrica indisponível não derruba a consulta: ela volta como `None`.
    pub fn query(&self, gpu: u32, wanted: &[(Metric, Stat)], window_ms: f64) -> Result<Query<'_>> {
        let resolved: Vec<_> = wanted.iter().map(|&(m, s)| self.resolve(m, s, gpu)).collect();
        let mut elements: Vec<PmQueryElement> = wanted
            .iter()
            .zip(&resolved)
            .filter_map(|(&(m, s), r)| {
                r.as_ref().ok().map(|&(device_id, _)| PmQueryElement {
                    metric: m as i32,
                    stat: s as i32,
                    device_id,
                    array_index: 0,
                    data_offset: 0,
                    data_size: 0,
                })
            })
            .collect();
        if elements.is_empty() {
            bail!("nenhuma das métricas pedidas está disponível");
        }
        let mut handle = null_mut();
        let status = unsafe {
            (self.api.register)(
                self.handle,
                &mut handle,
                elements.as_mut_ptr(),
                elements.len() as u64,
                window_ms,
                // Lê um pouco atrás do presente: o ETW entrega com atraso.
                100.0,
            )
        };
        check(status, "pmRegisterDynamicQuery")?;
        let mut placed = elements.iter();
        let slots = resolved
            .into_iter()
            .map(|r| {
                r.map(|(_, kind)| {
                    let e = placed.next().expect("um elemento por métrica resolvida");
                    Slot { offset: e.data_offset as usize, size: e.data_size as usize, kind }
                })
            })
            .collect();
        let end = elements.iter().map(|e| e.data_offset + e.data_size).max().unwrap_or(0) as usize;
        Ok(Query { session: self, handle, slots, stride: end.next_multiple_of(16) })
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        unsafe {
            if let Some(pid) = self.tracked {
                (self.api.untrack)(self.handle, pid);
            }
            (self.api.close)(self.handle);
        }
    }
}

struct Slot {
    offset: usize,
    size: usize,
    kind: i32,
}

impl Slot {
    /// Tipos de `PM_DATA_TYPE`; NaN e tamanho inesperado viram `None`, nunca zero.
    fn read(&self, blob: &[u8]) -> Option<f64> {
        let b = blob.get(self.offset..self.offset + self.size)?;
        let v = match self.kind {
            0 => f64::from_le_bytes(b.try_into().ok()?),
            1 | 3 => i32::from_le_bytes(b.try_into().ok()?) as f64,
            2 => u32::from_le_bytes(b.try_into().ok()?) as f64,
            5 => u64::from_le_bytes(b.try_into().ok()?) as f64,
            6 => (*b.first()? != 0) as u8 as f64,
            _ => return None,
        };
        v.is_finite().then_some(v)
    }
}

pub struct Query<'a> {
    session: &'a Session,
    handle: Handle,
    slots: Vec<Result<Slot, Missing>>,
    stride: usize,
}

impl Query<'_> {
    pub fn missing(&self) -> impl Iterator<Item = (usize, Missing)> + '_ {
        self.slots.iter().enumerate().filter_map(|(i, s)| s.as_ref().err().map(|e| (i, *e)))
    }

    /// Uma linha por swap chain, na ordem das métricas pedidas.
    pub fn poll(&self, pid: u32) -> Result<Vec<Vec<Option<f64>>>> {
        let mut blob = vec![0u8; self.stride * MAX_SWAP_CHAINS as usize];
        let mut chains = MAX_SWAP_CHAINS;
        let status = unsafe { (self.session.api.poll)(self.handle, pid, blob.as_mut_ptr(), &mut chains) };
        check(status, "pmPollDynamicQuery")?;
        Ok(blob
            .chunks(self.stride)
            .take(chains.min(MAX_SWAP_CHAINS) as usize)
            .map(|c| self.slots.iter().map(|s| s.as_ref().ok().and_then(|s| s.read(c))).collect())
            .collect())
    }
}

impl Drop for Query<'_> {
    fn drop(&mut self) {
        unsafe { (self.session.api.free_query)(self.handle) };
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn layout_matches_the_c_header() {
        assert_eq!(std::mem::size_of::<PmQueryElement>(), 32);
        assert_eq!(std::mem::size_of::<PmVersion>(), 40);
        assert_eq!(std::mem::size_of::<PmMetric>(), 40);
        assert_eq!(std::mem::size_of::<PmDevice>(), 32);
    }

    #[test]
    fn missing_data_is_none_not_zero() {
        let slot = Slot { offset: 0, size: 8, kind: 0 };
        assert_eq!(slot.read(&f64::NAN.to_le_bytes()), None);
        assert_eq!(slot.read(&[0u8; 4]), None);
        assert_eq!(slot.read(&60.0f64.to_le_bytes()), Some(60.0));
    }
}
