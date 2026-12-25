use serde::{Deserialize, Serialize};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use std::{
    collections::HashSet,
    sync::atomic::{AtomicBool, Ordering},
    fs,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
use lofty::{
    config::WriteOptions,
    file::{AudioFile, TaggedFileExt},
    picture::{MimeType, Picture, PictureType},
    read_from_path,
    tag::{ItemKey, Tag},
};

#[derive(Serialize)]
struct AudioEntry {
    name: String,
    kind: &'static str,
    size: u64,
    modified: Option<u64>,
}

#[derive(Deserialize)]
struct RenamePair {
    from: String,
    to: String,
}

#[derive(Serialize, Deserialize)]
struct AudioDetails {
    title: String,
    artist: String,
    album: String,
    album_artist: String,
    composer: String,
    genre: String,
    year: String,
    track_number: String,
    disc_number: String,
    comment: String,
}

#[derive(Serialize)]
struct CoverInfo {
    data_url: String,
    pic_type: String,
}

#[derive(Serialize)]
struct AudioDetailsResult {
    details: AudioDetails,
    cover_data_url: Option<String>,
    covers: Vec<CoverInfo>,
}

fn selected_directory(path: &str) -> Result<PathBuf, String> {
    let folder = PathBuf::from(path)
        .canonicalize()
        .map_err(|error| format!("폴더를 열 수 없습니다: {error}"))?;
    if !folder.is_dir() {
        return Err("선택한 경로가 폴더가 아닙니다.".into());
    }
    Ok(folder)
}

const AUDIO_EXTENSIONS: &[&str] = &[
    "3ga", "aac", "ac3", "aif", "aifc", "aiff", "alac", "amr", "ape", "au", "awb", "caf",
    "dff", "dsf", "dts", "eac3", "flac", "gsm", "m4a", "m4b", "m4p", "mka", "mp2", "mp3",
    "mpc", "oga", "ogg", "opus", "qcp", "ra", "ram", "snd", "spx", "tak", "tta", "voc", "vox",
    "wav", "wave", "weba", "wma", "wv",
];
const VIDEO_EXTENSIONS: &[&str] = &[
    "3g2", "3gp", "asf", "avi", "flv", "m2ts", "m2v", "m4v", "mkv", "mov", "mp4", "mpeg",
    "mpg", "mts", "ogv", "ts", "vob", "webm", "wmv",
];

fn list_folder(folder: &Path) -> Result<Vec<AudioEntry>, String> {
    let mut entries = Vec::new();
    for item in fs::read_dir(folder).map_err(|error| format!("폴더를 읽을 수 없습니다: {error}"))? {
        let item = item.map_err(|error| format!("폴더 항목을 읽을 수 없습니다: {error}"))?;
        let path = item.path();
        let name = item.file_name().to_string_lossy().into_owned();
        if is_hidden_or_junk_name(&name) {
            continue;
        }
        if !path.is_file() || !path.extension().and_then(|ext| ext.to_str()).is_some_and(is_audio_extension) {
            continue;
        }
        let metadata = fs::metadata(&path).map_err(|error| format!("파일 정보를 읽을 수 없습니다: {error}"))?;
        if has_hidden_or_system_attribute(&metadata) {
            continue;
        }
        let modified = metadata
            .modified()
            .ok()
            .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
            .map(|duration| duration.as_millis() as u64);
        entries.push(AudioEntry {
            name,
            kind: "file",
            size: metadata.len(),
            modified,
        });
    }
    entries.sort_by(|left, right| left.name.to_lowercase().cmp(&right.name.to_lowercase()).then(left.name.cmp(&right.name)));
    Ok(entries)
}

fn is_hidden_or_junk_name(name: &str) -> bool {
    let normalized = name.trim().to_lowercase();
    normalized.starts_with('.')
        || matches!(normalized.as_str(), "thumbs.db" | "ehthumbs.db" | "desktop.ini" | "system volume information" | "$recycle.bin" | "recycler" | "recycled" | "lost.dir")
        || (normalized.starts_with("found.")
            && normalized.len() == 9
            && normalized[6..].bytes().all(|byte| byte.is_ascii_digit()))
}

#[cfg(windows)]
fn has_hidden_or_system_attribute(metadata: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    metadata.file_attributes() & (0x2 | 0x4) != 0
}

#[cfg(target_os = "macos")]
fn has_hidden_or_system_attribute(metadata: &fs::Metadata) -> bool {
    use std::os::macos::fs::MetadataExt;
    metadata.st_flags() & 0x8000 != 0 // macOS UF_HIDDEN
}

#[cfg(not(any(windows, target_os = "macos")))]
fn has_hidden_or_system_attribute(_metadata: &fs::Metadata) -> bool {
    false
}

fn is_audio_extension(extension: &str) -> bool {
    !VIDEO_EXTENSIONS.iter().any(|candidate| extension.eq_ignore_ascii_case(candidate))
        && AUDIO_EXTENSIONS.iter().any(|candidate| extension.eq_ignore_ascii_case(candidate))
}

fn valid_audio_name(name: &str) -> bool {
    !name.is_empty()
        && name != "."
        && name != ".."
        && !name.contains('/')
        && !name.contains('\\')
        && Path::new(name).components().count() == 1
        && Path::new(name).extension().and_then(|ext| ext.to_str()).is_some_and(is_audio_extension)
}

fn temp_path(folder: &Path, label: &str, index: usize) -> PathBuf {
    let nonce = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
    let mut candidate = folder.join(format!(".__mp3_{label}_{nonce}_{index}.tmp"));
    let mut suffix = 0;
    while candidate.exists() {
        suffix += 1;
        candidate = folder.join(format!(".__mp3_{label}_{nonce}_{index}_{suffix}.tmp"));
    }
    candidate
}

fn restore_originals(folder: &Path, items: &mut [(PathBuf, PathBuf, PathBuf)]) -> Result<(), String> {
    let mut parked = Vec::new();
    for (index, item) in items.iter_mut().enumerate() {
        if item.2 == item.0 || !item.2.exists() {
            continue;
        }
        let parking = temp_path(folder, "rollback", index);
        fs::rename(&item.2, &parking).map_err(|error| format!("원본 복구 준비에 실패했습니다: {error}"))?;
        item.2 = parking.clone();
        parked.push((index, parking));
    }
    for (index, parking) in parked {
        let original = items[index].0.clone();
        fs::rename(&parking, &original).map_err(|error| format!("원래 파일명 복구에 실패했습니다: {error}"))?;
        items[index].2 = original;
    }
    Ok(())
}

#[tauri::command]
fn list_audio(path: String) -> Result<Vec<AudioEntry>, String> {
    let folder = selected_directory(&path)?;
    list_folder(&folder)
}

#[tauri::command]
fn open_audio_file(path: String, name: String) -> Result<(), String> {
    if !valid_audio_name(&name) {
        return Err("음원 파일 이름이 올바르지 않습니다.".into());
    }
    let folder = selected_directory(&path)?;
    let file_path = folder.join(&name);
    let metadata = fs::symlink_metadata(&file_path)
        .map_err(|error| format!("음원 파일을 열지 못했습니다: {error}"))?;
    if !metadata.is_file() || metadata.file_type().is_symlink() {
        return Err("재생할 수 있는 일반 음원 파일이 아닙니다.".into());
    }
    tauri_plugin_opener::open_path(&file_path, None::<&str>)
        .map_err(|error| format!("기본 앱으로 음원을 열지 못했습니다: {error}"))
}

#[tauri::command]
fn read_album_art(path: String, name: String) -> Result<Option<String>, String> {
    if !valid_audio_name(&name) {
        return Err("음원 파일 이름이 올바르지 않습니다.".into());
    }
    let folder = selected_directory(&path)?;
    let file_path = folder.join(&name);
    let metadata = fs::symlink_metadata(&file_path)
        .map_err(|error| format!("음원 파일을 읽지 못했습니다: {error}"))?;
    if !metadata.is_file() || metadata.file_type().is_symlink() {
        return Ok(None);
    }

    let Ok(tagged_file) = read_from_path(&file_path) else {
        return Ok(None);
    };
    let Some(picture) = tagged_file
        .tags()
        .iter()
        .flat_map(|tag| tag.pictures())
        .find(|picture| picture.pic_type() == PictureType::CoverFront)
        .or_else(|| tagged_file.tags().iter().find_map(|tag| tag.pictures().first()))
    else {
        return Ok(None);
    };
    if picture.data().is_empty() || picture.data().len() > 8 * 1024 * 1024 {
        return Ok(None);
    }
    if let Ok(decoded) = image::load_from_memory(picture.data()) {
        let thumb = decoded.thumbnail(96, 96);
        let mut bytes = std::io::Cursor::new(Vec::new());
        if thumb.write_to(&mut bytes, image::ImageFormat::Jpeg).is_ok() {
            return Ok(Some(format!("data:image/jpeg;base64,{}", BASE64.encode(bytes.into_inner()))));
        }
    }
    let mime = picture.mime_type().map(|mime| mime.as_str()).unwrap_or("image/jpeg");
    Ok(Some(format!("data:{mime};base64,{}", BASE64.encode(picture.data()))))
}

fn audio_file_path(folder: &Path, name: &str) -> Result<PathBuf, String> {
    if !valid_audio_name(name) {
        return Err("음원 파일 이름이 올바르지 않습니다.".into());
    }
    let file_path = folder.join(name);
    let metadata = fs::symlink_metadata(&file_path)
        .map_err(|error| format!("음원 파일을 읽지 못했습니다: {error}"))?;
    if !metadata.is_file() || metadata.file_type().is_symlink() {
        return Err("일반 음원 파일만 세부정보를 확인할 수 있습니다.".into());
    }
    Ok(file_path)
}

fn tag_text(tag: Option<&Tag>, key: ItemKey) -> String {
    tag.and_then(|tag| tag.get_string(key)).unwrap_or_default().to_owned()
}

fn tag_cover_data_url(tagged_file: &impl TaggedFileExt) -> Option<String> {
    let picture = tagged_file.tags().iter()
        .flat_map(|tag| tag.pictures())
        .find(|picture| picture.pic_type() == PictureType::CoverFront)
        .or_else(|| tagged_file.tags().iter().find_map(|tag| tag.pictures().first()))?;
    if picture.data().is_empty() || picture.data().len() > 8 * 1024 * 1024 { return None; }
    let mime = picture.mime_type().map(|mime| mime.as_str()).unwrap_or("image/jpeg");
    Some(format!("data:{mime};base64,{}", BASE64.encode(picture.data())))
}

#[tauri::command]
fn read_audio_details(path: String, name: String) -> Result<AudioDetailsResult, String> {
    let folder = selected_directory(&path)?;
    let file_path = audio_file_path(&folder, &name)?;
    let tagged_file = read_from_path(&file_path).map_err(|error| format!("음원 세부정보를 읽지 못했습니다: {error}"))?;
    let tag = tagged_file.primary_tag().or_else(|| tagged_file.tags().first());
    let covers = tagged_file.primary_tag().map(|tag| tag.pictures().iter().map(|picture| {
        let mime = picture.mime_type().map(|mime| mime.as_str()).unwrap_or("image/jpeg");
        CoverInfo {
            data_url: if picture.data().is_empty() || picture.data().len() > 8 * 1024 * 1024 {
                String::new()
            } else {
                format!("data:{mime};base64,{}", BASE64.encode(picture.data()))
            },
            pic_type: format!("{:?}", picture.pic_type()),
        }
    }).collect()).unwrap_or_default();
    Ok(AudioDetailsResult {
        covers,
        details: AudioDetails {
            title: tag_text(tag, ItemKey::TrackTitle),
            artist: tag_text(tag, ItemKey::TrackArtist),
            album: tag_text(tag, ItemKey::AlbumTitle),
            album_artist: tag_text(tag, ItemKey::AlbumArtist),
            composer: tag_text(tag, ItemKey::Composer),
            genre: tag_text(tag, ItemKey::Genre),
            year: tag_text(tag, ItemKey::Year),
            track_number: tag_text(tag, ItemKey::TrackNumber),
            disc_number: tag_text(tag, ItemKey::DiscNumber),
            comment: tag_text(tag, ItemKey::Comment),
        },
        cover_data_url: tag_cover_data_url(&tagged_file),
    })
}

#[tauri::command]
fn save_audio_details(
    path: String,
    name: String,
    details: AudioDetails,
    cover_data_url: Option<String>,
    remove_cover: bool,
    remove_cover_indexes: Vec<usize>,
    replace_cover_index: Option<usize>,
) -> Result<(), String> {
    let folder = selected_directory(&path)?;
    let file_path = audio_file_path(&folder, &name)?;
    let mut tagged_file = read_from_path(&file_path).map_err(|error| format!("음원 파일을 열지 못했습니다: {error}"))?;
    let tag_type = tagged_file.primary_tag_type();
    if !tagged_file.tag_support(tag_type).is_writable() {
        return Err("이 파일 형식은 세부정보 저장을 지원하지 않습니다.".into());
    }
    if tagged_file.tag(tag_type).is_none() {
        tagged_file.insert_tag(Tag::new(tag_type));
    }
    let tag = tagged_file.tag_mut(tag_type).ok_or("세부정보 태그를 준비하지 못했습니다.")?;
    let values = [
        (ItemKey::TrackTitle, details.title),
        (ItemKey::TrackArtist, details.artist),
        (ItemKey::AlbumTitle, details.album),
        (ItemKey::AlbumArtist, details.album_artist),
        (ItemKey::Composer, details.composer),
        (ItemKey::Genre, details.genre),
        (ItemKey::Year, details.year),
        (ItemKey::TrackNumber, details.track_number),
        (ItemKey::DiscNumber, details.disc_number),
        (ItemKey::Comment, details.comment),
    ];
    for (key, value) in values {
        let current = tag.get_string(key).unwrap_or_default();
        if current == value.trim() { continue; }
        tag.remove_key(key);
        if !value.trim().is_empty() { tag.insert_text(key, value); }
    }
    if let Some(data_url) = cover_data_url {
        let (header, encoded) = data_url.split_once(',').ok_or("앨범 커버 데이터가 올바르지 않습니다.")?;
        let mime = header.strip_prefix("data:").and_then(|value| value.strip_suffix(";base64"))
            .ok_or("앨범 커버 형식을 확인할 수 없습니다.")?;
        if !mime.starts_with("image/") { return Err("이미지 파일만 앨범 커버로 사용할 수 있습니다.".into()); }
        let bytes = BASE64.decode(encoded).map_err(|_| "앨범 커버 데이터를 읽지 못했습니다.")?;
        if bytes.len() < 8 || bytes.len() > 8 * 1024 * 1024 {
            return Err("앨범 커버는 8MB 이하 이미지여야 합니다.".into());
        }
        let mut cursor = std::io::Cursor::new(bytes.clone());
        Picture::from_reader(&mut cursor).map_err(|_| "지원하지 않는 이미지 형식입니다. JPG, PNG, GIF, BMP 또는 TIFF를 사용하세요.")?;
        let replaced_type = replace_cover_index
            .and_then(|index| tag.pictures().get(index))
            .map(|picture| picture.pic_type());
        if let (Some(index), Some(pic_type)) = (replace_cover_index, replaced_type) {
            tag.set_picture(index, Picture::unchecked(bytes)
                .mime_type(MimeType::from_str(mime))
                .pic_type(pic_type)
                .build());
        } else {
            tag.remove_picture_type(PictureType::CoverFront);
            tag.push_picture(Picture::unchecked(bytes)
                .mime_type(MimeType::from_str(mime))
                .pic_type(PictureType::CoverFront)
                .build());
        }
    }
    let mut indexes = remove_cover_indexes;
    indexes.sort_unstable();
    indexes.dedup();
    for index in indexes.into_iter().rev() {
        if index < tag.pictures().len() { tag.remove_picture(index); }
    }
    if remove_cover {
        tag.remove_picture_type(PictureType::CoverFront);
    }
    let extension = file_path.extension().and_then(|ext| ext.to_str()).unwrap_or_default();
    let nonce = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
    let temp_path = folder.join(format!(".__trackshuffle_save_{nonce}.{extension}"));
    let result = (|| -> Result<(), String> {
        fs::copy(&file_path, &temp_path).map_err(|error| format!("임시 파일을 만들지 못했습니다: {error}"))?;
        tagged_file.save_to_path(&temp_path, WriteOptions::default())
            .map_err(|error| format!("세부정보를 파일에 저장하지 못했습니다: {error}"))?;
        fs::rename(&temp_path, &file_path).map_err(|error| format!("저장한 파일로 교체하지 못했습니다: {error}"))?;
        Ok(())
    })();
    if result.is_err() { let _ = fs::remove_file(&temp_path); }
    result
}

#[tauri::command]
fn read_image_file(path: String) -> Result<String, String> {
    let file_path = PathBuf::from(&path);
    let extension = file_path.extension().and_then(|ext| ext.to_str()).unwrap_or_default().to_lowercase();
    let mime = match extension.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        "tif" | "tiff" => "image/tiff",
        "webp" => "image/webp",
        _ => return Err("이미지 파일만 앨범 커버로 사용할 수 있습니다.".into()),
    };
    let bytes = fs::read(&file_path).map_err(|error| format!("이미지 파일을 읽지 못했습니다: {error}"))?;
    if bytes.len() < 8 || bytes.len() > 8 * 1024 * 1024 {
        return Err("앨범 커버는 8MB 이하 이미지여야 합니다.".into());
    }
    if mime != "image/webp" {
        let mut cursor = std::io::Cursor::new(bytes.as_slice());
        Picture::from_reader(&mut cursor).map_err(|_| "지원하지 않는 이미지 형식입니다. JPG, PNG, GIF, BMP, TIFF 또는 WEBP를 사용하세요.")?;
    }
    Ok(format!("data:{mime};base64,{}", BASE64.encode(&bytes)))
}

#[tauri::command]
fn export_album_cover(output_path: String, data_url: String) -> Result<(), String> {
    let (header, encoded) = data_url.split_once(',').ok_or("앨범 커버 데이터가 올바르지 않습니다.")?;
    let mime = header.strip_prefix("data:").and_then(|value| value.strip_suffix(";base64"))
        .ok_or("앨범 커버 형식을 확인할 수 없습니다.")?;
    if !mime.starts_with("image/") { return Err("이미지 파일만 추출할 수 있습니다.".into()); }
    let bytes = BASE64.decode(encoded).map_err(|_| "앨범 커버 데이터를 읽지 못했습니다.")?;
    if bytes.len() < 8 || bytes.len() > 8 * 1024 * 1024 { return Err("앨범 커버 데이터 크기가 올바르지 않습니다.".into()); }
    let mut cursor = std::io::Cursor::new(bytes.as_slice());
    Picture::from_reader(&mut cursor).map_err(|_| "지원하지 않는 이미지 형식입니다.")?;
    if output_path.trim().is_empty() { return Err("저장 위치를 선택하세요.".into()); }
    fs::write(PathBuf::from(output_path), bytes).map_err(|error| format!("앨범 커버를 저장하지 못했습니다: {error}"))
}


static RENAME_CANCELLED: AtomicBool = AtomicBool::new(false);

#[tauri::command]
fn cancel_rename() { RENAME_CANCELLED.store(true, Ordering::SeqCst); }

const JOURNAL_NAME: &str = ".__trackshuffle_journal.json";

#[derive(Serialize, Deserialize)]
struct JournalEntry { temp: String, original: String }

fn write_journal(folder: &Path, entries: &[JournalEntry]) -> Result<(), String> {
    let text = serde_json::to_string(entries).map_err(|e| format!("작업 기록을 만들지 못했습니다: {e}"))?;
    fs::write(folder.join(JOURNAL_NAME), text).map_err(|e| format!("작업 기록을 저장하지 못했습니다: {e}"))
}

#[tauri::command]
fn check_interrupted(path: String) -> Result<usize, String> {
    let folder = selected_directory(&path)?;
    let journal = folder.join(JOURNAL_NAME);
    if !journal.exists() { return Ok(0); }
    let text = fs::read_to_string(&journal).unwrap_or_default();
    let entries: Vec<JournalEntry> = serde_json::from_str(&text).unwrap_or_default();
    Ok(entries.iter().filter(|e| folder.join(&e.temp).exists()).count())
}

#[tauri::command]
fn recover_interrupted(path: String) -> Result<usize, String> {
    let folder = selected_directory(&path)?;
    let journal = folder.join(JOURNAL_NAME);
    let text = fs::read_to_string(&journal).map_err(|e| format!("작업 기록을 읽지 못했습니다: {e}"))?;
    let entries: Vec<JournalEntry> = serde_json::from_str(&text).map_err(|e| format!("작업 기록이 손상됐습니다: {e}"))?;
    let mut recovered = 0;
    for entry in &entries {
        let temp = folder.join(&entry.temp);
        let original = folder.join(&entry.original);
        if temp.exists() && !original.exists() {
            fs::rename(&temp, &original).map_err(|e| format!("복구에 실패했습니다: {e}"))?;
            recovered += 1;
        }
    }
    let _ = fs::remove_file(&journal);
    Ok(recovered)
}

#[tauri::command]
fn rename_batch(path: String, mapping: Vec<RenamePair>) -> Result<Vec<AudioEntry>, String> {
    RENAME_CANCELLED.store(false, Ordering::SeqCst);
    if mapping.is_empty() || mapping.len() > 999999 {
        return Err("변경할 파일 목록이 비어 있거나 너무 큽니다.".into());
    }
    let folder = selected_directory(&path)?;
    let mut sources = HashSet::new();
    let mut targets = HashSet::new();
    let mut items = Vec::new();
    for pair in mapping {
        if !valid_audio_name(&pair.from) || !valid_audio_name(&pair.to) {
            return Err("지원하는 음원 파일 이름이 올바르지 않습니다.".into());
        }
        let source_extension = Path::new(&pair.from).extension().and_then(|ext| ext.to_str()).unwrap_or_default();
        let target_extension = Path::new(&pair.to).extension().and_then(|ext| ext.to_str()).unwrap_or_default();
        if !source_extension.eq_ignore_ascii_case(target_extension) {
            return Err("파일 확장자는 변경할 수 없습니다.".into());
        }
        if !sources.insert(pair.from.clone()) {
            return Err("변경 목록에 원본 파일이 중복되었습니다.".into());
        }
        if !targets.insert(pair.to.to_lowercase()) {
            return Err("새 파일명이 중복되었습니다.".into());
        }
        let source = folder.join(&pair.from);
        let metadata = fs::symlink_metadata(&source).map_err(|_| format!("원본 음원을 찾을 수 없습니다: {}", pair.from))?;
        if !metadata.is_file() || metadata.file_type().is_symlink() {
            return Err(format!("일반 음원 파일만 변경할 수 있습니다: {}", pair.from));
        }
        items.push((source.clone(), folder.join(pair.to), source));
    }
    for (_, target, _) in &items {
        if target.exists() && !sources.contains(&target.file_name().unwrap_or_default().to_string_lossy().to_string()) {
            return Err(format!("같은 이름의 항목이 이미 있습니다: {}", target.file_name().unwrap_or_default().to_string_lossy()));
        }
    }

    let temps: Vec<PathBuf> = (0..items.len()).map(|index| temp_path(&folder, "renumber", index)).collect();
    let journal_entries: Vec<JournalEntry> = items.iter().zip(&temps).map(|(item, temp)| JournalEntry {
        temp: temp.file_name().unwrap_or_default().to_string_lossy().to_string(),
        original: item.0.file_name().unwrap_or_default().to_string_lossy().to_string(),
    }).collect();
    write_journal(&folder, &journal_entries)?;
    let operation = (|| -> Result<(), String> {
        for (item, temp) in items.iter_mut().zip(&temps) {
            if RENAME_CANCELLED.load(Ordering::SeqCst) { return Err("사용자가 작업을 취소했습니다.".into()); }
            fs::rename(&item.2, temp).map_err(|error| format!("임시 이름으로 옮기지 못했습니다: {error}"))?;
            item.2 = temp.clone();
        }
        for item in items.iter_mut() {
            if RENAME_CANCELLED.load(Ordering::SeqCst) { return Err("사용자가 작업을 취소했습니다.".into()); }
            fs::rename(&item.2, &item.1).map_err(|error| format!("새 이름을 적용하지 못했습니다: {error}"))?;
            item.2 = item.1.clone();
        }
        Ok(())
    })();
    if let Err(error) = operation {
        return match restore_originals(&folder, &mut items) {
            Ok(()) => { let _ = fs::remove_file(folder.join(JOURNAL_NAME)); Err(format!("변경을 완료하지 못해 원래 이름으로 되돌렸습니다: {error}")) }
            Err(rollback_error) => Err(format!("변경 실패: {error}. 복구도 완료하지 못했습니다: {rollback_error}")),
        };
    }
    let _ = fs::remove_file(folder.join(JOURNAL_NAME));
    list_folder(&folder)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![list_audio, open_audio_file, read_album_art, read_audio_details, save_audio_details, read_image_file, export_album_cover, rename_batch, check_interrupted, recover_interrupted, cancel_rename])
        .run(tauri::generate_context!())
        .expect("트랙셔플 실행에 실패했습니다.");
}


#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rollback_restores_original_names() {
        let folder = std::env::temp_dir().join(format!("trackshuffle-test-{}", SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
        fs::create_dir_all(&folder).unwrap();
        let names = ["001.가수 - 곡1.mp3", "002.가수 - 곡2.mp3"];
        for name in names { fs::write(folder.join(name), b"test").unwrap(); }
        let mut items: Vec<(PathBuf, PathBuf, PathBuf)> = names.iter().enumerate().map(|(index, name)| {
            let original = folder.join(name);
            let temp = temp_path(&folder, "renumber", index);
            fs::rename(&original, &temp).unwrap();
            (original.clone(), folder.join(format!("00{}.새이름.mp3", index + 1)), temp)
        }).collect();
        restore_originals(&folder, &mut items).unwrap();
        for name in names { assert!(folder.join(name).exists(), "{name} 복구 실패"); }
        let _ = fs::remove_dir_all(&folder);
    }
}
