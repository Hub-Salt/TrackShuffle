# 트랙셔플 데스크톱 앱

Tauri 2 기반 데스크톱 앱입니다. 폴더 선택은 운영체제의 기본 대화상자를 사용하고, 지원 음원 목록 조회와 이름 변경은 Rust의 로컬 파일 기능으로 처리합니다. 이름 변경은 같은 폴더 안에서 `rename`을 순차 실행하므로 오디오 파일 내용을 복사하지 않습니다. 파일 행의 마우스를 올려 **세부정보변경**을 누르면 제목, 아티스트, 앨범, 작곡가 등 태그와 앨범 커버를 편집할 수 있습니다. 커버 추출은 즉시 파일로 저장하며, 태그나 커버 변경은 **저장**을 눌렀을 때 음원 파일에 기록됩니다. 저장 전 **닫기**를 누르면 변경 내용은 버려집니다.

## 빌드

Node.js, Rust, Xcode Command Line Tools가 필요합니다. 프로젝트 폴더에서 의존성을 설치하고 실행합니다.

```sh
npm install
npm run build
```

Apple Silicon과 Intel Mac에서 모두 실행되는 통합 `.app`과 설치용 `.dmg`를 만들려면 macOS에서 다음 스크립트를 실행합니다.

```sh
./build-mac.sh
```

결과는 `src-tauri/target/universal-apple-darwin/release/bundle/` 아래의 `macos/TrackShuffle.app`과 `dmg/`에 생성됩니다. 통합 빌드에는 Apple Silicon 및 Intel용 Rust 타깃이 모두 필요합니다. 서명되지 않은 개발 빌드는 배포용 서명 및 공증이 포함되지 않습니다.

Windows x64 설치 프로그램을 만들려면 Visual Studio C++ 빌드 도구가 설치된 Windows에서 다음 명령을 사용합니다.

```sh
npm run build:windows:x64
```

이 설정은 MSVC 타깃과 NSIS 번들러를 사용합니다. 설치 셋업 EXE는 `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/` 아래에 생성됩니다. Visual C++ 런타임은 앱에 정적으로 연결되며, 설치 시 Tauri가 WebView2 런타임을 준비합니다.
