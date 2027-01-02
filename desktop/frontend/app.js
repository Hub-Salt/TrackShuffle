const $ = (selector) => document.querySelector(selector);
const state = { root: null, current: null, entries: [], selected: null, editing: null, searchToken: 0 };
const welcome = $('#welcome');
const workspace = $('#workspace');
const list = $('#file-list');
const toastEl = $('#toast');
let toastTimer;
const removeButtonsFromTabOrder = (root = document) => {
  if (root.matches?.('button')) root.tabIndex = -1;
  root.querySelectorAll?.('button').forEach((button) => { button.tabIndex = -1; });
};
removeButtonsFromTabOrder();
new MutationObserver((records) => {
  for (const record of records) {
    record.addedNodes.forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE) removeButtonsFromTabOrder(node);
    });
  }
}).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('dragstart', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target?.closest('.entry-name, input, textarea')) event.preventDefault();
});
const APP_LANGUAGE = (navigator.languages?.[0] || navigator.language || 'en').toLowerCase().startsWith('ko') ? 'ko' : 'en';
const APP_LOCALE = APP_LANGUAGE === 'en' ? 'en-US' : 'ko-KR';
const ENGLISH_TEXT = {
  '트랙셔플': 'TrackShuffle', '트랙셔플 홈': 'TrackShuffle home', '폴더 선택': 'Choose Folder',
  '음악 폴더를 선택하세요': 'Choose a music folder', '선택한 폴더 바로 안에 있는 음원 파일을 확인하고 무작위 번호를 지정할 수 있어요.': 'View audio files directly inside the selected folder and assign random numbers.', '폴더 선택하기': 'Choose Folder', '파일 탐색기': 'File Browser', '음원 이름 검색': 'Search audio files', '재생': 'Play', '정지': 'Stop', '볼륨': 'Volume', '재생 구간': 'Seek', '재생하지 못했어요. 파일 형식을 지원하지 않거나 파일이 없을 수 있어요.': 'Could not play this file. The format may be unsupported or the file may be missing.', '확장자': 'Extension', '음원 확장자 필터': 'Audio file type filter', '전체': 'All', '번호 부여 실행': 'Assign Numbers', '번호 제거': 'Remove Numbers', '이름': 'Name', '종류': 'Type', '수정한 날짜': 'Date Modified', '크기': 'Size', '음원 파일이 없어요': 'No audio files found', '선택한 폴더 바로 안에 음원 파일이 없습니다.': 'There are no audio files directly inside the selected folder.', '확인': 'Ready',
  '번호 변경 진행 상황': 'Numbering progress', '음원 파일 정리 중': 'Organizing audio files', '번호 변경을 준비하고 있어요': 'Preparing to update file names', '파일을 안전하게 처리하고 있습니다.': 'Processing files safely.', '진행률': 'Progress', '시작 중': 'Starting', '작업이 끝날 때까지 이 페이지를 닫지 마세요.': 'Keep this window open until the operation is complete.', '음원 일괄 정리': 'Batch audio organization', '파일명을 변경할까요?': 'Rename these files?', '취소': 'Cancel', '실행': 'Run', '음원 정보 편집': 'Edit audio metadata', '세부정보변경': 'Edit Details', '닫기': 'Close', '앨범 커버': 'Album cover', '앨범 커버 미리보기': 'Album cover preview', '앨범 커버 없음': 'No album cover', '앨범 커버 이미지 선택': 'Choose album cover image', '이전 그림': 'Previous image', '다음 그림': 'Next image', '앞표지': 'Front cover', '뒤표지': 'Back cover', '기타 그림': 'Other image', '추출': 'Export', '변경': 'Change', '자르기': 'Crop', '삭제': 'Remove', '음원 세부정보': 'Audio metadata', '저장': 'Save', '기본 정보': 'Basic Information', '제목': 'Title', '가수 / 아티스트': 'Artist', '앨범': 'Album', '앨범 아티스트': 'Album Artist', '장르': 'Genre', '연도 / 날짜': 'Year / Date', '트랙 번호': 'Track Number', '디스크 번호': 'Disc Number', '참여 정보': 'Credits', '작곡가': 'Composer', '추가 정보': 'Additional Information', '설명': 'Comment', '파일명에서 가져오기': 'Get from Filename', '파일명에서 가수와 제목 가져오기': 'Get artist and title from filename', '목록에서 선택하거나 직접 입력': 'Choose from the list or enter a value', '예: 2025 또는 2025-03-15': 'e.g. 2025 or 2025-03-15', '예: 03 또는 03/12': 'e.g. 03 or 03/12', '필요한 설명을 입력하세요': 'Enter a comment', '새 파일명(번호와 확장자 제외)': 'New filename (excluding number and extension)', '이름 변경 저장': 'Save filename change', '이름 변경 취소': 'Cancel filename change', '이름 변경': 'Rename', '검색 결과가 없습니다': 'No search results', '다른 이름으로 검색해 보세요.': 'Try another search term.', '다른 폴더를 선택해 보세요.': 'Try choosing another folder.',
  '먼저 음원이 있는 폴더를 선택하세요.': 'Choose an audio folder first.', '파일 수에 맞는 번호 자릿수를 정할 수 없습니다.': 'Could not determine a number of digits for this file count.', '선택 범위에 번호를 붙일 음원이 없습니다.': 'There are no audio files in the selected scope to number.', '선택한 폴더의 음원': 'audio files in the selected folder', '파일명 앞에 번호를 붙일까요?': 'Add numbers to the beginning of filenames?', '번호 부여': 'Assign Numbers', '번호가 있는 음원 확인 중…': 'Checking for numbered audio files…', '파일명 앞의 번호를 제거할까요?': 'Remove numbers from the beginning of filenames?', '번호 제거': 'Remove Numbers', '번호를 제거할 수 없습니다: ': 'Could not remove numbers: ', '파일을 안전하게 처리하고 있습니다.': 'Processing files safely.', '파일 이름을 순차적으로 바꾸고 있습니다.': 'Renaming files one at a time.', '임시 이름으로 이동': 'Moving to temporary names', '이름 변경': 'Renaming', '목록 갱신': 'Refreshing list', '새 이름 적용 중': 'Applying new names', '작업 실패': 'Operation failed', '작업 일부 완료': 'Operation partially completed', '이름 변경 중…': 'Renaming…', '음원 검색 중…': 'Searching audio files…', '검색 완료': 'Search complete', '작업을 마치지 못했습니다: ': 'Could not complete the operation: ', '파일명을 변경하지 못했습니다: ': 'Could not rename files: ', '이름을 변경하지 못했습니다: ': 'Could not rename: ', '이름에 / 또는 \\를 넣을 수 없습니다.': 'Names cannot contain / or \\.', '이름을 변경했습니다.': 'Name changed.', '음원 파일만 앨범 커버로 사용할 수 있습니다.': 'Only image files can be used as album covers.', '지원하지 않는 이미지 형식입니다.': 'Unsupported image format.', '이미지 파일만 추출할 수 있습니다.': 'Only image files can be exported.', '저장 위치를 선택하세요.': 'Choose a save location.',
  '파일명에서 가수와 제목을 나누는 하이픈(-)을 찾지 못했습니다.': 'Could not find a hyphen (-) separating the artist and title in the filename.', '파일명을 “가수 - 제목” 형식으로 확인해 주세요.': 'Check that the filename uses the “Artist - Title” format.', '가수와 제목을 입력했습니다. 저장 버튼을 눌러 적용하세요.': 'Artist and title filled in. Click Save to apply.', '추출할 앨범 커버가 없습니다.': 'There is no album cover to export.', '앨범 커버 이미지를 저장했습니다.': 'Album cover image exported.', '자를 앨범 커버가 없습니다.': 'There is no album cover to crop.', '이미 정사각형 이미지입니다.': 'The image is already square.', '가운데를 기준으로 정사각형으로 잘랐습니다. 저장을 눌러 적용하세요.': 'Cropped to a centered square. Click Save to apply.', '음원 세부정보를 저장했습니다.': 'Audio metadata saved.', '앨범 커버 삭제를 준비했습니다. 저장을 눌러 적용하세요.': 'Album cover removal is ready. Click Save to apply.', '8MB 이하의 JPG, PNG, GIF, BMP, TIFF 이미지 파일을 선택하세요.': 'Choose a JPG, PNG, GIF, BMP, or TIFF image no larger than 8 MB.', '앨범 커버 이미지를 읽지 못했습니다.': 'Could not read the album cover image.', '저장 중…': 'Saving…',
  '음원': 'audio files', '폴더의 음원': 'audio files in folder', '검색 결과': 'Search results', '검색을 마치지 못했습니다: ': 'Search failed: ', '선택한 폴더에서 음원': 'audio files in the selected folder', '선택한 폴더 바로 안의 음원': 'audio files directly inside the selected folder', '폴더를 열지 못했습니다: ': 'Could not open folder: ', '선택한 폴더 바로 안에 있는 음원': 'audio files directly inside the selected folder',
  '폴더를 열 수 없습니다: ': 'Could not open folder: ', '선택한 경로가 폴더가 아닙니다.': 'The selected path is not a folder.', '폴더를 읽을 수 없습니다: ': 'Could not read folder: ', '폴더 항목을 읽을 수 없습니다: ': 'Could not read a folder item: ', '파일 정보를 읽을 수 없습니다: ': 'Could not read file information: ', '음원 파일 이름이 올바르지 않습니다.': 'Invalid audio filename.', '음원 파일을 읽지 못했습니다: ': 'Could not read audio file: ', '일반 음원 파일만 세부정보를 확인할 수 있습니다.': 'Metadata can only be viewed for regular audio files.', '음원 세부정보를 읽지 못했습니다: ': 'Could not read audio metadata: ', '음원 파일을 열지 못했습니다: ': 'Could not open audio file: ', '이 파일 형식은 세부정보 저장을 지원하지 않습니다.': 'Saving metadata is not supported for this file format.', '세부정보 태그를 준비하지 못했습니다.': 'Could not prepare metadata tags.', '앨범 커버 데이터가 올바르지 않습니다.': 'Invalid album cover data.', '앨범 커버 형식을 확인할 수 없습니다.': 'Could not identify the album cover format.', '이미지 파일만 앨범 커버로 사용할 수 있습니다.': 'Only image files can be used as album covers.', '앨범 커버 데이터를 읽지 못했습니다.': 'Could not read album cover data.', '앨범 커버는 8MB 이하 이미지여야 합니다.': 'Album cover images must be 8 MB or smaller.', '지원하지 않는 이미지 형식입니다. JPG, PNG, GIF, BMP 또는 TIFF를 사용하세요.': 'Unsupported image format. Use JPG, PNG, GIF, BMP, or TIFF.', '세부정보를 파일에 저장하지 못했습니다: ': 'Could not save metadata to file: ', '앨범 커버 데이터 크기가 올바르지 않습니다.': 'Invalid album cover data size.', '이미지 파일만 추출할 수 있습니다.': 'Only image files can be exported.', '앨범 커버를 저장하지 못했습니다: ': 'Could not save album cover: ', '변경할 파일 목록이 비어 있거나 너무 큽니다.': 'The file list is empty or too large to rename.', '지원하는 음원 파일 이름이 올바르지 않습니다.': 'Invalid supported audio filename.', '파일 확장자는 변경할 수 없습니다.': 'File extensions cannot be changed.', '변경 목록에 원본 파일이 중복되었습니다.': 'The rename list contains a duplicate source file.', '새 파일명이 중복되었습니다.': 'The new filename is duplicated.', '원본 음원을 찾을 수 없습니다: ': 'Could not find source audio file: ', '일반 음원 파일만 변경할 수 있습니다: ': 'Only regular audio files can be renamed: ', '같은 이름의 항목이 이미 있습니다: ': 'An item with that name already exists: ', '임시 이름으로 옮기지 못했습니다: ': 'Could not move to a temporary name: ', '새 이름을 적용하지 못했습니다: ': 'Could not apply the new name: ', '변경을 완료하지 못해 원래 이름으로 되돌렸습니다: ': 'Could not complete the rename; restored the original names: ', '변경 실패: ': 'Rename failed: ', ' 복구도 완료하지 못했습니다: ': ' Could not complete rollback either: ',
};
Object.assign(ENGLISH_TEXT, {
  '전체 음원': 'all audio files', '선택한 폴더의 음원': 'audio files in the selected folder', '음원 파일': 'audio file',
  '총 0곡': 'Total 0 tracks', '취소 중…': 'Cancelling…', '알 수 없는 오류': 'Unknown error',
  '이미지 파일을 읽지 못했습니다.': 'Could not read the image file.', 'WEBP 이미지를 열지 못했습니다.': 'Could not open the WEBP image.',
  '이름에 < > : " | ? * 문자는 쓸 수 없어요.': 'Names cannot contain < > : " | ? * characters.',
  '마침표로 시작하는 이름은 숨김 파일이 되어 목록에서 사라져요.': 'Names starting with a dot become hidden files and disappear from the list.',
  '파일명이 너무 길어요. 줄여서 입력해 주세요.': 'The filename is too long. Please shorten it.',
  '다른 이름 변경 작업이 진행 중이에요. 끝난 뒤 다시 시도해 주세요.': 'Another rename is in progress. Try again when it finishes.',
  '사용자가 작업을 취소했습니다.': 'The operation was cancelled.',
  '세부정보를 저장하지 못했어요. 잠겨 있거나 사용 중일 수 있어요.': 'Could not save the metadata. The file may be locked or in use.',
  '앨범 커버를 저장하지 못했어요. 잠겨 있거나 사용 중일 수 있어요.': 'Could not save the album cover. The file may be locked or in use.',
  '파일을 저장하지 못했어요. 잠겨 있거나 사용 중일 수 있어요.': 'Could not save the file. It may be locked or in use.',
  '저장한 파일로 바꾸지 못했어요. 잠겨 있거나 사용 중일 수 있어요.': 'Could not replace the file with the saved version. It may be locked or in use.',
  '이름 끝에는 마침표나 공백을 쓸 수 없어요.': 'Names cannot end with a dot or a space.',
  '이전 작업 기록이 남아 있어요. 폴더를 다시 열어 복구를 먼저 해주세요.': 'A previous operation record remains. Reopen the folder and recover first.',
  '이전 작업이 중단되어 임시 이름으로 남은 파일이 있어요. 폴더를 다시 열어 복구를 먼저 해주세요.': 'A previous operation was interrupted and files remain under temporary names. Reopen the folder and recover first.',
  '작업을 마치지 못했어요. 다시 시도해 주세요.': 'Could not finish the operation. Please try again.',
  '지원하지 않는 이미지 형식입니다. JPG, PNG, GIF, BMP, TIFF 또는 WEBP를 사용하세요.': 'Unsupported image format. Use JPG, PNG, GIF, BMP, TIFF, or WEBP.',

  '음원 목록 확인 중…': 'Checking audio files…', '번호가 있는 음원 확인 중…': 'Checking for numbered audio files…',
  '번호를 변경하고 있어요': 'Updating file numbers', '번호를 제거하고 있어요': 'Removing file numbers', '임시 이름으로 이동 중…': 'Moving to temporary names…', '새 이름 적용 중…': 'Applying new names…', '목록 갱신 중…': 'Refreshing file list…',
  '번호를 준비하지 못했습니다: ': 'Could not prepare numbering: ', '번호를 붙일 음원이 없습니다.': 'There are no audio files to number.',

  '파일명을 변경하지 못했습니다: ': 'Could not rename files: ', '번호를 제거하면 “': 'Removing the number would create a duplicate named “',

  '파일 이름을 순차적으로 바꾸고 있습니다.': 'Renaming files one at a time.',
  '임시 이름으로 이동': 'Moving to temporary names', '목록 갱신': 'Refreshing list', '파일 목록을 새 이름으로 갱신하고 있습니다.': 'Refreshing the file list with the new names.', '임시 이름': 'Temporary name', '새 이름': 'New name',
  '가수별 무작위 순서': 'randomized artist-aware order', '검색 결과가 없습니다': 'No search results',
  '선택한 폴더': 'Selected folder', '음원 폴더 선택': 'Choose Audio Folder',
  '이미지 파일': 'Image files', '세부정보를 불러오지 못했습니다: ': 'Could not load metadata: ',
  '앨범 커버를 추출하지 못했습니다: ': 'Could not export album cover: ', '앨범 커버를 자르지 못했습니다: ': 'Could not crop album cover: ', '세부정보를 저장하지 못했습니다: ': 'Could not save metadata: ',
  '이미지를 읽지 못했습니다.': 'Could not read the image.', '이미지를 열지 못했습니다.': 'Could not open the image.', '이미지 크기를 확인하지 못했습니다.': 'Could not determine image dimensions.', '이미지 편집을 시작하지 못했습니다.': 'Could not start image editing.', '자른 이미지를 만들지 못했습니다.': 'Could not create the cropped image.', '자른 이미지가 8MB를 초과합니다.': 'The cropped image exceeds 8 MB.',
  '트로트': 'Trot', '발라드': 'Ballad', '댄스': 'Dance', '팝': 'Pop', '록': 'Rock', '힙합': 'Hip-hop', '재즈': 'Jazz', '클래식': 'Classical', '포크': 'Folk', '국악': 'Korean Traditional', '기타': 'Other',
});
function translateText(value) {
  if (APP_LANGUAGE !== 'en') return value;
  if (Object.hasOwn(ENGLISH_TEXT, value)) return ENGLISH_TEXT[value];
  const patterns = [
    [/^폴더의 음원 (\d+)개를 불러왔습니다\.$/, (_, n) => `Loaded ${n} audio files from the folder.`],
    [/^선택한 폴더에서 음원 (\d+)개를 불러왔습니다\.$/, (_, n) => `Loaded ${n} audio files from the selected folder.`],
    [/^음원 (\d+)개를 불러왔습니다\.$/, (_, n) => `Loaded ${n} audio files.`],
    [/^([^:]+) 이름 변경$/, (_, name) => `${name} Rename`], [/^([^:]+) 세부정보변경$/, (_, name) => `${name} Edit Details`],
    [/^([0-9]+)개 음원에 가수별 무작위 순서로 번호를 붙였습니다\. 목록은 번호 오름차순입니다\.$/, (_, n) => `Assigned numbers to ${n} audio files in a randomized artist-aware order. The list is sorted by number.`],
    [/^([0-9]+)개 음원에서 앞의 번호를 제거했습니다\.$/, (_, n) => `Removed leading numbers from ${n} audio files.`],
    [/^([A-Z0-9]+) 음원$/, (_, ext) => `${ext} audio`], [/^([A-Z0-9]+) 음원 (\d+)개$/, (_, ext, n) => `${n} ${ext} audio files`],
    [/^번호를 제거하면 “(.+)” 이름이 중복됩니다\. 충돌을 먼저 정리하세요\.$/, (_, name) => `Removing the number would create a duplicate named “${name}”. Resolve the conflict first.`],
    [/^번호를 제거할 이름 “(.+)”이 이미 있습니다\. 충돌을 먼저 정리하세요\.$/, (_, name) => `An item named “${name}” already exists. Resolve the conflict first.`],
    [/^(.+?) 중 제거할 번호가 붙은 파일이 없습니다\.$/, (_, scope) => `No numbered files to remove in ${translateText(scope)}.`],
    [/^이전 작업이 중단되어 임시 이름으로 남은 파일이 (\d+)개 있습니다\. 원래 이름으로 복구할까요\?$/, (_, n) => `A previous operation was interrupted and ${n} files remain under temporary names. Restore their original names?`],
    [/^'(.+)'은\(는\) 윈도우에서 예약된 이름이라 쓸 수 없어요\.$/, (_, name) => `'${name}' is a reserved name on Windows and cannot be used.`],
    [/^파일명이 너무 긴 파일이 (\d+)개 있습니다\. 먼저 파일명을 줄여주세요: (.+)$/, (_, n, names) => `${n} files have names that are too long. Shorten them first: ${names.replace(/ 외$/, ' and more')}`],
    [/^윈도우에서 쓸 수 없는 이름이 (\d+)개 있어요\. 먼저 파일명을 고쳐주세요: (.+)$/, (_, n, names) => `${n} names cannot be used on Windows. Fix the filenames first: ${names.replace(/ 외$/, ' and more')}`],
    [/^(.+) 복구 실패$/, (_, name) => `Could not recover ${name}`],
    [/^(\d+)개는 복구했지만 (\d+)개는 되찾지 못했어요\. 파일이 잠겨 있거나 사용 중일 수 있어요\. 폴더를 다시 열어 복구를 시도해 주세요\.$/, (_, ok, fail) => `Recovered ${ok} files, but ${fail} could not be restored. They may be locked or in use. Reopen the folder to try recovery again.`],
    [/^(.+): 마침표로 시작하는 이름은 숨김 파일이 되어 목록에서 사라져요\.$/, (_, name) => `${name}: names starting with a dot become hidden files and disappear from the list.`],
    [/^새 이름을 적용하지 못했어요: (.+)\. 잠겨 있거나 사용 중일 수 있어요\.$/, (_, name) => `Could not apply the new name: ${name}. The file may be locked or in use.`],
    [/^이름을 바꾸지 못했어요: (.+)\. 잠겨 있거나 사용 중일 수 있어요\.$/, (_, name) => `Could not rename: ${name}. The file may be locked or in use.`],
    [/^원래 파일명 복구에 실패했습니다: (.+)$/, (_, e) => `Could not restore the original filenames: ${e}`],
    [/^원본 복구 준비에 실패했습니다: (.+)$/, (_, e) => `Could not prepare to restore the originals: ${e}`],
    [/^이미지 파일을 읽지 못했습니다: (.+)$/, (_, e) => `Could not read the image file: ${e}`],
    [/^작업 기록을 만들지 못했습니다: (.+)$/, (_, e) => `Could not create the operation record: ${e}`],
    [/^작업 기록을 읽지 못했습니다: (.+)$/, (_, e) => `Could not read the operation record: ${e}`],
    [/^작업 기록을 저장하지 못했습니다: (.+)$/, (_, e) => `Could not save the operation record: ${e}`],
    [/^작업 기록이 손상되어 원래 이름을 알 수 없어요\. 임시 이름으로 남은 파일 (\d+)개를 '복구된 파일' 이름으로 되찾았으니, 확장자를 확인해 이름을 고쳐 주세요\.$/, (_, n) => `The operation record was damaged, so the original names are unknown. ${n} files left under temporary names were restored with 'recovered file' names; check their extensions and rename them.`],
  ];
  for (const [pattern, replacement] of patterns) { const match = value.match(pattern); if (match) return replacement(...match); }
  for (const [korean, english] of Object.entries(ENGLISH_TEXT)) {
    if (korean.endsWith(': ') && value.startsWith(korean)) return english + translateText(value.slice(korean.length));
    if (korean.endsWith(' ') && value.startsWith(korean)) return english + translateText(value.slice(korean.length));
  }
  return value;
}
function localizeStaticUi() {
  if (APP_LANGUAGE !== 'en') return;
  document.documentElement.lang = 'en';
  document.title = translateText(document.title);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const original = node.nodeValue;
    const trimmed = original.trim();
    const translated = translateText(trimmed);
    if (translated !== trimmed) node.nodeValue = original.replace(trimmed, translated);
  }
  for (const element of document.body.querySelectorAll('*')) {
    for (const attribute of ['aria-label', 'aria-valuetext', 'title', 'placeholder', 'alt']) {
      if (element.hasAttribute(attribute)) element.setAttribute(attribute, translateText(element.getAttribute(attribute)));
    }
  }
  for (const option of $('#details-genre-values').options) {
    const translated = translateText(option.value);
    option.value = translated;
    option.textContent = translated;
  }
}
const albumArtQueue = [];
let albumArtWorkers = 0;
let detailsSession = null;
let detailsOpening = false;
let detailsSaving = false;
let detailsCropping = false;
const DETAIL_GROUPS = [
  { title: '기본 정보', fields: [
    ['title', '제목'], ['artist', '가수 / 아티스트'], ['album', '앨범'], ['album_artist', '앨범 아티스트'],
    ['genre', '장르'], ['year', '연도 / 날짜'], ['track_number', '트랙 번호'], ['disc_number', '디스크 번호'],
  ] },
  { title: '참여 정보', fields: [['composer', '작곡가']] },
  { title: '추가 정보', fields: [['comment', '설명']] },
];
const DETAIL_FIELDS = DETAIL_GROUPS.flatMap(group => group.fields);
const platformName = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent;
localizeStaticUi();
window.__TAURI__.window.getCurrentWindow().setTitle(translateText('트랙셔플')).catch(() => {});
$('#search-shortcut').textContent = /mac/i.test(platformName) ? '⌘ K' : 'Ctrl K';

function errorText(error) { return error?.message ?? String(error ?? '알 수 없는 오류'); }
function notify(message, isError = false) {
  toastEl.textContent = translateText(message);
  toastEl.classList.toggle('error', isError);
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 3800);
}
function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = bytes / 1024, i = 0;
  while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
  return `${size.toFixed(size < 10 ? 1 : 0)} ${units[i]}`;
}
function formatDate(date) {
  if (!date) return '—';
  return new Intl.DateTimeFormat(APP_LOCALE, { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}
function normalizeUnicode(value) { return String(value ?? '').normalize('NFC'); }
const AUDIO_EXTENSIONS = new Set(['aac','aiff','flac','m4a','mp3','ogg','opus','wav','wma']);
const DETAILS_EDIT_EXTENSIONS = new Set(['aac','aiff','flac','m4a','mp3','ogg','opus','wav']);
const VIDEO_EXTENSIONS = new Set(['3g2','3gp','asf','avi','flv','m2ts','m2v','m4v','mkv','mov','mp4','mpeg','mpg','mts','ogv','ts','vob','webm','wmv']);
function audioExtension(name) { return String(name).match(/\.[^.]+$/)?.[0] ?? ''; }
function stripAudioExtension(name) { const extension = audioExtension(name); return extension ? String(name).slice(0, -extension.length) : String(name); }
function fixedNumberPrefix(name) { return String(name).match(/^\d+\.\s*/)?.[0] ?? ''; }
function editableStem(entry) {
  const stem = stripAudioExtension(entry.name);
  const prefix = fixedNumberPrefix(stem);
  return stem.slice(prefix.length);
}
function isAudioName(name) { const extension = audioExtension(name).slice(1).toLowerCase(); return AUDIO_EXTENSIONS.has(extension) && !VIDEO_EXTENSIONS.has(extension); }
function supportsAudioDetails(name) { return DETAILS_EDIT_EXTENSIONS.has(audioExtension(name).slice(1).toLowerCase()); }
const invoke = (...args) => window.__TAURI__.core.invoke(...args);
function normalizeEntries(entries) {
  return entries.map(entry => ({ ...entry, originalName: entry.name, name: normalizeUnicode(entry.name), modified: entry.modified ? new Date(entry.modified) : null }))
    .sort((left, right) => left.name.toLowerCase() < right.name.toLowerCase() ? -1 : left.name.toLowerCase() > right.name.toLowerCase() ? 1 : 0);
}
async function chooseFolder() {
  try {
    const selected = await window.__TAURI__.dialog.open({ directory: true, multiple: false, title: translateText('음원 폴더 선택') });
    if (!selected) return;
    stopPlayback();
    $('#extension-filter').value = 'all';
    $('#search').value = '';
    const folderPath = Array.isArray(selected) ? selected[0] : selected;
    const interrupted = await invoke('check_interrupted', { path: folderPath }).catch(() => 0);
    let recoverError = null;
    if (interrupted > 0 && window.confirm(translateText(`이전 작업이 중단되어 임시 이름으로 남은 파일이 ${interrupted}개 있습니다. 원래 이름으로 복구할까요?`))) {
      try { await invoke('recover_interrupted', { path: folderPath }); }
      catch (error) { recoverError = error; }
    }
    const entries = await invoke('list_audio', { path: folderPath });
    const folderName = normalizeUnicode(folderPath.replace(/[\/]+$/, '').split(/[\/]/).pop() || '선택한 폴더');
    state.root = { name: folderName, path: folderPath };
    state.current = folderPath;
    state.selected = null;
    await renderDirectory(normalizeEntries(entries));
    welcome.classList.add('hidden'); workspace.classList.remove('hidden');
    if (recoverError) notify(errorText(recoverError), true);
    else notify(`폴더의 음원 ${entries.length}개를 불러왔습니다.`);
  } catch (error) {
    notify(`폴더를 열지 못했습니다: ${errorText(error)}`, true);
  }
}
async function getFolderAndAudioEntries() {
  return normalizeEntries(await invoke('list_audio', { path: state.current }));
}
function filterBySelectedExtension(entries) {
  const extension = $('#extension-filter').value || 'all';
  return extension === 'all' ? entries : entries.filter(entry => audioExtension(entry.name).slice(1).toLowerCase() === extension);
}
function updateExtensionFilter(entries) {
  const select = $('#extension-filter');
  const previous = select.value || 'all';
  const extensions = [...new Set(entries.map(entry => audioExtension(entry.name).slice(1).toLowerCase()).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right));
  select.replaceChildren(new Option(translateText('전체'), 'all'));
  for (const extension of extensions) select.add(new Option(extension.toUpperCase(), extension));
  select.value = extensions.includes(previous) ? previous : 'all';
}
function renderFilteredEntries() {
  const needle = normalizeUnicode($('#search').value.trim()).toLocaleLowerCase(APP_LOCALE);
  const extension = $('#extension-filter').value || 'all';
  let visible = filterBySelectedExtension(state.entries);
  if (needle) visible = visible.filter(entry => normalizeUnicode(entry.name).toLocaleLowerCase(APP_LOCALE).includes(needle));
  renderRows(visible);
  updateFolderSummary();
}
function updateFolderSummary() {
  const order = ['mp3', 'flac', 'm4a', 'aac', 'ogg', 'opus', 'wav', 'aiff', 'wma'];
  const counts = new Map();
  for (const entry of state.entries) {
    const ext = audioExtension(entry.name).slice(1).toLowerCase();
    if (ext) counts.set(ext, (counts.get(ext) || 0) + 1);
  }
  const parts = order.filter(ext => counts.has(ext)).map(ext => ext.toUpperCase() + ' ' + counts.get(ext).toLocaleString(APP_LOCALE) + (APP_LANGUAGE === 'en' ? '' : '곡'));
  const total = state.entries.length.toLocaleString(APP_LOCALE);
  $('#item-count').textContent = (APP_LANGUAGE === 'en' ? 'Total ' + total + ' tracks' : '총 ' + total + '곡')
    + (parts.length ? '\n' + parts.join(' · ') : '');
}
function numberDigitsForCount(count) {
  let remaining = Math.max(0, Math.floor(count));
  let digits = 0;
  do {
    digits++;
    remaining = Math.floor(remaining / 10);
  } while (remaining > 0);
  return Math.max(3, digits);
}
async function renderDirectory(entriesOverride) {
  if (!state.current) return;
  state.editing = null;
  state.searchToken++;
  state.entries = entriesOverride ?? await getFolderAndAudioEntries();
  updateExtensionFilter(state.entries);
  renderBreadcrumbs();
  state.selected = null;
  renderFilteredEntries();
  setOperationStatus('확인');
}

function renderBreadcrumbs() {
  const container = $('#breadcrumbs');
  container.replaceChildren();
  const crumb = document.createElement('span');
  crumb.className = 'crumb current';
  crumb.textContent = normalizeUnicode(state.root.name);
  crumb.title = normalizeUnicode(state.root.name);
  crumb.setAttribute('aria-current', 'page');
  container.append(crumb);
}
function renderRows(entries) {
  albumArtObserver?.disconnect();
  list.replaceChildren();
  const empty = $('#empty-state');
  if (entries.length === 0) {
    empty.classList.remove('hidden');
    const searching = $('#search').value.trim();
    $('#empty-title').textContent = translateText(searching ? '검색 결과가 없습니다' : '음원 파일이 없어요');
    $('#empty-description').textContent = translateText(searching ? '다른 이름으로 검색해 보세요.' : '다른 폴더를 선택해 보세요.');
    return;
  }
  empty.classList.add('hidden');
  for (const entry of entries) {
    const row = document.createElement('tr');
    row.dataset.fileName = entry.name;
    if (playingName && playingName === (entry.originalName ?? entry.name)) row.classList.add('playing');
    const nameCell = document.createElement('td');
    const nameWrap = document.createElement('div'); nameWrap.className = 'name-cell';
    const icon = document.createElement('span'); icon.className = 'entry-icon file'; icon.textContent = fileGlyph(entry.name);
    if (isAudioName(entry.name)) {
      const cover = document.createElement('img'); cover.className = 'album-art-image'; cover.alt = ''; cover.decoding = 'async';
      icon.append(cover);
      queueAlbumArt(entry, cover);
      icon.classList.add('audio-playable');
      icon.title = translateText(playingName === (entry.originalName ?? entry.name) ? '정지' : '재생');
      icon.addEventListener('click', (event) => {
        event.stopPropagation();
        togglePlayback(entry);
      });
    }
    nameWrap.append(icon);
    if (state.editing === entry) {
      const input = document.createElement('input'); input.className = 'inline-rename-input'; input.value = normalizeUnicode(editableStem(entry)); input.setAttribute('aria-label', translateText('새 파일명(번호와 확장자 제외)'));
      const save = document.createElement('button'); save.className = 'inline-rename-action save'; save.type = 'button'; save.textContent = translateText('저장'); save.setAttribute('aria-label', translateText('이름 변경 저장'));
      const cancel = document.createElement('button'); cancel.className = 'inline-rename-action'; cancel.type = 'button'; cancel.textContent = translateText('취소'); cancel.setAttribute('aria-label', translateText('이름 변경 취소'));
      save.addEventListener('click', event => { event.stopPropagation(); renameEntry(entry, input.value); });
      cancel.addEventListener('click', event => { event.stopPropagation(); cancelInlineRename(); });
      input.addEventListener('click', event => event.stopPropagation());
      input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); renameEntry(entry, input.value); } if (event.key === 'Escape') { event.preventDefault(); cancelInlineRename(); } });
      nameWrap.append(input, save, cancel);
      requestAnimationFrame(() => { input.focus(); input.select(); });
    } else {
      const name = document.createElement('span'); name.className = 'entry-name'; name.textContent = normalizeUnicode(entry.name);
      nameWrap.append(name);
      const edit = document.createElement('button'); edit.className = 'inline-edit-button'; edit.type = 'button'; edit.textContent = translateText('이름 변경'); edit.title = translateText('이름 변경'); edit.setAttribute('aria-label', translateText(`${normalizeUnicode(entry.name)} 이름 변경`));
      edit.addEventListener('click', event => { event.stopPropagation(); startInlineRename(entry); });
      nameWrap.append(edit);
      if (supportsAudioDetails(entry.name)) {
        const details = document.createElement('button'); details.className = 'inline-details-button'; details.type = 'button'; details.textContent = translateText('세부정보변경'); details.title = translateText('세부정보변경'); details.setAttribute('aria-label', translateText(`${normalizeUnicode(entry.name)} 세부정보변경`));
        details.addEventListener('click', event => { event.stopPropagation(); openAudioDetails(entry); });
        nameWrap.append(details);
      }
    }
    nameCell.append(nameWrap);
    const typeCell = document.createElement('td'); typeCell.textContent = translateText(extensionLabel(entry.name));
    const dateCell = document.createElement('td'); dateCell.textContent = formatDate(entry.modified);
    const sizeCell = document.createElement('td'); sizeCell.textContent = formatSize(entry.size ?? 0);
    row.append(nameCell, typeCell, dateCell, sizeCell);
    list.append(row);
  }
}
const albumArtObserver = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver((records) => {
      for (const record of records) {
        if (!record.isIntersecting) continue;
        albumArtObserver.unobserve(record.target);
        const task = record.target._albumArtTask;
        if (task) { albumArtQueue.push(task); }
      }
      pumpAlbumArtQueue();
    }, { rootMargin: '400px 0px' })
  : null;
function queueAlbumArt(entry, image) {
  if (entry.albumArtLoaded) {
    if (entry.albumArt) image.src = entry.albumArt;
    return;
  }
  if (albumArtObserver) {
    image._albumArtTask = { entry, image };
    albumArtObserver.observe(image);
    return;
  }
  albumArtQueue.push({ entry, image });
  pumpAlbumArtQueue();
}
let player = null;
let playingName = null;
let playVolume = localStorage.getItem('play-volume') === null ? 80 : Math.min(100, Math.max(0, Number(localStorage.getItem('play-volume')) || 0));
function formatPlayTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}
function updatePlayProgress() {
  const duration = player?.duration;
  const current = player?.currentTime ?? 0;
  $('#play-bar-seek').value = Number.isFinite(duration) && duration > 0 ? Math.round(current / duration * 1000) : 0;
  $('#play-bar-time').textContent = formatPlayTime(current) + ' / ' + formatPlayTime(duration);
}
function stopPlayback() {
  if (player) { const audio = player; player = null; audio.pause(); audio.removeAttribute('src'); audio.load(); }
  playingName = null;
  $('#play-bar').classList.add('hidden');
  document.body.classList.remove('playing');
  list.querySelectorAll('tr.playing').forEach(row => row.classList.remove('playing'));
}
function togglePlayback(entry) {
  const name = entry.originalName ?? entry.name;
  if (player && playingName === name) { stopPlayback(); return; }
  stopPlayback();
  const separator = state.current.includes('\\') ? '\\' : '/';
  const filePath = state.current.replace(/[\\/]+$/, '') + separator + name;
  const audio = new Audio(window.__TAURI__.core.convertFileSrc(filePath));
  audio.volume = playVolume / 100;
  player = audio;
  playingName = name;
  const stem = stripAudioExtension(entry.name);
  $('#play-bar-label').textContent = '▶ ' + stem.slice(fixedNumberPrefix(stem).length);
  $('#play-bar').classList.remove('hidden');
  document.body.classList.add('playing');
  list.querySelector(`tr[data-file-name="${CSS.escape(entry.name)}"]`)?.classList.add('playing');
  updatePlayProgress();
  audio.addEventListener('loadedmetadata', () => { if (player === audio) updatePlayProgress(); });
  audio.addEventListener('timeupdate', () => { if (player === audio) updatePlayProgress(); });
  audio.addEventListener('ended', () => { if (player === audio) stopPlayback(); });
  audio.addEventListener('error', () => {
    if (player !== audio) return;
    stopPlayback();
    notify('재생하지 못했어요. 파일 형식을 지원하지 않거나 파일이 없을 수 있어요.', true);
  });
  audio.play().catch(() => {
    if (player !== audio) return;
    stopPlayback();
    notify('재생하지 못했어요. 파일 형식을 지원하지 않거나 파일이 없을 수 있어요.', true);
  });
}
function pumpAlbumArtQueue() {
  while (albumArtWorkers < 4 && albumArtQueue.length) {
    const task = albumArtQueue.shift();
    albumArtWorkers++;
    readAlbumArt(task.entry).then(dataUrl => {
      task.entry.albumArt = dataUrl;
      task.entry.albumArtLoaded = true;
      if (dataUrl && task.image.isConnected) task.image.src = dataUrl;
    }).catch(() => { task.entry.albumArtLoaded = true; }).finally(() => {
      albumArtWorkers--;
      pumpAlbumArtQueue();
    });
  }
}
async function readAlbumArt(entry) {
  return invoke('read_album_art', { path: state.current, name: entry.originalName ?? entry.name });
}
function renderDetailsFields(details) {
  const container = $('#details-fields');
  container.replaceChildren();
  for (const group of DETAIL_GROUPS) {
    const section = document.createElement('section'); section.className = 'details-group';
    const heading = document.createElement('h3'); heading.textContent = translateText(group.title);
    const fields = document.createElement('div'); fields.className = 'details-group-fields';
    for (const [key, label] of group.fields) {
      const row = document.createElement('div'); row.className = `details-field${key === 'comment' ? ' wide' : ''}`;
      const fieldHeading = document.createElement('div'); fieldHeading.className = 'details-field-heading';
      const caption = document.createElement('label'); caption.textContent = translateText(label); caption.htmlFor = `details-field-${key}`;
      fieldHeading.append(caption);
      const input = key === 'comment' ? document.createElement('textarea') : document.createElement('input');
      input.id = `details-field-${key}`; input.dataset.detailKey = key; input.value = details[key] ?? ''; input.setAttribute('aria-label', translateText(label));
      if (key === 'artist') {
        const autoFill = document.createElement('button');
        autoFill.className = 'button button-primary details-auto-fill-button';
        autoFill.type = 'button';
        autoFill.textContent = translateText('파일명에서 가져오기');
        autoFill.setAttribute('aria-label', translateText('파일명에서 가수와 제목 가져오기'));
        autoFill.addEventListener('click', fillTitleAndArtistFromFilename);
        fieldHeading.append(autoFill);
      }
      if (key === 'genre') { input.setAttribute('list', 'details-genre-values'); input.placeholder = translateText('목록에서 선택하거나 직접 입력'); }
      if (key === 'year') { input.inputMode = 'numeric'; input.placeholder = translateText('예: 2025 또는 2025-03-15'); }
      if (key === 'track_number' || key === 'disc_number') { input.inputMode = 'numeric'; input.placeholder = translateText('예: 03 또는 03/12'); }
      if (key === 'comment') { input.rows = 3; input.placeholder = translateText('필요한 설명을 입력하세요'); }
      if (key === 'title') {
        input.addEventListener('keydown', (event) => {
          if (event.key !== 'Tab' || event.shiftKey) return;
          const artistInput = container.querySelector('[data-detail-key="artist"]');
          if (!artistInput) return;
          event.preventDefault();
          artistInput.focus();
        });
      }
      input.addEventListener('input', updateDetailsDirtyState);
      row.append(fieldHeading, input); fields.append(row);
    }
    section.append(heading, fields); container.append(section);
  }
}
function notifyDetails(message, isError = false) {
  const box = $('#details-message');
  box.textContent = translateText(message);
  box.classList.toggle('error', isError);
  box.classList.remove('hidden');
}
function setDetailsCover(dataUrl) {
  const image = $('#details-cover');
  const placeholder = $('#details-cover-placeholder');
  if (dataUrl) { image.src = dataUrl; image.classList.remove('hidden'); placeholder.classList.add('hidden'); }
  else { image.removeAttribute('src'); image.classList.add('hidden'); placeholder.classList.remove('hidden'); }
}
const COVER_TYPE_LABELS = { CoverFront: '앞표지', CoverBack: '뒤표지' };
function remainingCovers() {
  if (!detailsSession) return [];
  return detailsSession.covers.map((cover, index) => ({ ...cover, index })).filter(cover => !detailsSession.removedCoverIndexes.includes(cover.index));
}
function currentCover() {
  const covers = remainingCovers();
  if (!covers.length) return null;
  detailsSession.coverPos = Math.min(Math.max(detailsSession.coverPos, 0), covers.length - 1);
  return covers[detailsSession.coverPos];
}
function refreshDetailsCover() {
  if (!detailsSession) return;
  const covers = remainingCovers();
  const cover = currentCover();
  const nav = $('#details-cover-nav');
  setDetailsCover(cover?.data_url || null);
  nav.classList.toggle('hidden', covers.length < 2);
  if (covers.length >= 2 && cover) {
    const label = COVER_TYPE_LABELS[cover.pic_type] || '기타 그림';
    $('#details-cover-count').textContent = `${detailsSession.coverPos + 1} / ${covers.length} · ${translateText(label)}`;
  }
}
function frontCoverDataUrl() {
  const covers = remainingCovers();
  return (covers.find(cover => cover.pic_type === 'CoverFront') || covers[0])?.data_url || null;
}
function applyCoverPreview(file, preview) {
  const cover = currentCover();
  detailsSession.newCoverFile = file;
  const frontRemoved = detailsSession.removedCoverIndexes.some(index => detailsSession.covers[index]?.pic_type === 'CoverFront');
  if (frontRemoved && !cover?.isPlaceholder) {
    // 앞표지를 지운 뒤 새 그림을 넣으면 남은 그림을 덮지 말고 새 앞표지로 추가한다.
    detailsSession.coverReplaceIndex = null;
    detailsSession.coverReplaceBackup = null;
    detailsSession.covers.push({ data_url: preview, pic_type: 'CoverFront', isPlaceholder: true });
    detailsSession.coverPos = remainingCovers().length - 1;
    refreshDetailsCover();
    return;
  }
  if (cover?.isPlaceholder) {
    // 커버가 없던 곡에 넣은 미리보기를 다시 바꾸는 경우: 백업으로 만들지 않는다.
    detailsSession.covers[cover.index].data_url = preview;
    detailsSession.coverReplaceIndex = null;
    detailsSession.coverReplaceBackup = null;
  } else if (cover) {
    if (detailsSession.coverReplaceIndex !== cover.index) {
      detailsSession.coverReplaceBackup = detailsSession.covers[cover.index].data_url;
    }
    detailsSession.coverReplaceIndex = cover.index;
    detailsSession.covers[cover.index].data_url = preview;
  } else {
    detailsSession.coverReplaceIndex = null;
    detailsSession.covers.push({ data_url: preview, pic_type: 'CoverFront', isPlaceholder: true });
    detailsSession.coverPos = detailsSession.covers.length - 1;
  }
  refreshDetailsCover();
}
async function openAudioDetails(entry) {
  if (detailsOpening || $('#details-dialog').open) return;
  detailsOpening = true;
  try {
    const result = await invoke('read_audio_details', { path: state.current, name: entry.originalName ?? entry.name });
    const covers = result.covers?.length ? result.covers : (result.cover_data_url ? [{ data_url: result.cover_data_url, pic_type: 'CoverFront' }] : []);
    const frontPos = covers.findIndex(cover => cover.pic_type === 'CoverFront');
    detailsSession = { entry, initial: { ...result.details }, covers, coverPos: frontPos >= 0 ? frontPos : 0, removedCoverIndexes: [], coverDataUrl: result.cover_data_url ?? null, newCoverFile: null, coverReplaceIndex: null, coverReplaceBackup: null, removeCover: false };
    $('#details-filename').textContent = entry.name;
    renderDetailsFields(detailsSession.initial);
    refreshDetailsCover();
    $('#details-message').textContent = '';
    $('#details-message').classList.add('hidden');
    $('#details-message').classList.remove('error');
    updateDetailsDirtyState();
    document.body.classList.add('details-open');
    document.documentElement.classList.add('details-open');
    $('#details-dialog').showModal();
  } catch (error) {
    detailsSession = null;
    $('#details-filename').textContent = entry.name;
    renderDetailsFields({});
    setDetailsCover(null);
    $('#details-message').textContent = '';
    $('#details-message').classList.add('hidden');
    $('#details-message').classList.remove('error');
    updateDetailsDirtyState();
    document.body.classList.add('details-open');
    document.documentElement.classList.add('details-open');
    if (!$('#details-dialog').open) $('#details-dialog').showModal();
    notifyDetails(`세부정보를 불러오지 못했습니다: ${errorText(error)}`, true);
  } finally { detailsOpening = false; }
}
function currentDetailsValues() {
  return Object.fromEntries(DETAIL_FIELDS.map(([key]) => [key, $(`[data-detail-key="${key}"]`).value]));
}
function fillTitleAndArtistFromFilename() {
  if (!detailsSession) return;
  let stem = normalizeUnicode(stripAudioExtension(detailsSession.entry.name)).slice(fixedNumberPrefix(normalizeUnicode(stripAudioExtension(detailsSession.entry.name))).length);
  const separator = stem.match(/\s+-\s+/) || stem.match(/-/);
  if (!separator) { notifyDetails('파일명에서 가수와 제목을 나누는 하이픈(-)을 찾지 못했습니다.', true); return; }
  const artist = stem.slice(0, separator.index).trim();
  const title = stem.slice(separator.index + separator[0].length).trim();
  if (!artist || !title) { notifyDetails('파일명을 “가수 - 제목” 형식으로 확인해 주세요.', true); return; }
  $('[data-detail-key="artist"]').value = artist;
  $('[data-detail-key="title"]').value = title;
  updateDetailsDirtyState();
  notifyDetails('가수와 제목을 입력했습니다. 저장 버튼을 눌러 적용하세요.');
}
function updateDetailsDirtyState() {
  if (!detailsSession) { $('#details-save').disabled = true; $('#details-remove-cover').disabled = true; $('#details-crop-cover').disabled = true; return; }
  const current = currentDetailsValues();
  const fieldsChanged = DETAIL_FIELDS.some(([key]) => current[key] !== (detailsSession.initial[key] ?? ''));
  $('#details-save').disabled = detailsCropping || (!fieldsChanged && !detailsSession.newCoverFile && !detailsSession.removeCover && !detailsSession.removedCoverIndexes.length);
  const shownCover = currentCover();
  const canRemoveCover = Boolean(detailsSession.newCoverFile || shownCover);
  const hasCover = Boolean(detailsSession.newCoverFile || shownCover?.data_url);
  $('#details-crop-cover').disabled = detailsCropping || detailsSaving || !hasCover;
  $('#details-change-cover').disabled = detailsCropping || detailsSaving;
  $('#details-extract-cover').disabled = detailsCropping || detailsSaving || !hasCover;
  $('#details-remove-cover').disabled = detailsCropping || detailsSaving || !canRemoveCover;
}
function blobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('이미지 파일을 읽지 못했습니다.'));
    reader.readAsDataURL(blob);
  });
}
let coverExtracting = false;
async function extractAudioCover() {
  if (!detailsSession || coverExtracting) return;
  coverExtracting = true;
  try {
    const cover = detailsSession.newCoverFile ? await blobAsDataUrl(detailsSession.newCoverFile) : currentCover()?.data_url || null;
    if (!cover) { notifyDetails('추출할 앨범 커버가 없습니다.', true); return; }
    const mime = detailsSession.newCoverFile?.type || cover.slice(5).split(';')[0];
    const extension = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/bmp': 'bmp', 'image/tiff': 'tiff' })[mime] || 'img';
    const outputPath = await window.__TAURI__.dialog.save({
      defaultPath: `${stripAudioExtension(detailsSession.entry.name)}-cover.${extension}`,
      filters: [{ name: translateText('이미지 파일'), extensions: [extension] }],
    });
    if (!outputPath) return;
    await invoke('export_album_cover', { outputPath, dataUrl: cover });
    notifyDetails('앨범 커버 이미지를 저장했습니다.');
  } catch (error) { notifyDetails(`앨범 커버를 추출하지 못했습니다: ${errorText(error)}`, true); }
  finally { coverExtracting = false; }
}
async function centerCropSquare(blob) {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('이미지를 열지 못했습니다.'));
      element.src = objectUrl;
    });
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height) throw new Error('이미지 크기를 확인하지 못했습니다.');
    if (width === height) return null;
    const side = Math.min(width, height);
    const canvas = document.createElement('canvas');
    canvas.width = side;
    canvas.height = side;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('이미지 편집을 시작하지 못했습니다.');
    context.drawImage(image, (width - side) / 2, (height - side) / 2, side, side, 0, 0, side, side);
    const outputType = blob.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const cropped = await new Promise((resolve, reject) => canvas.toBlob(result => result ? resolve(result) : reject(new Error('자른 이미지를 만들지 못했습니다.')), outputType, outputType === 'image/jpeg' ? 0.92 : undefined));
    if (cropped.size > 8 * 1024 * 1024) throw new Error('자른 이미지가 8MB를 초과합니다.');
    return cropped;
  } finally { URL.revokeObjectURL(objectUrl); }
}
async function cropAudioCover() {
  const session = detailsSession;
  if (!session || detailsCropping) return;
  detailsCropping = true;
  updateDetailsDirtyState();
  try {
    const source = session.newCoverFile || (currentCover()?.data_url ? await (await fetch(currentCover().data_url)).blob() : null);
    if (!source) { notifyDetails('자를 앨범 커버가 없습니다.', true); return; }
    const cropped = await centerCropSquare(source);
    if (detailsSession !== session) return;
    if (!cropped) { notifyDetails('이미 정사각형 이미지입니다.'); return; }
    const extension = cropped.type === 'image/jpeg' ? 'jpg' : 'png';
    const file = new File([cropped], `album-cover.${extension}`, { type: cropped.type });
    const preview = await blobAsDataUrl(file);
    if (detailsSession !== session) return;
    applyCoverPreview(file, preview);
    session.removeCover = false;
    updateDetailsDirtyState();
    notifyDetails('가운데를 기준으로 정사각형으로 잘랐습니다. 저장을 눌러 적용하세요.');
  } catch (error) {
    if (detailsSession === session) notifyDetails(`앨범 커버를 자르지 못했습니다: ${errorText(error)}`, true);
  } finally {
    detailsCropping = false;
    updateDetailsDirtyState();
  }
}
async function saveAudioDetails() {
  if (!detailsSession || detailsCropping || $('#details-save').disabled) return;
  const detailsToSave = currentDetailsValues();
  stopPlayback();
  detailsSaving = true;
  const button = $('#details-save'); button.disabled = true; button.textContent = translateText('저장 중…');
  $('#details-close').disabled = true; $('#details-close-x').disabled = true;
  $('#details-fields').querySelectorAll('input,textarea').forEach(input => { input.disabled = true; });
  $('#details-change-cover').disabled = true; $('#details-extract-cover').disabled = true; $('#details-crop-cover').disabled = true; $('#details-remove-cover').disabled = true;
  try {
    const coverDataUrl = detailsSession.newCoverFile ? await blobAsDataUrl(detailsSession.newCoverFile) : null;
    const removeCover = detailsSession.removeCover;
    const removeCoverIndexes = [...detailsSession.removedCoverIndexes];
    await invoke('save_audio_details', {
      path: state.current, name: detailsSession.entry.originalName ?? detailsSession.entry.name, details: detailsToSave, coverDataUrl, removeCover, removeCoverIndexes, replaceCoverIndex: detailsSession.coverReplaceIndex,
    });
    detailsSession.initial = detailsToSave;
    detailsSession.covers = detailsSession.covers.filter((cover, index) => !removeCoverIndexes.includes(index));
    detailsSession.removedCoverIndexes = [];
    detailsSession.coverPos = 0;
    if (coverDataUrl) {
      if (detailsSession.coverReplaceIndex === null) {
        detailsSession.covers = detailsSession.covers.filter(cover => cover.pic_type !== 'CoverFront');
        detailsSession.covers.push({ data_url: coverDataUrl, pic_type: 'CoverFront' });
        detailsSession.coverPos = detailsSession.covers.length - 1;
      }
      detailsSession.newCoverFile = null;
      detailsSession.coverReplaceIndex = null;
      detailsSession.coverReplaceBackup = null;
    }
    if (removeCover) { detailsSession.covers = detailsSession.covers.filter(cover => cover.pic_type !== 'CoverFront'); detailsSession.removeCover = false; }
    detailsSession.coverDataUrl = frontCoverDataUrl();
    refreshDetailsCover();
    detailsSession.entry.albumArt = detailsSession.coverDataUrl;
    detailsSession.entry.albumArtLoaded = true;
    for (const image of list.querySelectorAll('img.album-art-image')) {
      const row = image.closest('tr');
      if (row?.dataset.fileName === detailsSession.entry.name) {
        if (detailsSession.coverDataUrl) image.src = detailsSession.coverDataUrl;
        else image.removeAttribute('src');
      }
    }
    updateDetailsDirtyState();
    notifyDetails('음원 세부정보를 저장했습니다.');
  } catch (error) { notifyDetails(`세부정보를 저장하지 못했습니다: ${errorText(error)}`, true); }
  finally {
    detailsSaving = false;
    button.textContent = translateText('저장');
    $('#details-close').disabled = false; $('#details-close-x').disabled = false;
    $('#details-fields').querySelectorAll('input,textarea').forEach(input => { input.disabled = false; });
    $('#details-change-cover').disabled = false; $('#details-extract-cover').disabled = false; $('#details-crop-cover').disabled = false;
    updateDetailsDirtyState();
  }
}
function closeAudioDetails() {
  if ($('#details-dialog').open) $('#details-dialog').close();
}
let coverChanging = false;
$('#details-change-cover').addEventListener('click', async () => {
  if (!detailsSession || coverChanging) return;
  coverChanging = true;
  try {
    const selected = await window.__TAURI__.dialog.open({
      multiple: false,
      title: translateText('앨범 커버 이미지 선택'),
      filters: [{ name: translateText('이미지 파일'), extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tif', 'tiff', 'webp'] }],
    });
    if (!selected) return;
    let dataUrl = await invoke('read_image_file', { path: selected });
    if (dataUrl.startsWith('data:image/webp')) {
      const image = await new Promise((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error('WEBP 이미지를 열지 못했습니다.'));
        element.src = dataUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0);
      dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    }
    const blob = await (await fetch(dataUrl)).blob();
    const extension = dataUrl.slice(5).split(';')[0].split('/')[1].replace('jpeg', 'jpg');
    const file = new File([blob], `album-cover.${extension}`, { type: blob.type });
    applyCoverPreview(file, dataUrl);
    detailsSession.removeCover = false;
    updateDetailsDirtyState();
  } catch (error) {
    notifyDetails(`앨범 커버 이미지를 읽지 못했습니다: ${errorText(error)}`, true);
  } finally { coverChanging = false; }
});
$('#details-crop-cover').addEventListener('click', cropAudioCover);
$('#details-remove-cover').addEventListener('click', () => {
  if (!detailsSession) return;
  if (detailsSession.newCoverFile) {
    detailsSession.newCoverFile = null;
    if (detailsSession.covers.some(cover => cover.isPlaceholder)) {
      detailsSession.covers = detailsSession.covers.filter(cover => !cover.isPlaceholder);
    } else if (detailsSession.coverReplaceIndex !== null && detailsSession.covers[detailsSession.coverReplaceIndex]) {
      detailsSession.covers[detailsSession.coverReplaceIndex].data_url = detailsSession.coverReplaceBackup;
    }
    detailsSession.coverReplaceIndex = null;
    detailsSession.coverReplaceBackup = null;
  } else {
    const cover = currentCover();
    if (!cover) return;
    detailsSession.removedCoverIndexes.push(cover.index);
  }
  refreshDetailsCover();
  updateDetailsDirtyState();
  notifyDetails('앨범 커버 삭제를 준비했습니다. 저장을 눌러 적용하세요.');
});
$('#details-cover-prev').addEventListener('click', () => {
  if (!detailsSession) return;
  const count = remainingCovers().length;
  if (count < 2) return;
  detailsSession.coverPos = (detailsSession.coverPos - 1 + count) % count;
  refreshDetailsCover();
});
$('#details-cover-next').addEventListener('click', () => {
  if (!detailsSession) return;
  const count = remainingCovers().length;
  if (count < 2) return;
  detailsSession.coverPos = (detailsSession.coverPos + 1) % count;
  refreshDetailsCover();
});
$('#details-extract-cover').addEventListener('click', extractAudioCover);
$('#details-save').addEventListener('click', saveAudioDetails);
$('#details-close').addEventListener('click', closeAudioDetails);
$('#details-close-x').addEventListener('click', closeAudioDetails);
$('#details-dialog').addEventListener('close', () => {
  document.body.classList.remove('details-open');
  document.documentElement.classList.remove('details-open');
  detailsSession = null;
  detailsCropping = false;
  $('#details-save').disabled = true;
  $('#details-save').textContent = translateText('저장');
  $('#details-remove-cover').disabled = true;
  $('#details-crop-cover').disabled = true;
});
$('#details-dialog').addEventListener('cancel', event => { if (detailsSaving) event.preventDefault(); });
$('#details-dialog').addEventListener('wheel', event => event.stopPropagation(), { capture: true, passive: true });
function fileGlyph(name) {
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  if (['png','jpg','jpeg','gif','webp','svg'].includes(ext)) return '▧';
  if (['pdf'].includes(ext)) return 'P';
  if (['txt','md','doc','docx','rtf'].includes(ext)) return '≡';
  if (['zip','gz','tar','7z'].includes(ext)) return '▤';
  return '·';
}
function extensionLabel(name) {
  if (!name.includes('.')) return '파일';
  const extension = name.split('.').pop().toUpperCase();
  return APP_LANGUAGE === 'en' ? `${extension} audio` : `${extension} 음원`;
}
function searchEntries() {
  state.searchToken++;
  state.selected = null;
  renderFilteredEntries();
  setOperationStatus('확인');
}

function setOperationStatus(message) {
  const status = $('#operation-status');
  status.textContent = translateText(message);
  status.classList.toggle('status-ready', message === '확인');
}
function setBusy(message) { setOperationStatus(message); }
function showLoading(title, message, step = '시작 중', percent = 0) {
  $('#loading-title').textContent = translateText(title);
  $('#loading-message').textContent = translateText(message);
  $('#loading-step').textContent = translateText(step);
  $('#loading-percent').textContent = `${percent}%`;
  $('#loading-progress-fill').style.width = `${percent}%`;
  $('.loading-progress').setAttribute('aria-valuenow', String(percent));
  $('#loading-overlay').classList.remove('hidden');
}
function updateLoading(message, step, percent) {
  $('#loading-message').textContent = translateText(message);
  $('#loading-step').textContent = translateText(step);
  $('#loading-percent').textContent = `${percent}%`;
  $('#loading-progress-fill').style.width = `${percent}%`;
  $('.loading-progress').setAttribute('aria-valuenow', String(percent));
}
function hideLoading() { $('#loading-overlay').classList.add('hidden'); }
function startInlineRename(entry) {
  state.selected = entry; state.editing = entry;
  renderFilteredEntries();
}
function cancelInlineRename() {
  state.editing = null; renderFilteredEntries();
}
function focusRenamedFile(name) {
  const entry = state.entries.find(item => normalizeUnicode(item.name) === normalizeUnicode(name));
  if (!entry) return;
  state.selected = entry;
  renderFilteredEntries();
  list.querySelector(`tr[data-file-name="${CSS.escape(entry.name)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
async function renameEntry(entry, enteredName) {
  const extension = audioExtension(entry.name);
  const enteredStem = normalizeUnicode(String(enteredName ?? '').trim());
  const nextStem = extension && enteredStem.toLowerCase().endsWith(extension.toLowerCase()) ? enteredStem.slice(0, -extension.length) : enteredStem;
  if (!nextStem) return;
  if (nextStem === '.' || nextStem === '..' || /[\\/]/.test(nextStem)) { notify('이름에 / 또는 \\를 넣을 수 없습니다.', true); return; }
  const fixedPrefix = fixedNumberPrefix(stripAudioExtension(entry.name));
  const nextName = `${fixedPrefix}${nextStem}${extension}`;
  if (/[<>:"|?*]/.test(nextName)) { notify('이름에 < > : " | ? * 문자는 쓸 수 없어요.', true); return; }
  const reservedStem = stripAudioExtension(nextName).split('.')[0].trim().toUpperCase();
  if (['CON', 'PRN', 'AUX', 'NUL'].includes(reservedStem) || /^(COM|LPT)[1-9]$/.test(reservedStem)) {
    notify(`'${reservedStem}'은(는) 윈도우에서 예약된 이름이라 쓸 수 없어요.`, true); return;
  }
  if (nextName.startsWith('.')) { notify('마침표로 시작하는 이름은 숨김 파일이 되어 목록에서 사라져요.', true); return; }
  if (new TextEncoder().encode(nextName).length > 255) { notify('파일명이 너무 길어요. 줄여서 입력해 주세요.', true); return; }
  if (nextName === entry.name) { cancelInlineRename(); return; }
  if (entry._renaming) return;
  entry._renaming = true;
  try {
    stopPlayback();
    setBusy('이름 변경 중…');
    const entries = await invoke('rename_batch', { path: state.current, mapping: [{ from: entry.originalName ?? entry.name, to: normalizeUnicode(nextName) }] });
    state.selected = null; state.editing = null;
    await renderDirectory(normalizeEntries(entries));
    focusRenamedFile(nextName);
    notify('이름을 변경했습니다.');
  } catch (error) { setBusy('작업 실패'); notify(`이름을 변경하지 못했습니다: ${errorText(error)}`, true); }
  finally { entry._renaming = false; }
}
function randomIndex(max) {
  const range = 0x100000000;
  const limit = Math.floor(range / max) * max;
  const sample = new Uint32Array(1);
  do { crypto.getRandomValues(sample); } while (sample[0] >= limit);
  return sample[0] % max;
}
function artistForFile(originalName, uniqueId) {
  const stem = stripAudioExtension(originalName);
  const parts = stem.split(/\s+-\s+|\s+[–—]\s+/, 2);
  return parts.length > 1 && parts[0].trim() ? parts[0].trim().toLocaleLowerCase(APP_LOCALE) : `__single_${uniqueId}`;
}
function pickWeightedGroup(groups) {
  const weightTotal = groups.reduce((total, group) => total + group.files.length, 0);
  let target = randomIndex(weightTotal);
  for (const group of groups) {
    target -= group.files.length;
    if (target < 0) return group;
  }
  return groups.at(-1);
}
function canFollowArtistChoice(counts, previousArtist, remainingCount) {
  if (!remainingCount) return true;
  let maxOther = 0;
  for (const [artist, count] of counts) {
    if (artist === previousArtist) {
      if (count > Math.floor(remainingCount / 2)) return false;
    } else {
      maxOther = Math.max(maxOther, count);
    }
  }
  return maxOther <= Math.ceil(remainingCount / 2);
}
function makeNumberingPlan(entries) {
  const digits = numberDigitsForCount(entries.length);
  const maxNumber = 10 ** digits - 1;
  if (entries.length > maxNumber) throw new Error('파일 수에 맞는 번호 자릿수를 정할 수 없습니다.');
  const groupsByArtist = new Map();
  entries.forEach((entry, index) => {
    const stripped = entry.name.slice(fixedNumberPrefix(entry.name).length);
    const originalName = isAudioName(stripped) ? stripped : entry.name;
    const artist = artistForFile(originalName, index);
    if (!groupsByArtist.has(artist)) groupsByArtist.set(artist, { artist, files: [] });
    groupsByArtist.get(artist).files.push({ entry, originalName });
  });
  const groups = [...groupsByArtist.values()];
  for (const group of groups) {
    for (let i = group.files.length - 1; i > 0; i--) {
      const j = randomIndex(i + 1);
      [group.files[i], group.files[j]] = [group.files[j], group.files[i]];
    }
  }
  const counts = new Map(groups.map(group => [group.artist, group.files.length]));
  const order = [];
  let previousArtist = null;
  while (order.length < entries.length) {
    const available = groups.filter(group => counts.get(group.artist) > 0);
    const candidates = available.filter(group => group.artist !== previousArtist);
    let feasible = candidates.filter(candidate => {
      counts.set(candidate.artist, counts.get(candidate.artist) - 1);
      const valid = canFollowArtistChoice(counts, candidate.artist, entries.length - order.length - 1);
      counts.set(candidate.artist, counts.get(candidate.artist) + 1);
      return valid;
    });
    if (!feasible.length) feasible = candidates.length ? candidates : available;
    const chosen = pickWeightedGroup(feasible);
    const file = chosen.files.pop();
    counts.set(chosen.artist, counts.get(chosen.artist) - 1);
    order.push({ ...file, artist: chosen.artist });
    previousArtist = chosen.artist;
  }
  const plan = order.map(({ entry, originalName }, index) => {
    const number = String(index + 1).padStart(digits, '0');
    return { entry, originalName, number, newName: number + '.' + originalName };
  });
  const encoder = new TextEncoder();
  const tooLong = plan.filter(item => encoder.encode(item.newName).length > 255);
  if (tooLong.length) {
    const names = tooLong.slice(0, 5).map(item => item.entry.name).join(', ');
    throw new Error(`파일명이 너무 긴 파일이 ${tooLong.length}개 있습니다. 먼저 파일명을 줄여주세요: ${names}${tooLong.length > 5 ? ' 외' : ''}`);
  }
  return plan;
}

function makeRemovalPlan(entries) {
  const numbered = entries.flatMap(entry => {
    const prefix = fixedNumberPrefix(entry.name);
    if (!prefix || prefix.length >= entry.name.length) return [];
    const originalName = entry.name.slice(prefix.length);
    if (!isAudioName(originalName) || originalName.startsWith('.')) return [];
    return [{ entry, originalName, newName: originalName }];
  });
  const sourceNames = new Set(numbered.map(item => item.entry.name));
  const targets = new Set();
  for (const item of numbered) {
    const targetKey = item.newName.toLowerCase();
    if (targets.has(targetKey)) throw new Error('번호를 제거하면 “' + item.newName + '” 이름이 중복됩니다. 충돌을 먼저 정리하세요.');
    if (entries.some(entry => entry.name.toLowerCase() === targetKey) && !sourceNames.has(item.newName)
        && !numbered.some(other => other.entry.name.toLowerCase() === targetKey)) {
      throw new Error('번호를 제거할 이름 “' + item.newName + '”이 이미 있습니다. 충돌을 먼저 정리하세요.');
    }
    targets.add(targetKey);
  }
  return numbered;
}

function validatePlanNames(plan) {
  const bad = plan.filter(item => {
    const name = item.newName;
    const stem = stripAudioExtension(name);
    const reserved = stem.split('.')[0].trim().toUpperCase();
    return name.startsWith('.') || /[<>:"|?*]/.test(name) || /[\u0000-\u001f]/.test(name)
      || stem.endsWith('.') || stem.endsWith(' ')
      || ['CON', 'PRN', 'AUX', 'NUL'].includes(reserved) || /^(COM|LPT)[1-9]$/.test(reserved);
  });
  if (bad.length) {
    const names = bad.slice(0, 5).map(item => item.entry.name).join(', ');
    throw new Error(`윈도우에서 쓸 수 없는 이름이 ${bad.length}개 있어요. 먼저 파일명을 고쳐주세요: ${names}${bad.length > 5 ? ' 외' : ''}`);
  }
}
async function openRenameConfirmation({ title, summary, actionLabel, onConfirm }) {
  $('#number-dialog-title').textContent = translateText(title);
  $('#number-summary').textContent = translateText(summary);
  $('#confirm-numbering').textContent = translateText(actionLabel);
  $('#number-dialog').showModal();
  $('#confirm-numbering').onclick = async () => {
    $('#number-dialog').close();
    await onConfirm();
  };
}
async function prepareNumbering() {
  if (!state.root) { notify('먼저 음원이 있는 폴더를 선택하세요.', true); return; }
  if ($('#number-dialog').open || $('#number-files').disabled) return;
  const folderAtStart = state.current;
  $('#number-files').disabled = true; $('#remove-numbering').disabled = true;
  try {
    setBusy('음원 목록 확인 중…');
    const allEntries = await getFolderAndAudioEntries();
    if (state.current !== folderAtStart) return;
    const entries = filterBySelectedExtension(allEntries);
    const extension = $('#extension-filter').value || 'all';
  const scope = extension === 'all' ? (APP_LANGUAGE === 'en' ? 'all audio files' : '전체 음원') : (APP_LANGUAGE === 'en' ? `${extension.toUpperCase()} audio files` : extension.toUpperCase() + ' 음원');
    const digits = numberDigitsForCount(entries.length);
    const plan = makeNumberingPlan(entries);
    validatePlanNames(plan);
    if (!plan.length) { setBusy('확인'); notify('선택 범위에 번호를 붙일 음원이 없습니다.'); return; }
    const alreadyNumbered = entries.filter(entry => fixedNumberPrefix(entry.name)).length;
    const firstNumber = String(1).padStart(digits, '0');
    const lastNumber = String(plan.length).padStart(digits, '0');
    const searching = $('#search').value.trim();
    await openRenameConfirmation({
      title: '파일명 앞에 번호를 붙일까요?',
      summary: (APP_LANGUAGE === 'en'
        ? `Shuffle ${plan.length} ${scope} into a randomized artist-aware order, avoiding consecutive tracks by the same artist when possible. Assign ${digits}-digit numbers from ${firstNumber} to ${lastNumber}. Renumber ${alreadyNumbered} files that are already numbered.`
        : scope + ' ' + plan.length + '개를 가수별 무작위 순서로 섞고 같은 가수 곡이 이어지지 않도록 가능한 순서를 만듭니다. ' + firstNumber + '부터 ' + lastNumber + '까지 자동으로 ' + digits + '자리 번호를 붙입니다. 기존 번호가 있는 ' + alreadyNumbered + '개 파일도 다시 배정합니다.')
        + (searching ? (APP_LANGUAGE === 'en' ? ' Note: a search is active, but numbering applies to all files in the scope above, not only the search results.' : ' 지금 검색 중이지만, 번호는 검색 결과가 아니라 위 범위의 전체 파일에 붙습니다.') : ''),
      actionLabel: '번호 부여',
      onConfirm: () => applyRenamePlan(plan, {
        buttonId: '#number-files',
        loadingTitle: '번호를 변경하고 있어요',
        successMessage: plan.length + '개 음원에 가수별 무작위 순서로 번호를 붙였습니다. 목록은 번호 오름차순입니다.',
      }),
    });
    setBusy('확인');
  } catch (error) { setBusy('작업 실패'); notify('번호를 준비하지 못했습니다: ' + errorText(error), true); }
  finally { $('#number-files').disabled = false; $('#remove-numbering').disabled = false; }
}

async function prepareRemoval() {
  if (!state.root) { notify('먼저 음원이 있는 폴더를 선택하세요.', true); return; }
  if ($('#number-dialog').open || $('#remove-numbering').disabled) return;
  const folderAtStart = state.current;
  $('#number-files').disabled = true; $('#remove-numbering').disabled = true;
  try {
    setBusy('번호가 있는 음원 확인 중…');
    const allEntries = await getFolderAndAudioEntries();
    if (state.current !== folderAtStart) return;
    const entries = filterBySelectedExtension(allEntries);
    const extension = $('#extension-filter').value || 'all';
  const scope = extension === 'all' ? (APP_LANGUAGE === 'en' ? 'audio files in the selected folder' : '선택한 폴더의 음원') : (APP_LANGUAGE === 'en' ? `${extension.toUpperCase()} audio files` : extension.toUpperCase() + ' 음원');
    const plan = makeRemovalPlan(entries);
    validatePlanNames(plan);
    if (!plan.length) {
      setBusy('확인');
      notify(APP_LANGUAGE === 'en' ? `No numbered audio files to remove from ${scope}.` : scope + ' 중 제거할 번호가 붙은 파일이 없습니다.');
      return;
    }
    const searching = $('#search').value.trim();
    await openRenameConfirmation({
      title: '파일명 앞의 번호를 제거할까요?',
      summary: (APP_LANGUAGE === 'en'
        ? `Remove the leading number and period from ${plan.length} ${scope}. Files without numbers will remain unchanged.`
        : scope + ' ' + plan.length + '개 파일명 맨 앞의 번호와 마침표를 제거합니다. 번호가 없는 파일은 그대로 둡니다.')
        + (searching ? (APP_LANGUAGE === 'en' ? ' Note: a search is active, but removal applies to all files in the scope above, not only the search results.' : ' 지금 검색 중이지만, 번호 제거는 검색 결과가 아니라 위 범위의 전체 파일에 적용됩니다.') : ''),
      actionLabel: '번호 제거',
      onConfirm: () => applyRenamePlan(plan, {
        buttonId: '#remove-numbering',
        loadingTitle: '번호를 제거하고 있어요',
        successMessage: plan.length + '개 음원에서 앞의 번호를 제거했습니다.',
      }),
    });
    setBusy('확인');
  } catch (error) { setBusy('작업 실패'); notify('번호를 제거할 수 없습니다: ' + errorText(error), true); }
  finally { $('#number-files').disabled = false; $('#remove-numbering').disabled = false; }
}

async function applyRenamePlan(plan, options) {
  stopPlayback();
  const button = $(options.buttonId);
  button.disabled = true;
  const cancelButton = $('#loading-cancel');
  cancelButton.classList.remove('hidden');
  cancelButton.disabled = false; cancelButton.textContent = translateText('취소');
  const onCancel = async () => { cancelButton.disabled = true; cancelButton.textContent = translateText('취소 중…'); await invoke('cancel_rename').catch(() => {}); };
  cancelButton.addEventListener('click', onCancel);
  showLoading(options.loadingTitle, '파일 이름을 순차적으로 바꾸고 있습니다.', '이름 변경', 50);
  try {
    const entries = await invoke('rename_batch', { path: state.current, mapping: plan.map(item => ({ from: item.entry.originalName ?? item.entry.name, to: normalizeUnicode(item.newName) })) });
    updateLoading('파일 목록을 새 이름으로 갱신하고 있습니다.', '목록 갱신', 100);
    state.selected = null; $('#search').value = '';
    await renderDirectory(normalizeEntries(entries));
    notify(options.successMessage);
  } catch (error) {
    setBusy('작업 실패'); notify(`파일명을 변경하지 못했습니다: ${errorText(error)}`, true);
  } finally {
    cancelButton.removeEventListener('click', onCancel);
    hideLoading(); button.disabled = false; setBusy('확인');
  }
}
$('.brand').addEventListener('click', event => {
  event.preventDefault();
  stopPlayback();
  state.root = null;
  state.current = null;
  state.entries = [];
  state.selected = null;
  state.searchToken++;
  $('#search').value = '';
  $('#extension-filter').value = 'all';
  list.replaceChildren();
  $('#item-count').textContent = APP_LANGUAGE === 'en' ? 'Total 0 tracks' : '총 0곡';
  setOperationStatus('확인');
  workspace.classList.add('hidden');
  welcome.classList.remove('hidden');
});
$('#play-bar-stop').addEventListener('click', stopPlayback);
$('#play-bar-seek').addEventListener('input', (event) => {
  if (player && Number.isFinite(player.duration) && player.duration > 0) {
    player.currentTime = Number(event.target.value) / 1000 * player.duration;
    updatePlayProgress();
  }
});
$('#play-bar-volume').value = playVolume;
$('#play-bar-volume').addEventListener('input', (event) => {
  playVolume = Number(event.target.value);
  localStorage.setItem('play-volume', String(playVolume));
  if (player) player.volume = playVolume / 100;
});
$('#choose-folder').addEventListener('click', chooseFolder);
$('#choose-folder-empty').addEventListener('click', chooseFolder);
$('#number-files').addEventListener('click', prepareNumbering);
$('#remove-numbering').addEventListener('click', prepareRemoval);
$('#extension-filter').addEventListener('change', () => { state.selected = null; renderFilteredEntries(); setBusy('확인'); });
$('#search').addEventListener('input', (event) => searchEntries(event.target.value));
window.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); $('#search').focus(); }
  if (event.key === 'Escape' && document.activeElement === $('#search')) { $('#search').value = ''; searchEntries(''); }
  if (!player || event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    const duration = Number.isFinite(player.duration) ? player.duration : Infinity;
    player.currentTime = Math.min(duration, Math.max(0, player.currentTime + (event.key === 'ArrowRight' ? 10 : -10)));
    updatePlayProgress();
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault();
    playVolume = Math.min(100, Math.max(0, playVolume + (event.key === 'ArrowUp' ? 5 : -5)));
    $('#play-bar-volume').value = playVolume;
    localStorage.setItem('play-volume', String(playVolume));
    player.volume = playVolume / 100;
  }
});
