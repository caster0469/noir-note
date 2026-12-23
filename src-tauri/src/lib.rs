mod vault;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            vault::get_vault_path,
            vault::set_vault_path,
            vault::list_notebooks,
            vault::create_notebook,
            vault::list_recent_notes,
            vault::create_note,
            vault::read_note,
            vault::write_note,
        ])
        .run(tauri::generate_context!())
        .expect("error while running NoirNote");
}
