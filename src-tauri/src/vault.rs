use serde::{Deserialize, Serialize};
use std::collections::hash_map::RandomState;
use std::fs::{self, OpenOptions};
use std::hash::{BuildHasher, Hasher};
use std::io::Write;
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

const CONFIG_FILE_NAME: &str = "config.json";
const VAULT_FILE_NAME: &str = "vault.json";
const NOTEBOOK_FILE_NAME: &str = "notebook.json";
const NOTEBOOKS_DIR: &str = "notebooks";
const DIAGRAMS_DIR: &str = "diagrams";
const ANNOTATIONS_DIR: &str = "annotations";
const ASSETS_DIR: &str = "assets";
const VAULT_SCHEMA_VERSION: u32 = 1;

static ID_COUNTER: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppConfig {
    vault_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultMeta {
    pub schema_version: u32,
    pub created_at: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub timetable: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultSummary {
    pub path: String,
    pub schema_version: u32,
    pub created_at: String,
    pub notebook_count: usize,
    pub note_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotebookMeta {
    pub id: String,
    pub title: String,
    pub slug: String,
    pub default_writing_mode: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotebookSummary {
    pub id: String,
    pub title: String,
    pub slug: String,
    pub default_writing_mode: String,
    pub created_at: String,
    pub note_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteSummary {
    pub id: String,
    pub title: String,
    pub slug: String,
    pub notebook_slug: String,
    pub relative_path: String,
    pub writing_mode: String,
    pub tags: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Default)]
struct ParsedFrontmatter {
    id: Option<String>,
    title: Option<String>,
    notebook: Option<String>,
    slug: Option<String>,
    writing_mode: Option<String>,
    tags: Vec<String>,
    created_at: Option<String>,
    updated_at: Option<String>,
}

// --- Time & ID helpers (zero extra dependencies, cross-platform) ---

fn now_iso_utc() -> String {
    system_time_to_iso_utc(SystemTime::now())
}

fn system_time_to_iso_utc(time: SystemTime) -> String {
    let secs = time
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let days = secs.div_euclid(86_400);
    let secs_of_day = secs.rem_euclid(86_400);
    let hour = secs_of_day / 3_600;
    let minute = (secs_of_day % 3_600) / 60;
    let second = secs_of_day % 60;
    let (year, month, day) = civil_from_days(days);
    format!("{year:04}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}Z")
}

/// Howard Hinnant's civil_from_days algorithm: converts days since 1970-01-01 to (year, month, day).
fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = if m <= 2 { y + 1 } else { y };
    (y, m as u32, d as u32)
}

fn generate_id(prefix: &str) -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let seq = ID_COUNTER.fetch_add(1, Ordering::Relaxed);
    let mut hasher = RandomState::new().build_hasher();
    hasher.write_u128(nanos);
    hasher.write_u64(seq);
    hasher.write(prefix.as_bytes());
    let rand = hasher.finish();
    format!("{prefix}-{rand:012x}{seq:04x}")
}

fn short_suffix() -> String {
    let seq = ID_COUNTER.fetch_add(1, Ordering::Relaxed);
    let mut hasher = RandomState::new().build_hasher();
    hasher.write_u64(seq);
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    hasher.write_u128(nanos);
    format!("{:06x}", hasher.finish() & 0xff_ffff)
}

// --- Path & validation helpers ---

fn config_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data directory: {e}"))?;
    Ok(dir.join(CONFIG_FILE_NAME))
}

fn load_config(app: &AppHandle) -> Result<AppConfig, String> {
    let path = config_file_path(app)?;
    if !path.exists() {
        return Ok(AppConfig::default());
    }
    let raw = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read config {}: {e}", path.display()))?;
    serde_json::from_str(&raw)
        .map_err(|e| format!("Failed to parse config {}: {e}", path.display()))
}

fn save_config(app: &AppHandle, config: &AppConfig) -> Result<(), String> {
    let path = config_file_path(app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create app data directory {}: {e}", parent.display()))?;
    }
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Failed to serialize config: {e}"))?;
    fs::write(&path, format!("{json}\n"))
        .map_err(|e| format!("Failed to write config {}: {e}", path.display()))
}

fn format_display_path(path: &Path) -> String {
    let raw = path.to_string_lossy();
    #[cfg(windows)]
    {
        if let Some(stripped) = raw.strip_prefix(r"\\?\") {
            if !stripped.starts_with(r"UNC\") {
                return stripped.to_string();
            }
        }
    }
    raw.into_owned()
}

fn require_vault_root(app: &AppHandle) -> Result<PathBuf, String> {
    let config = load_config(app)?;
    let raw = config
        .vault_path
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "Vault path is not set".to_string())?;
    let path = PathBuf::from(raw);
    if !path.exists() {
        return Err(format!("Vault directory does not exist: {}", path.display()));
    }
    fs::canonicalize(&path)
        .map_err(|e| format!("Failed to resolve vault directory {}: {e}", path.display()))
}

fn normalize_writing_mode(mode: &str) -> Result<String, String> {
    match mode.trim().to_ascii_lowercase().as_str() {
        "horizontal" => Ok("horizontal".to_string()),
        "vertical" => Ok("vertical".to_string()),
        other => Err(format!(
            "Invalid writing mode '{other}'. Expected 'horizontal' or 'vertical'."
        )),
    }
}

fn is_windows_reserved_name(slug: &str) -> bool {
    let upper = slug.to_ascii_uppercase();
    let base = upper.split('.').next().unwrap_or(&upper);
    matches!(
        base,
        "CON"
            | "PRN"
            | "AUX"
            | "NUL"
            | "COM1"
            | "COM2"
            | "COM3"
            | "COM4"
            | "COM5"
            | "COM6"
            | "COM7"
            | "COM8"
            | "COM9"
            | "LPT1"
            | "LPT2"
            | "LPT3"
            | "LPT4"
            | "LPT5"
            | "LPT6"
            | "LPT7"
            | "LPT8"
            | "LPT9"
    )
}

fn slugify(input: &str, fallback_prefix: &str) -> String {
    let mut out = String::new();
    let mut prev_dash = false;

    for ch in input.trim().chars() {
        if ch.is_alphanumeric() {
            for lower in ch.to_lowercase() {
                out.push(lower);
            }
            prev_dash = false;
        } else if !prev_dash
            && !out.is_empty()
            && (ch.is_whitespace() || matches!(ch, '-' | '_' | '/' | '\\' | '・' | ':' | '.'))
        {
            out.push('-');
            prev_dash = true;
        }
    }

    let trimmed = out.trim_matches('-').to_string();
    if trimmed.is_empty() || is_windows_reserved_name(&trimmed) {
        format!("{fallback_prefix}-{}", short_suffix())
    } else {
        trimmed
    }
}

fn validate_single_segment(segment: &str, label: &str) -> Result<String, String> {
    let trimmed = segment.trim();
    if trimmed.is_empty() {
        return Err(format!("{label} cannot be empty"));
    }
    if trimmed == "." || trimmed == ".." || trimmed.contains('/') || trimmed.contains('\\') {
        return Err(format!("Invalid {label}: '{trimmed}'"));
    }
    if trimmed.chars().any(|c| c.is_control() || matches!(c, ':' | '*' | '?' | '"' | '<' | '>' | '|')) {
        return Err(format!("Invalid characters in {label}: '{trimmed}'"));
    }
    if is_windows_reserved_name(trimmed) {
        return Err(format!("Reserved name is not allowed for {label}: '{trimmed}'"));
    }
    Ok(trimmed.to_string())
}

fn parse_safe_relative_path(relative_path: &str) -> Result<PathBuf, String> {
    if relative_path.trim().is_empty() {
        return Err("Relative path cannot be empty".to_string());
    }
    if relative_path.contains('\0') {
        return Err("Invalid null byte in path".to_string());
    }
    // Reject absolute Windows/POSIX paths before splitting separators.
    if relative_path.starts_with('/') || relative_path.starts_with('\\') {
        return Err("Absolute paths are not allowed".to_string());
    }
    // Normalize backslashes so Windows-style traversal ("..\\secret") is rejected on every OS.
    let normalized = relative_path.replace('\\', "/");
    let raw_path = Path::new(&normalized);
    if raw_path.is_absolute() {
        return Err("Absolute paths are not allowed".to_string());
    }

    let mut clean = PathBuf::new();
    for component in raw_path.components() {
        match component {
            Component::Normal(part) => clean.push(part),
            Component::CurDir => {}
            Component::ParentDir => {
                return Err("Path traversal ('..') is not allowed".to_string());
            }
            Component::RootDir | Component::Prefix(_) => {
                return Err("Absolute paths are not allowed".to_string());
            }
        }
    }

    if clean.as_os_str().is_empty() {
        return Err("Relative path cannot be empty".to_string());
    }
    Ok(clean)
}

fn resolve_existing_in_vault(canonical_root: &Path, relative_path: &str) -> Result<PathBuf, String> {
    let rel = parse_safe_relative_path(relative_path)?;
    let candidate = canonical_root.join(rel);
    if !candidate.exists() {
        return Err(format!("Path not found: {relative_path}"));
    }
    let canonical_target = fs::canonicalize(&candidate)
        .map_err(|e| format!("Failed to resolve path '{relative_path}': {e}"))?;
    if !canonical_target.starts_with(canonical_root) {
        return Err("Path escapes the vault root".to_string());
    }
    Ok(canonical_target)
}

fn resolve_writable_in_vault(canonical_root: &Path, relative_path: &str) -> Result<PathBuf, String> {
    let rel = parse_safe_relative_path(relative_path)?;
    let candidate = canonical_root.join(&rel);

    // If target already exists (including as a symlink), ensure it stays inside the vault.
    if candidate.symlink_metadata().is_ok() {
        let canonical_target = fs::canonicalize(&candidate)
            .map_err(|e| format!("Failed to resolve path '{relative_path}': {e}"))?;
        if !canonical_target.starts_with(canonical_root) {
            return Err("Path escapes the vault root".to_string());
        }
        return Ok(canonical_target);
    }

    // Walk up to the nearest existing ancestor and verify it stays inside the vault.
    let mut ancestor = candidate.parent();
    while let Some(dir) = ancestor {
        if dir.exists() {
            let canonical_dir = fs::canonicalize(dir)
                .map_err(|e| format!("Failed to resolve directory {}: {e}", dir.display()))?;
            if !canonical_dir.starts_with(canonical_root) {
                return Err("Path escapes the vault root".to_string());
            }
            let suffix = candidate
                .strip_prefix(dir)
                .map_err(|_| "Path escapes the vault root".to_string())?;
            return Ok(canonical_dir.join(suffix));
        }
        ancestor = dir.parent();
    }

    Err("Path escapes the vault root".to_string())
}

fn write_pretty_json_new<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    let json = serde_json::to_string_pretty(value)
        .map_err(|e| format!("Failed to serialize JSON: {e}"))?;
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path)
        .map_err(|e| format!("Failed to create {}: {e}", path.display()))?;
    file.write_all(format!("{json}\n").as_bytes())
        .map_err(|e| format!("Failed to write {}: {e}", path.display()))
}

fn ensure_vault_layout(root: &Path) -> Result<VaultMeta, String> {
    fs::create_dir_all(root)
        .map_err(|e| format!("Failed to create vault directory {}: {e}", root.display()))?;

    for subdir in [NOTEBOOKS_DIR, DIAGRAMS_DIR, ANNOTATIONS_DIR, ASSETS_DIR] {
        let dir = root.join(subdir);
        fs::create_dir_all(&dir)
            .map_err(|e| format!("Failed to create directory {}: {e}", dir.display()))?;
    }

    let vault_json = root.join(VAULT_FILE_NAME);
    if vault_json.exists() {
        let raw = fs::read_to_string(&vault_json)
            .map_err(|e| format!("Failed to read {}: {e}", vault_json.display()))?;
        serde_json::from_str(&raw)
            .map_err(|e| format!("Failed to parse {}: {e}", vault_json.display()))
    } else {
        let meta = VaultMeta {
            schema_version: VAULT_SCHEMA_VERSION,
            created_at: now_iso_utc(),
            tags: Vec::new(),
            timetable: serde_json::json!({}),
        };
        write_pretty_json_new(&vault_json, &meta)?;
        Ok(meta)
    }
}

fn is_markdown_file(path: &Path) -> bool {
    if !path.is_file() {
        return false;
    }
    let name = match path.file_name().and_then(|n| n.to_str()) {
        Some(n) if !n.starts_with('.') => n,
        _ => return false,
    };
    Path::new(name)
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.eq_ignore_ascii_case("md"))
        .unwrap_or(false)
}

fn count_markdown_files(dir: &Path) -> usize {
    let Ok(entries) = fs::read_dir(dir) else {
        return 0;
    };
    entries
        .filter_map(Result::ok)
        .map(|e| e.path())
        .filter(|p| is_markdown_file(p))
        .count()
}

fn read_notebook_summary(dir: &Path) -> Result<NotebookSummary, String> {
    let meta_path = dir.join(NOTEBOOK_FILE_NAME);
    let raw = fs::read_to_string(&meta_path)
        .map_err(|e| format!("Failed to read {}: {e}", meta_path.display()))?;
    let meta: NotebookMeta = serde_json::from_str(&raw)
        .map_err(|e| format!("Failed to parse {}: {e}", meta_path.display()))?;
    let note_count = count_markdown_files(dir);
    Ok(NotebookSummary {
        id: meta.id,
        title: meta.title,
        slug: meta.slug,
        default_writing_mode: meta.default_writing_mode,
        created_at: meta.created_at,
        note_count,
    })
}

fn unique_dir_slug(parent: &Path, base: &str) -> String {
    if !parent.join(base).exists() {
        return base.to_string();
    }
    for n in 2.. {
        let candidate = format!("{base}-{n}");
        if !parent.join(&candidate).exists() {
            return candidate;
        }
    }
    unreachable!()
}

fn unique_md_slug(dir: &Path, base: &str) -> String {
    if !dir.join(format!("{base}.md")).exists() {
        return base.to_string();
    }
    for n in 2.. {
        let candidate = format!("{base}-{n}");
        if !dir.join(format!("{candidate}.md")).exists() {
            return candidate;
        }
    }
    unreachable!()
}

// --- YAML frontmatter helpers ---

fn yaml_quote(value: &str) -> String {
    serde_json::to_string(value).unwrap_or_else(|_| "\"\"".to_string())
}

fn unquote_yaml(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.len() >= 2 && trimmed.starts_with('"') && trimmed.ends_with('"') {
        if let Ok(parsed) = serde_json::from_str::<String>(trimmed) {
            return parsed;
        }
        return trimmed[1..trimmed.len() - 1].to_string();
    }
    if trimmed.len() >= 2 && trimmed.starts_with('\'') && trimmed.ends_with('\'') {
        return trimmed[1..trimmed.len() - 1].replace("''", "'");
    }
    trimmed.to_string()
}

fn parse_inline_list(raw: &str) -> Vec<String> {
    let inner = raw.trim();
    let Some(content) = inner.strip_prefix('[').and_then(|s| s.strip_suffix(']')) else {
        return Vec::new();
    };
    let mut items = Vec::new();
    let mut current = String::new();
    let mut in_quote: Option<char> = None;
    let mut escaped = false;

    for ch in content.chars() {
        if let Some(q) = in_quote {
            if escaped {
                current.push(ch);
                escaped = false;
            } else if ch == '\\' && q == '"' {
                current.push(ch);
                escaped = true;
            } else if ch == q {
                current.push(ch);
                in_quote = None;
            } else {
                current.push(ch);
            }
        } else {
            match ch {
                '"' | '\'' => {
                    in_quote = Some(ch);
                    current.push(ch);
                }
                ',' => {
                    let val = unquote_yaml(&current);
                    if !val.is_empty() {
                        items.push(val);
                    }
                    current.clear();
                }
                _ => current.push(ch),
            }
        }
    }

    let tail = unquote_yaml(&current);
    if !tail.is_empty() {
        items.push(tail);
    }
    items
}

fn parse_frontmatter(content: &str) -> ParsedFrontmatter {
    let mut result = ParsedFrontmatter::default();
    let text = content.strip_prefix('\u{feff}').unwrap_or(content);
    let mut lines = text.lines();

    if lines.next().map(str::trim_end) != Some("---") {
        return result;
    }

    let mut in_tags_list = false;
    for line in lines {
        let trimmed = line.trim();
        if trimmed == "---" {
            break;
        }
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }

        if in_tags_list {
            if let Some(item) = trimmed.strip_prefix("- ") {
                let tag = unquote_yaml(item);
                if !tag.is_empty() {
                    result.tags.push(tag);
                }
                continue;
            }
            in_tags_list = false;
        }

        let Some((key, raw_value)) = line.split_once(':') else {
            continue;
        };
        let key = key.trim();
        let val = raw_value.trim();

        match key {
            "id" => result.id = Some(unquote_yaml(val)),
            "title" => result.title = Some(unquote_yaml(val)),
            "notebook" => result.notebook = Some(unquote_yaml(val)),
            "slug" => result.slug = Some(unquote_yaml(val)),
            "writingMode" | "writing_mode" => result.writing_mode = Some(unquote_yaml(val)),
            "createdAt" | "created_at" => result.created_at = Some(unquote_yaml(val)),
            "updatedAt" | "updated_at" => result.updated_at = Some(unquote_yaml(val)),
            "tags" => {
                if val.is_empty() {
                    in_tags_list = true;
                } else if val.starts_with('[') && val.ends_with(']') {
                    result.tags = parse_inline_list(val);
                }
            }
            _ => {}
        }
    }

    result
}

fn format_note_document(
    id: &str,
    title: &str,
    notebook_slug: &str,
    slug: &str,
    writing_mode: &str,
    timestamp: &str,
) -> String {
    format!(
        "---\n\
id: {id}\n\
title: {}\n\
notebook: {}\n\
slug: {}\n\
writingMode: {writing_mode}\n\
tags: []\n\
createdAt: {timestamp}\n\
updatedAt: {timestamp}\n\
---\n\n\
# {title}\n",
        yaml_quote(title),
        yaml_quote(notebook_slug),
        yaml_quote(slug),
    )
}

fn note_summary_from_file(path: &Path, notebook_slug: &str) -> Result<NoteSummary, String> {
    let raw = fs::read_to_string(path)
        .map_err(|e| format!("Failed to read note {}: {e}", path.display()))?;
    let fm = parse_frontmatter(&raw);

    let file_stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("note")
        .to_string();
    let file_name = path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("note.md")
        .to_string();

    let metadata = fs::metadata(path).ok();
    let mtime_iso = metadata
        .as_ref()
        .and_then(|m| m.modified().ok())
        .map(system_time_to_iso_utc)
        .unwrap_or_else(now_iso_utc);
    let ctime_iso = metadata
        .as_ref()
        .and_then(|m| m.created().ok())
        .map(system_time_to_iso_utc)
        .unwrap_or_else(|| mtime_iso.clone());

    let slug = fm.slug.filter(|s| !s.is_empty()).unwrap_or_else(|| file_stem.clone());
    let nb_slug = fm
        .notebook
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| notebook_slug.to_string());
    let title = fm.title.filter(|s| !s.is_empty()).unwrap_or(file_stem);
    let id = fm
        .id
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| format!("{nb_slug}/{slug}"));
    let writing_mode = fm
        .writing_mode
        .and_then(|m| normalize_writing_mode(&m).ok())
        .unwrap_or_else(|| "horizontal".to_string());
    let created_at = fm.created_at.filter(|s| !s.is_empty()).unwrap_or(ctime_iso);
    let updated_at = fm.updated_at.filter(|s| !s.is_empty()).unwrap_or(mtime_iso);

    let relative_path = format!("{NOTEBOOKS_DIR}/{notebook_slug}/{file_name}");

    Ok(NoteSummary {
        id,
        title,
        slug,
        notebook_slug: nb_slug,
        relative_path,
        writing_mode,
        tags: fm.tags,
        created_at,
        updated_at,
    })
}

fn collect_notebooks(canonical_root: &Path) -> Result<Vec<NotebookSummary>, String> {
    let notebooks_dir = canonical_root.join(NOTEBOOKS_DIR);
    if !notebooks_dir.exists() {
        return Ok(Vec::new());
    }

    let mut notebooks = Vec::new();
    let entries = fs::read_dir(&notebooks_dir)
        .map_err(|e| format!("Failed to read notebooks directory: {e}"))?;

    for entry in entries.filter_map(Result::ok) {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let meta_path = path.join(NOTEBOOK_FILE_NAME);
        if !meta_path.is_file() {
            continue;
        }
        if let Ok(summary) = read_notebook_summary(&path) {
            notebooks.push(summary);
        }
    }

    notebooks.sort_by(|a, b| {
        a.created_at
            .cmp(&b.created_at)
            .then_with(|| a.slug.cmp(&b.slug))
    });
    Ok(notebooks)
}

// --- Tauri commands ---

#[tauri::command]
pub fn get_vault_path(app: AppHandle) -> Result<Option<String>, String> {
    let config = load_config(&app)?;
    Ok(config.vault_path.filter(|s| !s.trim().is_empty()))
}

#[tauri::command]
pub fn set_vault_path(app: AppHandle, path: String) -> Result<VaultSummary, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("Vault path cannot be empty".to_string());
    }

    let root = PathBuf::from(trimmed);
    let meta = ensure_vault_layout(&root)?;
    let canonical_root = fs::canonicalize(&root)
        .map_err(|e| format!("Failed to resolve vault path {}: {e}", root.display()))?;
    let path_str = format_display_path(&canonical_root);

    let mut config = load_config(&app)?;
    config.vault_path = Some(path_str.clone());
    save_config(&app, &config)?;

    let notebooks = collect_notebooks(&canonical_root)?;
    let notebook_count = notebooks.len();
    let note_count = notebooks.iter().map(|n| n.note_count).sum();

    Ok(VaultSummary {
        path: path_str,
        schema_version: meta.schema_version,
        created_at: meta.created_at,
        notebook_count,
        note_count,
    })
}

#[tauri::command]
pub fn list_notebooks(app: AppHandle) -> Result<Vec<NotebookSummary>, String> {
    let canonical_root = require_vault_root(&app)?;
    collect_notebooks(&canonical_root)
}

#[tauri::command]
pub fn create_notebook(
    app: AppHandle,
    title: String,
    default_writing_mode: String,
) -> Result<NotebookSummary, String> {
    let trimmed_title = title.trim();
    if trimmed_title.is_empty() {
        return Err("Notebook title cannot be empty".to_string());
    }
    let writing_mode = normalize_writing_mode(&default_writing_mode)?;

    let canonical_root = require_vault_root(&app)?;
    let notebooks_dir = canonical_root.join(NOTEBOOKS_DIR);
    fs::create_dir_all(&notebooks_dir)
        .map_err(|e| format!("Failed to create notebooks directory: {e}"))?;

    let base_slug = slugify(trimmed_title, "notebook");
    let slug = unique_dir_slug(&notebooks_dir, &base_slug);
    let nb_dir = notebooks_dir.join(&slug);
    fs::create_dir(&nb_dir)
        .map_err(|e| format!("Failed to create notebook directory {}: {e}", nb_dir.display()))?;

    let meta = NotebookMeta {
        id: generate_id("nb"),
        title: trimmed_title.to_string(),
        slug: slug.clone(),
        default_writing_mode: writing_mode.clone(),
        created_at: now_iso_utc(),
    };
    write_pretty_json_new(&nb_dir.join(NOTEBOOK_FILE_NAME), &meta)?;

    Ok(NotebookSummary {
        id: meta.id,
        title: meta.title,
        slug: meta.slug,
        default_writing_mode: meta.default_writing_mode,
        created_at: meta.created_at,
        note_count: 0,
    })
}

#[tauri::command]
pub fn list_recent_notes(app: AppHandle, limit: usize) -> Result<Vec<NoteSummary>, String> {
    if limit == 0 {
        return Ok(Vec::new());
    }

    let canonical_root = require_vault_root(&app)?;
    let notebooks_dir = canonical_root.join(NOTEBOOKS_DIR);
    if !notebooks_dir.exists() {
        return Ok(Vec::new());
    }

    let mut notes = Vec::new();
    let nb_entries = fs::read_dir(&notebooks_dir)
        .map_err(|e| format!("Failed to read notebooks directory: {e}"))?;

    for nb_entry in nb_entries.filter_map(Result::ok) {
        let nb_path = nb_entry.path();
        if !nb_path.is_dir() {
            continue;
        }
        let Some(nb_slug) = nb_path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if nb_slug.starts_with('.') {
            continue;
        }

        let Ok(file_entries) = fs::read_dir(&nb_path) else {
            continue;
        };
        for file_entry in file_entries.filter_map(Result::ok) {
            let file_path = file_entry.path();
            if !is_markdown_file(&file_path) {
                continue;
            }
            if let Ok(summary) = note_summary_from_file(&file_path, nb_slug) {
                notes.push(summary);
            }
        }
    }

    notes.sort_by(|a, b| {
        b.updated_at
            .cmp(&a.updated_at)
            .then_with(|| a.relative_path.cmp(&b.relative_path))
    });
    notes.truncate(limit);
    Ok(notes)
}

#[tauri::command]
pub fn create_note(
    app: AppHandle,
    notebook_slug: String,
    title: String,
    writing_mode: String,
) -> Result<NoteSummary, String> {
    let nb_slug = validate_single_segment(&notebook_slug, "notebook slug")?;
    let trimmed_title = title.trim();
    if trimmed_title.is_empty() {
        return Err("Note title cannot be empty".to_string());
    }
    let normalized_mode = normalize_writing_mode(&writing_mode)?;

    let canonical_root = require_vault_root(&app)?;
    let nb_dir_rel = format!("{NOTEBOOKS_DIR}/{nb_slug}");
    let nb_dir = resolve_existing_in_vault(&canonical_root, &nb_dir_rel)?;
    if !nb_dir.is_dir() || !nb_dir.join(NOTEBOOK_FILE_NAME).is_file() {
        return Err(format!("Notebook '{nb_slug}' does not exist"));
    }

    let base_slug = slugify(trimmed_title, "note");
    let slug = unique_md_slug(&nb_dir, &base_slug);
    let file_name = format!("{slug}.md");
    let file_path = nb_dir.join(&file_name);

    let id = generate_id("note");
    let timestamp = now_iso_utc();
    let doc = format_note_document(&id, trimmed_title, &nb_slug, &slug, &normalized_mode, &timestamp);

    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&file_path)
        .map_err(|e| format!("Failed to create note {}: {e}", file_path.display()))?;
    file.write_all(doc.as_bytes())
        .map_err(|e| format!("Failed to write note {}: {e}", file_path.display()))?;

    Ok(NoteSummary {
        id,
        title: trimmed_title.to_string(),
        slug,
        notebook_slug: nb_slug.clone(),
        relative_path: format!("{NOTEBOOKS_DIR}/{nb_slug}/{file_name}"),
        writing_mode: normalized_mode,
        tags: Vec::new(),
        created_at: timestamp.clone(),
        updated_at: timestamp,
    })
}

#[tauri::command]
pub fn read_note(app: AppHandle, relative_path: String) -> Result<String, String> {
    let canonical_root = require_vault_root(&app)?;
    let target = resolve_existing_in_vault(&canonical_root, &relative_path)?;
    if !target.is_file() {
        return Err(format!("Path is not a file: {relative_path}"));
    }
    fs::read_to_string(&target)
        .map_err(|e| format!("Failed to read note '{relative_path}': {e}"))
}

#[tauri::command]
pub fn write_note(app: AppHandle, relative_path: String, content: String) -> Result<(), String> {
    let canonical_root = require_vault_root(&app)?;
    let target = resolve_writable_in_vault(&canonical_root, &relative_path)?;
    if target.is_dir() {
        return Err(format!("Path is a directory: {relative_path}"));
    }
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create parent directory {}: {e}", parent.display()))?;
    }
    fs::write(&target, content)
        .map_err(|e| format!("Failed to write note '{relative_path}': {e}"))
}
