# TrackShuffle (트랙셔플)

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

---

# 트랙셔플 (TrackShuffle)

이 앱은 ChatGPT로 시작해 Muse와 함께 바이브 코딩으로 개발했습니다.

사용자가 지정한 로컬 폴더 바로 안의 음원 파일을 탐색·검색하고, 가수별로 무작위 배치해 파일명에 연속 번호를 부여하는 데스크톱 앱입니다. 파일은 이 컴퓨터 안에서 처리됩니다.

오래된 차량 오디오처럼 랜덤 재생이 매번 풀리는 기기에서도, 파일명 번호 순서대로 섞인 것처럼 재생할 수 있게 만든 앱입니다.

MP3, M4A, AAC, WAV, FLAC, OGG, OPUS, WMA, AIFF, APE, DSF, DFF 등 일반적인 음원 형식을 불러옵니다. MP4, MOV, MKV, AVI, WebM 등 영상 파일과 하위 폴더는 제외합니다.

파일명 앞의 `._` 같은 macOS 보조 파일과 점으로 시작하는 숨김 파일, 파일 시스템 메타데이터를 제외합니다. Windows 숨김·시스템 속성과 macOS 숨김 플래그도 확인합니다.

## 사용 방법

1. **폴더 선택**을 누르고 음원이 들어 있는 폴더를 고릅니다.
2. 선택 폴더 바로 안의 지원 음원 목록이 표시됩니다. 확장자 콤보는 전체가 기본값이며, 선택한 폴더에서 발견된 확장자별로 목록을 필터링하고 번호 부여·제거 범위도 제한합니다. 번호 자릿수는 처리 대상 파일 수에 맞춰 자동 결정합니다(최소 3자리). 번호 부여 실행을 누르면 가수별로 무작위 배치해 같은 가수의 곡이 이어지지 않도록 가능한 순서를 만들고 연속 번호를 붙입니다. 목록은 번호 오름차순으로 표시합니다. 특정 가수의 곡이 너무 많으면 연속 배치를 모두 피하지 못할 수 있습니다. 기존 번호가 있으면 먼저 떼고 다시 배정합니다.
3. 파일명 행의 이름 변경 버튼을 누르면 확장자를 유지한 채 이름만 바꿀 수 있습니다. 번호 제거를 누르면 현재 확장자 선택 범위에서 파일명 앞 번호를 일괄 제거할 수 있습니다.
4. 파일 행에 마우스를 올려 **세부정보변경**을 누르면 제목, 아티스트, 앨범, 작곡가 등 태그와 앨범 커버를 편집할 수 있습니다.

## 구조

- `desktop/` — Tauri 2 기반 macOS·Windows 데스크톱 앱 (프론트엔드 HTML/CSS/JavaScript, 백엔드 Rust)
- `requirements.md` — 요구사항 초안
- `outputs/` — 빌드 결과물 보관

빌드 방법은 [desktop/README.md](desktop/README.md)를 참고하세요.
