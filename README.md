# MypaD

Windows용 마크다운 뷰어 · 에디터입니다.  
네이비 상단 바와 선택 가능한 용지 색상(화이트 · 옐로우 · 스카이 블루 · 민트 · 웜 크림 · 나이트 슬레이트), 다중 탭 및 최대 4분할 화면을 중심으로 구성했습니다.

<p align="center">
  <img src="docs/screenshots/hero-split.png" alt="MypaD 나란히 보기 화면 (옐로우 용지)" width="960" />
</p>

## 주요 기능

- **보기 · 편집 모드**: `[원문 / 나란히 / 뷰어]` × `[읽기 / 편집]` 조합을 지원합니다.
  - 원문은 CodeMirror 6, 뷰어 편집은 Milkdown WYSIWYG(블록 단위 원문 보존 병합)로 동작합니다.
  - 나란히 보기(편집 모드)에서는 왼쪽 원문과 오른쪽 뷰어 양쪽에서 모두 수정할 수 있으며, `Ctrl+\`로 좌우 배치를 바꿀 수 있습니다.
- **용지 색상**: 6종 프리셋(다크 모드 `나이트 슬레이트` 포함)과 직접 색상 선택을 전체 기본 또는 탭별로 개별 적용할 수 있습니다.
- **다중 탭 & 화면 분할**: 탭 드래그로 1~4분할 생성 및 분할 간 이동, 분할 화면별 닫기(`×`), 폴더 탐색 사이드바(고정 · 플로팅 · 숨김 · 새로고침), 최근 파일, 세션 복원, 외부 파일 변경 감지를 지원합니다.
- **마크다운 · 읽기 옵션**:
  - 괄호·한글 인접 시 `**` 노출을 방지하는 강조 보정 (`**단어(설명)**은`)
  - 엔터 1번으로 줄바꿈 토글 (하단 상태바 · 설정)
  - 긴 코드 블록 자동 줄바꿈 (기본 켜짐, 설정에서 가로 스크롤로 전환 가능)
  - 콜아웃(`> [!TIP]` 등), GFM 표·체크리스트, KaTeX 수식, Mermaid 다이어그램, highlight.js 코드 강조, 상대경로 및 클립보드 이미지 붙여넣기(`assets/` 저장)
- **편집 보조 & 탐색**: 편집 서식 툴바, 8×8 표 삽입 및 표 편집 모달, 한글 전각 폭 표 정렬(`Tab`/`Enter`), Excel/HTML 표 붙여넣기, 슬래시 명령(`/`), 문법 가이드(`F1`), 도킹/플로팅 목차(TOC), 문서 내 찾기(`Ctrl+F`), 커맨드 팔레트(`Ctrl+Shift+P`), 집중 모드(`F11`), WebView2 네이티브 PDF 저장(흰색 종이 / 현재 용지색 유지).

<p align="center">
  <img src="docs/screenshots/split-paper-themes.png" alt="MypaD 좌우 2분할 및 탭별 용지 색상(스카이 블루 / 나이트 슬레이트)" width="960" />
</p>

## 주요 단축키

| 단축키 | 기능 |
| --- | --- |
| `Ctrl+N` / `Ctrl+O` / `Ctrl+Shift+O` | 새 파일 / 파일 열기 / 폴더 열기 |
| `Ctrl+Shift+E` | 폴더 탐색기 표시 전환 (고정 · 플로팅 · 숨김) |
| `Ctrl+S` / `Ctrl+Shift+S` | 저장 / 다른 이름으로 저장 |
| `Ctrl+P` | PDF로 저장 |
| `Ctrl+/` · `Ctrl+Shift+/` | 원문 ⇄ 뷰어 · 나란히 보기 |
| `Ctrl+E` | 읽기 ⇄ 편집 모드 전환 |
| `Ctrl+\` · `F6` | 원문·뷰어 좌우 전환 · 분할 영역 이동 |
| `Ctrl+Tab` · `Ctrl+1~9` · `Ctrl+W` | 탭 순환 · n번째 탭 · 탭 닫기 |
| `Ctrl+F` · `Ctrl+Shift+P` | 문서 내 찾기 · 커맨드 팔레트 |
| `F1` · `F11` · `Ctrl+휠` / `Ctrl+0` | 문법 가이드 · 집중 모드 · 글자 크기 조절 |

## 실행 파일 및 빌드

- **실행 파일**: [Releases](https://github.com/oodrem/MypaD/releases)에 빌드된 Windows용 설치 파일(`setup.exe`)과 단독 실행 파일(`MypaD.exe`)을 올려두었습니다.
  - `MypaD.exe`와 같은 폴더에 `MypaDData` 폴더를 두면 포터블 모드로 동작합니다.
  - 코드 서명이 없어 최초 실행 시 Windows SmartScreen 경고가 뜰 수 있으며, `추가 정보 → 실행`으로 실행할 수 있습니다.
- **소스에서 빌드** (Node.js 20+, Rust, Windows MSVC Build Tools 필요):

```bash
npm install
npm run check          # Svelte + TypeScript 타입 검사
npm test               # 단위 테스트 (Vitest)
npm run tauri dev      # 개발 모드 실행
npm run tauri build    # Windows 실행파일 및 NSIS 설치파일 빌드
```
