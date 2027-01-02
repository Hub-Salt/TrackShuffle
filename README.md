# TrackShuffle (트랙셔플)

This app was started with ChatGPT and developed with Muse through vibe coding.

A desktop app that explores and searches audio files directly inside a local folder you choose, shuffles them by artist, and assigns sequential numbers to the file names.

It was made for players such as older car stereos where shuffle mode keeps turning itself off: the numbered file names play in shuffled order even without a shuffle feature.

Supported formats: MP3, FLAC, M4A, AAC, OGG, OPUS, WAV, AIFF, WMA. Only files directly inside the selected folder are listed; subfolders and other files are left alone. It also edits tags and album covers, so new files can be cleaned up before they go into a music library.

## Download

Get the latest macOS and Windows installers from [Releases](https://github.com/Hub-Salt/TrackShuffle/releases). The app is unsigned, so macOS or Windows may warn on first launch.

## How to use

1. Click **Choose Folder** and pick the folder containing your audio files. The header shows the total track count and a per-format breakdown.
2. The supported audio files directly inside the folder are listed. The extension filter defaults to all, and selecting an extension limits both the list and the numbering/removal range. The number of digits is decided automatically from the file count (minimum 3). Running numbering shuffles tracks by artist, avoiding consecutive tracks by the same artist where possible, and assigns sequential numbers. The list is shown in ascending number order. If one artist has too many tracks, consecutive placement may not be fully avoidable. Existing numbers are removed first and reassigned.
3. Use the rename button on a file row to change only the name while keeping the extension. **Remove Numbers** removes the leading numbers in bulk within the selected extension range.
4. Hover over a file row and click **Edit Details** to edit tags such as title, artist, album, and composer, as well as the album cover. If a file contains multiple cover images, use the left/right arrows to view each one and remove the ones you do not need.
5. Click a track's cover thumbnail to play it in the app. A playback bar appears at the bottom with the track name, a seek slider with current/total time, a volume slider (remembered for next time), and a stop button. Clicking the same thumbnail again stops playback. While playing, the left/right arrow keys skip 10 seconds and the up/down keys adjust the volume.

Renaming is done in two phases with a recovery record, so an interrupted run can be restored the next time the folder is opened. Tag and cover edits are written to a temporary copy first, so a failed save leaves the original file untouched. Locked or read-only files are unlocked before editing.

## Structure

- `desktop/` — Tauri 2 desktop app for macOS and Windows (HTML/CSS/JavaScript frontend, Rust backend)

See [desktop/README.md](desktop/README.md) for build instructions.

---

# 트랙셔플 (TrackShuffle)

이 앱은 ChatGPT로 시작해 Muse와 함께 바이브 코딩으로 개발했습니다.

사용자가 지정한 로컬 폴더 바로 안의 음원 파일을 탐색·검색하고, 가수별로 무작위 배치해 파일명에 연속 번호를 부여하는 데스크톱 앱입니다.

오래된 차량 오디오처럼 랜덤 재생이 매번 풀리는 기기에서도, 파일명 번호 순서대로 섞인 것처럼 재생할 수 있게 만든 앱입니다.

지원 형식: MP3, FLAC, M4A, AAC, OGG, OPUS, WAV, AIFF, WMA. 선택한 폴더 바로 안의 파일만 목록에 나오고, 하위 폴더와 그 밖의 파일은 건드리지 않습니다. 태그와 앨범 커버 편집도 돼서, 새 파일을 보관 폴더에 넣기 전에 정리하는 용도로도 씁니다.

## 다운로드

최신 맥·윈도우 설치 파일은 [Releases](https://github.com/Hub-Salt/TrackShuffle/releases)에서 받을 수 있습니다. 서명되지 않은 앱이라 처음 실행할 때 맥·윈도우에서 경고가 뜰 수 있습니다.

## 사용 방법

1. **폴더 선택**을 누르고 음원이 들어 있는 폴더를 고릅니다. 상단에 총 곡 수와 형식별 개수가 표시됩니다.
2. 선택 폴더 바로 안의 지원 음원 목록이 표시됩니다. 확장자 콤보는 전체가 기본값이며, 선택한 폴더에서 발견된 확장자별로 목록을 필터링하고 번호 부여·제거 범위도 제한합니다. 번호 자릿수는 처리 대상 파일 수에 맞춰 자동 결정합니다(최소 3자리). 번호 부여 실행을 누르면 가수별로 무작위 배치해 같은 가수의 곡이 이어지지 않도록 가능한 순서를 만들고 연속 번호를 붙입니다. 목록은 번호 오름차순으로 표시합니다. 특정 가수의 곡이 너무 많으면 연속 배치를 모두 피하지 못할 수 있습니다. 기존 번호가 있으면 먼저 떼고 다시 배정합니다.
3. 파일명 행의 이름 변경 버튼을 누르면 확장자를 유지한 채 이름만 바꿀 수 있습니다. 번호 제거를 누르면 현재 확장자 선택 범위에서 파일명 앞 번호를 일괄 제거할 수 있습니다.
4. 파일 행에 마우스를 올려 **세부정보변경**을 누르면 제목, 아티스트, 앨범, 작곡가 등 태그와 앨범 커버를 편집할 수 있습니다.
5. 곡의 커버 썸네일을 누르면 앱 안에서 재생됩니다. 하단에 곡 이름, 현재/전체 시간과 구간 슬라이더, 볼륨 슬라이더(다음에도 기억), 정지 버튼이 있는 재생 바가 나타납니다. 같은 썸네일을 다시 누르면 정지됩니다. 재생 중에는 좌우 화살표 키로 10초씩 이동하고, 위아래 화살표 키로 볼륨을 조절합니다.

이름 변경은 복구 기록을 남기는 2단계 방식으로 진행돼서, 중간에 끊기면 다음에 폴더를 열 때 원래 이름으로 되돌릴 수 있습니다. 태그·커버 저장은 임시 복사본에 먼저 쓰므로 저장이 실패해도 원본은 그대로입니다. 잠긴 파일이나 읽기 전용 파일은 잠금을 풀고 편집합니다.

## 구조

- `desktop/` — Tauri 2 기반 macOS·Windows 데스크톱 앱 (프론트엔드 HTML/CSS/JavaScript, 백엔드 Rust)

빌드 방법은 [desktop/README.md](desktop/README.md)를 참고하세요.
