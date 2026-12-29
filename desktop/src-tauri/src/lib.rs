use serde::{Deserialize, Serialize};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use std::{
    collections::HashSet,
    sync::{atomic::{AtomicBool, AtomicU64, Ordering}, Mutex, TryLockError},
    fs,
    io::Write,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
use lofty::{
    config::WriteOptions,
    file::{AudioFile, TaggedFileExt},
    picture::{MimeType, Picture, PictureType},
    read_from_path,
    tag::{ItemKey, ItemValue, Tag, TagItem},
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
    "aac", "aiff", "flac", "m4a", "mp3", "ogg", "opus", "wav", "wma",
];
const VIDEO_EXTENSIONS: &[&str] = &[
    "3g2", "3gp", "asf", "avi", "flv", "m2ts", "m2v", "m4v", "mkv", "mov", "mp4", "mpeg",
    "mpg", "mts", "ogv", "ts", "vob", "webm", "wmv",
];

fn list_folder(folder: &Path) -> Result<Vec<AudioEntry>, String> {
    let mut entries = Vec::new();
    for item in fs::read_dir(folder).map_err(|error| format!("폴더를 읽을 수 없습니다: {error}"))? {
        let Ok(item) = item else { continue };
        let path = item.path();
        let name = item.file_name().to_string_lossy().into_owned();
        if is_hidden_or_junk_name(&name) {
            continue;
        }
        if !path.extension().and_then(|ext| ext.to_str()).is_some_and(is_audio_extension) {
            continue;
        }
        // 심볼릭 링크와 정보를 읽을 수 없는 파일은 그 파일만 건너뛴다.
        let Ok(metadata) = fs::symlink_metadata(&path) else { continue };
        if !metadata.is_file() || metadata.file_type().is_symlink() {
            continue;
        }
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

// 잠긴 파일도 수정할 수 있게, 작업 전에 잠금 속성과 읽기 전용을 푼다.
fn unlock_file(path: &Path) {
    #[cfg(target_os = "macos")]
    {
        use std::os::macos::fs::MetadataExt;
        let locked = fs::symlink_metadata(path).map(|meta| meta.st_flags() & 0x2 != 0).unwrap_or(false);
        if locked {
            let _ = std::process::Command::new("/usr/bin/chflags")
                .arg("nouchg")
                .arg(path)
                .output();
        }
    }
    if let Ok(metadata) = fs::metadata(path) {
        let mut permissions = metadata.permissions();
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mode = permissions.mode();
            if mode & 0o200 == 0 {
                permissions.set_mode(mode | 0o200);
                let _ = fs::set_permissions(path, permissions);
            }
        }
        #[cfg(not(unix))]
        if permissions.readonly() {
            permissions.set_readonly(false);
            let _ = fs::set_permissions(path, permissions);
        }
    }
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

// 윈도우에서 쓸 수 없는 이름이면 한국어 안내를 돌려준다.
fn windows_name_error(name: &str) -> Option<String> {
    if name.chars().any(|c| matches!(c, '<' | '>' | ':' | '"' | '|' | '?' | '*') || (c as u32) < 0x20) {
        return Some("이름에 < > : \" | ? * 문자는 쓸 수 없어요.".into());
    }
    let stem = name.rsplit_once('.').map(|(stem, _)| stem).unwrap_or(name);
    if stem.ends_with('.') || stem.ends_with(' ') {
        return Some("이름 끝에는 마침표나 공백을 쓸 수 없어요.".into());
    }
    let first = stem.split('.').next().unwrap_or_default().trim().to_ascii_uppercase();
    let reserved = matches!(first.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || (first.len() == 4
            && (first.starts_with("COM") || first.starts_with("LPT"))
            && first.as_bytes()[3].is_ascii_digit()
            && first.as_bytes()[3] != b'0');
    if reserved {
        return Some(format!("'{first}'은(는) 윈도우에서 예약된 이름이라 쓸 수 없어요."));
    }
    None
}

#[cfg(unix)]
fn same_file(left: &Path, right: &Path) -> bool {
    use std::os::unix::fs::MetadataExt;
    match (fs::metadata(left), fs::metadata(right)) {
        (Ok(a), Ok(b)) => a.dev() == b.dev() && a.ino() == b.ino(),
        _ => false,
    }
}

#[cfg(not(unix))]
fn same_file(left: &Path, right: &Path) -> bool {
    match (left.canonicalize(), right.canonicalize()) {
        (Ok(a), Ok(b)) => a.to_string_lossy().eq_ignore_ascii_case(&b.to_string_lossy()),
        _ => false,
    }
}

static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

fn temp_path(folder: &Path, label: &str, index: usize) -> PathBuf {
    let nonce = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
    let counter = TEMP_COUNTER.fetch_add(1, Ordering::SeqCst);
    let mut candidate = folder.join(format!(".__mp3_{label}_{nonce}_{counter}_{index}.tmp"));
    let mut suffix = 0;
    while fs::symlink_metadata(&candidate).is_ok() {
        suffix += 1;
        candidate = folder.join(format!(".__mp3_{label}_{nonce}_{counter}_{index}_{suffix}.tmp"));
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

// 무거운 작업은 별도 스레드에서 돌려 화면이 멈추지 않고 취소도 바로 먹게 한다.
async fn run_blocking<T>(task: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String>
where
    T: Send + 'static,
{
    tauri::async_runtime::spawn_blocking(task)
        .await
        .map_err(|_| "작업을 마치지 못했어요. 다시 시도해 주세요.".to_string())?
}

#[tauri::command]
async fn list_audio(path: String) -> Result<Vec<AudioEntry>, String> {
    run_blocking(move || list_audio_blocking(path)).await
}

fn list_audio_blocking(path: String) -> Result<Vec<AudioEntry>, String> {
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
async fn read_album_art(path: String, name: String) -> Result<Option<String>, String> {
    run_blocking(move || read_album_art_blocking(path, name)).await
}

fn read_album_art_blocking(path: String, name: String) -> Result<Option<String>, String> {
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

// 다중값(가수 여러 명 등)은 "; "로 이어서 전부 보여준다.
fn tag_text(tag: Option<&Tag>, key: ItemKey) -> String {
    tag.map(|tag| tag.get_strings(key).collect::<Vec<_>>().join("; "))
        .unwrap_or_default()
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
async fn read_audio_details(path: String, name: String) -> Result<AudioDetailsResult, String> {
    run_blocking(move || read_audio_details_blocking(path, name)).await
}

fn read_audio_details_blocking(path: String, name: String) -> Result<AudioDetailsResult, String> {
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
async fn save_audio_details(
    path: String,
    name: String,
    details: AudioDetails,
    cover_data_url: Option<String>,
    remove_cover: bool,
    remove_cover_indexes: Vec<usize>,
    replace_cover_index: Option<usize>,
) -> Result<(), String> {
    run_blocking(move || {
        save_audio_details_blocking(path, name, details, cover_data_url, remove_cover, remove_cover_indexes, replace_cover_index)
    })
    .await
}

fn save_audio_details_blocking(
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
    // 기본 태그가 없어 화면 값이 보조 태그에서 온 경우, 저장 때 전부 기본 태그로 옮긴다.
    // 안 그러면 한 항목만 고쳐 저장한 뒤 다시 열었을 때 나머지가 사라진 것처럼 보인다.
    let primary_tag_missing = tagged_file.tag(tag_type).is_none();
    if primary_tag_missing {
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
        let current = tag.get_strings(key).collect::<Vec<_>>().join("; ");
        if !primary_tag_missing && current == value.trim() { continue; }
        tag.remove_key(key);
        // 가수·앨범 아티스트·작곡가·장르는 "; "로 나눠 다중값으로 저장한다.
        let multi = matches!(
            key,
            ItemKey::TrackArtist | ItemKey::AlbumArtist | ItemKey::Composer | ItemKey::Genre
        );
        if multi {
            for part in value.split(';').map(str::trim).filter(|part| !part.is_empty()) {
                tag.push(TagItem::new(key, ItemValue::Text(part.to_owned())));
            }
        } else if !value.trim().is_empty() {
            tag.insert_text(key, value);
        }
    }
    // 커버를 교체·추가·삭제하는 저장에서는 다른 태그의 그림도 함께 정리한다.
    // 보조 태그에만 커버가 있으면 화면 커버가 그쪽 것이라, 기본 태그만 고치면
    // 삭제·교체한 뒤에도 옛 커버가 다시 보인다. 글자만 고치는 저장에서는 건드리지 않는다.
    let cover_changed = cover_data_url.is_some() || remove_cover || !remove_cover_indexes.is_empty();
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
    if cover_changed {
        // 기본 태그의 다중 커버(앞표지·뒷표지 등)는 그대로 두고,
        // 다른 태그에서는 그림만 비운다. 텍스트 등 나머지 데이터는 건드리지 않는다.
        // save_to_path가 쓰기 가능한 태그를 전부 다시 쓰므로 이 정리가 파일에 반영된다.
        let other_tag_types: Vec<_> = tagged_file.tags().iter()
            .map(|other| other.tag_type())
            .filter(|other_type| *other_type != tag_type)
            .collect();
        for other_type in other_tag_types {
            if let Some(other) = tagged_file.tag_mut(other_type) {
                while !other.pictures().is_empty() {
                    other.remove_picture(0);
                }
            }
        }
    }
    let extension = file_path.extension().and_then(|ext| ext.to_str()).unwrap_or_default();
    let nonce = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
    let temp_path = folder.join(format!(".__trackshuffle_save_{nonce}.{extension}"));
    let result = (|| -> Result<(), String> {
        unlock_file(&file_path);
        fs::copy(&file_path, &temp_path)
            .map_err(|_| "파일을 저장하지 못했어요. 잠겨 있거나 사용 중일 수 있어요.".to_string())?;
        unlock_file(&temp_path);
        tagged_file.save_to_path(&temp_path, WriteOptions::default())
            .map_err(|_| "세부정보를 저장하지 못했어요. 잠겨 있거나 사용 중일 수 있어요.".to_string())?;
        fs::rename(&temp_path, &file_path)
            .map_err(|_| "저장한 파일로 바꾸지 못했어요. 잠겨 있거나 사용 중일 수 있어요.".to_string())?;
        Ok(())
    })();
    if result.is_err() { let _ = fs::remove_file(&temp_path); }
    result
}

#[tauri::command]
async fn read_image_file(path: String) -> Result<String, String> {
    run_blocking(move || read_image_file_blocking(path)).await
}

fn read_image_file_blocking(path: String) -> Result<String, String> {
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
    let size = fs::metadata(&file_path).map(|meta| meta.len()).unwrap_or(0);
    if size < 8 || size > 8 * 1024 * 1024 {
        return Err("앨범 커버는 8MB 이하 이미지여야 합니다.".into());
    }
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
async fn export_album_cover(output_path: String, data_url: String) -> Result<(), String> {
    run_blocking(move || export_album_cover_blocking(output_path, data_url)).await
}

fn export_album_cover_blocking(output_path: String, data_url: String) -> Result<(), String> {
    let (header, encoded) = data_url.split_once(',').ok_or("앨범 커버 데이터가 올바르지 않습니다.")?;
    let mime = header.strip_prefix("data:").and_then(|value| value.strip_suffix(";base64"))
        .ok_or("앨범 커버 형식을 확인할 수 없습니다.")?;
    if !mime.starts_with("image/") { return Err("이미지 파일만 추출할 수 있습니다.".into()); }
    let bytes = BASE64.decode(encoded).map_err(|_| "앨범 커버 데이터를 읽지 못했습니다.")?;
    if bytes.len() < 8 || bytes.len() > 8 * 1024 * 1024 { return Err("앨범 커버 데이터 크기가 올바르지 않습니다.".into()); }
    let mut cursor = std::io::Cursor::new(bytes.as_slice());
    Picture::from_reader(&mut cursor).map_err(|_| "지원하지 않는 이미지 형식입니다.")?;
    if output_path.trim().is_empty() { return Err("저장 위치를 선택하세요.".into()); }
    let output = PathBuf::from(output_path);
    // 임시 파일에 먼저 쓰고 교체해, 실패해도 기존 파일이 손상되지 않게 한다.
    let parent = output.parent().filter(|dir| !dir.as_os_str().is_empty())
        .map(Path::to_path_buf).unwrap_or_else(|| PathBuf::from("."));
    let nonce = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
    let temp = parent.join(format!(".__trackshuffle_cover_{nonce}.tmp"));
    let result = (|| -> Result<(), String> {
        fs::write(&temp, &bytes)
            .map_err(|_| "앨범 커버를 저장하지 못했어요. 잠겨 있거나 사용 중일 수 있어요.".to_string())?;
        unlock_file(&output);
        fs::rename(&temp, &output)
            .map_err(|_| "앨범 커버를 저장하지 못했어요. 잠겨 있거나 사용 중일 수 있어요.".to_string())
    })();
    if result.is_err() { let _ = fs::remove_file(&temp); }
    result
}


static RENAME_CANCELLED: AtomicBool = AtomicBool::new(false);

#[tauri::command]
fn cancel_rename() { RENAME_CANCELLED.store(true, Ordering::SeqCst); }

const JOURNAL_NAME: &str = ".__trackshuffle_journal.json";

#[derive(Serialize, Deserialize)]
struct JournalEntry { temp: String, original: String }

fn write_journal(folder: &Path, entries: &[JournalEntry]) -> Result<(), String> {
    let text = serde_json::to_string(entries).map_err(|e| format!("작업 기록을 만들지 못했습니다: {e}"))?;
    // 임시 파일에 다 쓰고 교체해, 중간에 끊겨도 기존 기록이 반쯤 지워지지 않게 한다.
    let temp = temp_path(folder, "journal", 0);
    let result = (|| -> Result<(), String> {
        let mut file = fs::File::create(&temp)
            .map_err(|e| format!("작업 기록을 저장하지 못했습니다: {e}"))?;
        file.write_all(text.as_bytes())
            .and_then(|()| file.sync_all())
            .map_err(|e| format!("작업 기록을 저장하지 못했습니다: {e}"))?;
        drop(file);
        fs::rename(&temp, folder.join(JOURNAL_NAME))
            .map_err(|e| format!("작업 기록을 저장하지 못했습니다: {e}"))
    })();
    if result.is_err() { let _ = fs::remove_file(&temp); }
    result
}

fn valid_journal_name(name: &str) -> bool {
    !name.is_empty()
        && name != "."
        && name != ".."
        && !name.contains('/')
        && !name.contains('\\')
        && Path::new(name).components().count() == 1
}

// 원래 이름 자리가 차 있으면 접미사를 붙인 이름으로 복구한다.
fn recovery_destination(folder: &Path, original: &str) -> PathBuf {
    let candidate = folder.join(original);
    if fs::symlink_metadata(&candidate).is_err() {
        return candidate;
    }
    let (stem, extension) = match original.rsplit_once('.') {
        Some((stem, extension)) if !stem.is_empty() => (stem, format!(".{extension}")),
        _ => (original, String::new()),
    };
    for suffix in 1.. {
        let label = if suffix == 1 { " (복구)".to_string() } else { format!(" (복구 {suffix})") };
        let candidate = folder.join(format!("{stem}{label}{extension}"));
        if fs::symlink_metadata(&candidate).is_err() {
            return candidate;
        }
    }
    unreachable!()
}

#[tauri::command]
async fn check_interrupted(path: String) -> Result<usize, String> {
    run_blocking(move || check_interrupted_blocking(path)).await
}

fn check_interrupted_blocking(path: String) -> Result<usize, String> {
    let folder = selected_directory(&path)?;
    let journal = folder.join(JOURNAL_NAME);
    if fs::symlink_metadata(&journal).is_err() { return Ok(0); }
    let text = fs::read_to_string(&journal).unwrap_or_default();
    let Ok(entries) = serde_json::from_str::<Vec<JournalEntry>>(&text) else {
        // 기록이 손상됐으면 복구 안내라도 띄운다. 0으로 넘기면 이름 변경이 영영 막힌다.
        return Ok(1);
    };
    Ok(entries.iter().filter(|e| valid_journal_name(&e.temp) && fs::symlink_metadata(folder.join(&e.temp)).is_ok()).count())
}

#[tauri::command]
async fn recover_interrupted(path: String) -> Result<usize, String> {
    run_blocking(move || recover_interrupted_blocking(path)).await
}

fn recover_interrupted_blocking(path: String) -> Result<usize, String> {
    let folder = selected_directory(&path)?;
    let journal = folder.join(JOURNAL_NAME);
    let text = fs::read_to_string(&journal).map_err(|e| format!("작업 기록을 읽지 못했습니다: {e}"))?;
    let entries: Vec<JournalEntry> = match serde_json::from_str(&text) {
        Ok(entries) => entries,
        Err(_) => {
            // 손상된 기록은 옆으로 치워 두고, 임시 이름으로 남은 파일을 보이는 이름으로 되찾는다.
            let aside = recovery_destination(&folder, ".__trackshuffle_journal_손상.json");
            let _ = fs::rename(&journal, &aside);
            let mut recovered = 0;
            if let Ok(items) = fs::read_dir(&folder) {
                for item in items.flatten() {
                    let name = item.file_name().to_string_lossy().to_string();
                    if (name.starts_with(".__mp3_renumber_") || name.starts_with(".__mp3_rollback_"))
                        && name.ends_with(".tmp")
                    {
                        let destination = recovery_destination(&folder, "복구된 파일.tmp");
                        unlock_file(&item.path());
                        if fs::rename(item.path(), &destination).is_ok() { recovered += 1; }
                    }
                }
            }
            return Err(format!(
                "작업 기록이 손상되어 원래 이름을 알 수 없어요. 임시 이름으로 남은 파일 {recovered}개를 '복구된 파일' 이름으로 되찾았으니, 확장자를 확인해 이름을 고쳐 주세요."
            ));
        }
    };
    let mut recovered = 0;
    let mut remaining: Vec<JournalEntry> = Vec::new();
    for entry in entries {
        if !valid_journal_name(&entry.temp) {
            continue;
        }
        let temp = folder.join(&entry.temp);
        if fs::symlink_metadata(&temp).is_err() {
            continue; // 이미 복구됐거나 최종 이름이 적용된 항목
        }
        // 원래 이름이 비정상이거나 숨김 이름이면 보이는 이름으로 되찾아 기록만 지워지지 않게 한다.
        let original = if valid_journal_name(&entry.original) && !entry.original.starts_with('.') {
            entry.original.clone()
        } else if valid_journal_name(&entry.original) {
            format!("복구_{}", entry.original.trim_start_matches('.'))
        } else {
            "복구된 파일.tmp".to_string()
        };
        let destination = recovery_destination(&folder, &original);
        unlock_file(&temp);
        match fs::rename(&temp, &destination) {
            Ok(()) => recovered += 1,
            Err(_) => remaining.push(entry),
        }
    }
    if remaining.is_empty() {
        let _ = fs::remove_file(&journal);
        Ok(recovered)
    } else {
        // 못 되찾은 항목은 기록을 남겨 다음에 다시 시도할 수 있게 한다.
        let count = remaining.len();
        write_journal(&folder, &remaining)?;
        Err(format!(
            "{recovered}개는 복구했지만 {count}개는 되찾지 못했어요. 파일이 잠겨 있거나 사용 중일 수 있어요. 폴더를 다시 열어 복구를 시도해 주세요."
        ))
    }
}

static RENAME_LOCK: Mutex<()> = Mutex::new(());

#[tauri::command]
async fn rename_batch(path: String, mapping: Vec<RenamePair>) -> Result<Vec<AudioEntry>, String> {
    run_blocking(move || rename_batch_blocking(path, mapping)).await
}

fn rename_batch_blocking(path: String, mapping: Vec<RenamePair>) -> Result<Vec<AudioEntry>, String> {
    // 이름 변경이 겹쳐 돌면 취소 표시와 작업 기록을 서로 덮으므로 한 번에 하나만 허용한다.
    let _guard = match RENAME_LOCK.try_lock() {
        Ok(guard) => guard,
        Err(TryLockError::Poisoned(poisoned)) => poisoned.into_inner(),
        Err(TryLockError::WouldBlock) => {
            return Err("다른 이름 변경 작업이 진행 중이에요. 끝난 뒤 다시 시도해 주세요.".into());
        }
    };
    RENAME_CANCELLED.store(false, Ordering::SeqCst);
    if mapping.is_empty() || mapping.len() > 999999 {
        return Err("변경할 파일 목록이 비어 있거나 너무 큽니다.".into());
    }
    let folder = selected_directory(&path)?;
    // 중단된 작업의 기록이 남아 있으면 덮어쓰지 말고 복구부터 하게 막는다.
    let journal = folder.join(JOURNAL_NAME);
    if fs::symlink_metadata(&journal).is_ok() {
        let entries: Vec<JournalEntry> = fs::read_to_string(&journal)
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .ok_or("이전 작업 기록이 남아 있어요. 폴더를 다시 열어 복구를 먼저 해주세요.")?;
        if entries.iter().any(|e| valid_journal_name(&e.temp) && fs::symlink_metadata(folder.join(&e.temp)).is_ok()) {
            return Err("이전 작업이 중단되어 임시 이름으로 남은 파일이 있어요. 폴더를 다시 열어 복구를 먼저 해주세요.".into());
        }
        let _ = fs::remove_file(&journal);
    }
    let mut sources = HashSet::new();
    let mut targets = HashSet::new();
    let mut items = Vec::new();
    for pair in mapping {
        if !valid_audio_name(&pair.from) || !valid_audio_name(&pair.to) {
            return Err("지원하는 음원 파일 이름이 올바르지 않습니다.".into());
        }
        if pair.to.starts_with('.') {
            return Err(format!("{}: 마침표로 시작하는 이름은 숨김 파일이 되어 목록에서 사라져요.", pair.to));
        }
        if let Some(message) = windows_name_error(&pair.to) {
            return Err(format!("{}: {message}", pair.to));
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
    for (source, target, _) in &items {
        if fs::symlink_metadata(target).is_ok()
            && !sources.contains(&target.file_name().unwrap_or_default().to_string_lossy().to_string())
            && !same_file(source, target)
        {
            return Err(format!("같은 이름의 항목이 이미 있습니다: {}", target.file_name().unwrap_or_default().to_string_lossy()));
        }
    }

    for item in &items {
        if RENAME_CANCELLED.load(Ordering::SeqCst) {
            return Err("사용자가 작업을 취소했습니다.".into());
        }
        unlock_file(&item.0);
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
            fs::rename(&item.2, temp).map_err(|_| {
                format!("이름을 바꾸지 못했어요: {}. 잠겨 있거나 사용 중일 수 있어요.", item.0.file_name().unwrap_or_default().to_string_lossy())
            })?;
            item.2 = temp.clone();
        }
        for item in items.iter_mut() {
            if RENAME_CANCELLED.load(Ordering::SeqCst) { return Err("사용자가 작업을 취소했습니다.".into()); }
            // 검사 뒤에 생긴 같은 이름 파일을 덮어쓰지 않는다. 원본들은 이미 임시 이름으로 옮겨진 상태다.
            if fs::symlink_metadata(&item.1).is_ok() {
                return Err(format!(
                    "같은 이름의 항목이 이미 있습니다: {}",
                    item.1.file_name().unwrap_or_default().to_string_lossy()
                ));
            }
            fs::rename(&item.2, &item.1).map_err(|_| {
                format!("새 이름을 적용하지 못했어요: {}. 잠겨 있거나 사용 중일 수 있어요.", item.1.file_name().unwrap_or_default().to_string_lossy())
            })?;
            item.2 = item.1.clone();
        }
        Ok(())
    })();
    if let Err(error) = operation {
        return match restore_originals(&folder, &mut items) {
            Ok(()) => { let _ = fs::remove_file(folder.join(JOURNAL_NAME)); Err(format!("변경을 완료하지 못해 원래 이름으로 되돌렸습니다: {error}")) }
            Err(rollback_error) => {
                // 파일이 실제로 있는 위치로 기록을 다시 써서 다음 복구가 찾을 수 있게 한다.
                let remaining: Vec<JournalEntry> = items.iter()
                    .filter(|item| item.2 != item.0 && fs::symlink_metadata(&item.2).is_ok())
                    .map(|item| JournalEntry {
                        temp: item.2.file_name().unwrap_or_default().to_string_lossy().to_string(),
                        original: item.0.file_name().unwrap_or_default().to_string_lossy().to_string(),
                    })
                    .collect();
                if !remaining.is_empty() {
                    let _ = write_journal(&folder, &remaining);
                }
                Err(format!("변경 실패: {error}. 복구도 완료하지 못했습니다: {rollback_error}. 폴더를 다시 열면 복구를 시도할 수 있어요."))
            }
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
