use std::fs;

use tauri::Manager;

const DATABASE_URL: &str = "sqlite:swim-progress-tracker.db";

fn is_valid_backup_file_name(file_name: &str) -> bool {
    file_name.len() <= 120
        && file_name.ends_with(".db")
        && file_name
            .chars()
            .next()
            .is_some_and(|first| first.is_ascii_alphanumeric())
        && file_name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
}

#[tauri::command]
fn prepare_backup_file(app: tauri::AppHandle, file_name: String) -> Result<String, String> {
    if !is_valid_backup_file_name(&file_name) {
        return Err("Nieprawidłowa nazwa pliku kopii zapasowej.".into());
    }

    let backup_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| error.to_string())?
        .join("backups");
    fs::create_dir_all(&backup_dir).map_err(|error| error.to_string())?;

    let backup_path = backup_dir.join(&file_name);
    if backup_path.exists() {
        return Err("Plik kopii zapasowej już istnieje.".into());
    }

    backup_path
        .to_str()
        .map(str::to_owned)
        .ok_or_else(|| "Ścieżka kopii zapasowej zawiera nieobsługiwane znaki.".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![
        tauri_plugin_sql::Migration {
            version: 1,
            description: "create_profiles_meets_and_results",
            sql: include_str!("../migrations/001_initial.sql"),
            kind: tauri_plugin_sql::MigrationKind::Up,
        },
        tauri_plugin_sql::Migration {
            version: 2,
            description: "create_app_settings",
            sql: include_str!("../migrations/002_app_settings.sql"),
            kind: tauri_plugin_sql::MigrationKind::Up,
        },
    ];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(DATABASE_URL, migrations)
                .build(),
        )
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![prepare_backup_file])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::is_valid_backup_file_name;

    #[test]
    fn accepts_generated_backup_names() {
        assert!(is_valid_backup_file_name(
            "przed-aktualizacja-0.4.0-2026-12-03-09-05-07.db"
        ));
    }

    #[test]
    fn rejects_paths_and_unexpected_names() {
        for name in [
            "..\\swim-progress-tracker.db",
            "../swim-progress-tracker.db",
            "C:\\temp\\backup.db",
            ".hidden.db",
            "backup.sqlite",
            "",
        ] {
            assert!(!is_valid_backup_file_name(name), "{name} should be rejected");
        }
    }
}
