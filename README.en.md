# TrackShuffle (트랙셔플)

[한국어](README.md)

This app was started with ChatGPT and developed with Muse through vibe coding.

A desktop app that explores and searches audio files directly inside a local folder you choose, shuffles them by artist, and assigns sequential numbers to the file names. Files are processed on your computer only.

It was made for players such as older car stereos where shuffle mode keeps turning itself off: the numbered file names play in shuffled order even without a shuffle feature.

It loads common audio formats such as MP3, M4A, AAC, WAV, FLAC, OGG, OPUS, WMA, AIFF, APE, DSF, and DFF. Video files such as MP4, MOV, MKV, AVI, and WebM, as well as subfolders, are excluded.

macOS helper files such as `._` files, hidden files starting with a dot, and file system metadata are excluded. Windows hidden/system attributes and the macOS hidden flag are also checked.

## How to use

1. Click **Choose Folder** and pick the folder containing your audio files.
2. The supported audio files directly inside the folder are listed. The extension filter defaults to all, and selecting an extension limits both the list and the numbering/removal range. The number of digits is decided automatically from the file count (minimum 3). Running numbering shuffles tracks by artist, avoiding consecutive tracks by the same artist where possible, and assigns sequential numbers. The list is shown in ascending number order. If one artist has too many tracks, consecutive placement may not be fully avoidable. Existing numbers are removed first and reassigned.
3. Use the rename button on a file row to change only the name while keeping the extension. **Remove Numbers** removes the leading numbers in bulk within the selected extension range.
4. Hover over a file row and click **Edit Details** to edit tags such as title, artist, album, and composer, as well as the album cover. If a file contains multiple cover images, use the left/right arrows to view each one and remove the ones you do not need.

## Structure

- `desktop/` — Tauri 2 desktop app for macOS and Windows (HTML/CSS/JavaScript frontend, Rust backend)
- `requirements.md` — draft requirements
- `outputs/` — build artifacts

See [desktop/README.md](desktop/README.md) for build instructions.
