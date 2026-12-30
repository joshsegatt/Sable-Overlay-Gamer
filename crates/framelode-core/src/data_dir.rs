//! Pasta de dados do usuário e cópia do que a beta, chamada Sable, deixou.

use std::{fs, io, path::{Path, PathBuf}};

const MARKER: &str = ".sable-copiado";

fn roaming() -> PathBuf {
    std::env::var_os("APPDATA").map_or_else(|| PathBuf::from(r"C:\Users\Default\AppData\Roaming"), PathBuf::from)
}

/// `%APPDATA%\Framelode`: ajustes, sessões e registros de desfazer.
pub fn data_dir() -> PathBuf {
    roaming().join("Framelode")
}

/// Verdadeiro para quem já usava a beta.
pub fn came_from_beta() -> bool {
    data_dir().join(MARKER).exists()
}

/// Copia os dados da beta uma única vez. A pasta antiga nunca é alterada.
/// Se falhar no meio, a próxima abertura completa só o que falta.
pub fn migrate_beta_data() -> io::Result<()> {
    migrate(&roaming().join("Sable"), &data_dir())
}

fn migrate(old: &Path, new: &Path) -> io::Result<()> {
    if new.join(MARKER).exists() || !old.is_dir() {
        return Ok(());
    }
    copy_missing(old, new)?;
    fs::write(new.join(MARKER), "")
}

fn copy_missing(from: &Path, to: &Path) -> io::Result<()> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_missing(&entry.path(), &target)?;
        } else if !target.exists() {
            // Copia com outro nome e troca no fim: uma queda não deixa arquivo pela metade.
            let partial = to.join(format!("{}.{}.parte", entry.file_name().to_string_lossy(), std::process::id()));
            fs::copy(entry.path(), &partial)?;
            fs::rename(&partial, &target)?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Temp(PathBuf);
    impl Temp {
        fn new(name: &str) -> Self {
            let dir = std::env::temp_dir().join(format!("framelode-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&dir);
            fs::create_dir_all(dir.join("Sable/config")).unwrap();
            fs::create_dir_all(dir.join("Sable/snapshots")).unwrap();
            fs::write(dir.join("Sable/config/settings.json"), "beta").unwrap();
            fs::write(dir.join("Sable/snapshots/1.json"), "desfazer").unwrap();
            Self(dir)
        }
        fn run(&self) {
            migrate(&self.0.join("Sable"), &self.0.join("Framelode")).unwrap();
        }
        fn read(&self, path: &str) -> Option<String> {
            fs::read_to_string(self.0.join(path)).ok()
        }
    }
    impl Drop for Temp {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn beta_settings_and_undo_records_are_copied_and_kept() {
        let t = Temp::new("copia");
        t.run();
        assert_eq!(t.read("Framelode/config/settings.json").as_deref(), Some("beta"));
        assert_eq!(t.read("Framelode/snapshots/1.json").as_deref(), Some("desfazer"));
        assert_eq!(t.read("Sable/config/settings.json").as_deref(), Some("beta"), "a pasta antiga fica");
    }

    #[test]
    fn an_interrupted_copy_is_completed_without_losing_new_settings() {
        let t = Temp::new("retomada");
        fs::create_dir_all(t.0.join("Framelode/config")).unwrap();
        fs::write(t.0.join("Framelode/config/settings.json"), "novo").unwrap();
        t.run();
        assert_eq!(t.read("Framelode/config/settings.json").as_deref(), Some("novo"));
        assert_eq!(t.read("Framelode/snapshots/1.json").as_deref(), Some("desfazer"));
    }

    #[test]
    fn a_used_undo_record_does_not_come_back() {
        let t = Temp::new("usado");
        t.run();
        fs::remove_file(t.0.join("Framelode/snapshots/1.json")).unwrap();
        t.run();
        assert_eq!(t.read("Framelode/snapshots/1.json"), None);
    }

    #[test]
    fn a_fresh_install_creates_nothing() {
        let t = Temp::new("limpo");
        migrate(&t.0.join("NaoExiste"), &t.0.join("Framelode")).unwrap();
        assert!(!t.0.join("Framelode").exists());
    }
}
