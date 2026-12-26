use tauri::Manager;

// Atomic write of the app-data JSON: temp file + rename, so a force-kill
// mid-write can never leave a truncated/corrupt store. tauri-plugin-store's
// `save()` is a plain `fs::write` (non-atomic), so durability goes through this
// command instead; the plugin is kept for its in-memory store + load semantics.
#[tauri::command]
fn persist_app_data(app: tauri::AppHandle, contents: String) -> Result<(), String> {
    let path = app
        .path()
        .resolve("app-data.json", tauri::path::BaseDirectory::AppData)
        .map_err(|e| e.to_string())?;
    let tmp = path.with_file_name("app-data.json.tmp");
    std::fs::write(&tmp, contents.as_bytes()).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|_app, _args, _cwd| {}))
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(tauri_plugin_log::log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![persist_app_data])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
