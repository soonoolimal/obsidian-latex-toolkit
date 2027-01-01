# LaTeX Toolkit 문서

플러그인의 문서와 참고 자료를 모은 브랜치입니다. 플러그인 코드는 `main` 브랜치에 있습니다.

| 파일 | 내용 | 볼 때 |
|---|---|---|
| [features.md](features.md) | 작동 설명. 무엇을 누르면 무엇이 나오는지, 설정, `snippets.js`와 `custom.css`의 구성 | 쓰는 법을 찾을 때 |
| [editing-rules.md](editing-rules.md) | 편집 규칙. 수식을 어떤 모양으로 적는지와 그 이유 | 새 snippet이나 기능을 정할 때 |
| [plugin-design.md](plugin-design.md) | 구현 설명. 코드의 구조와 원리, Obsidian에 기대는 곳 | 코드를 고칠 때 |
| [handover-guide.md](handover-guide.md) | 인수인계 지침서. Agent가 먼저 읽을 것과 사용자에게 요청할 자료 | coding agent와 함께 고치기 시작할 때 |
| [custom/latex-suite/](custom/latex-suite) | 직접 고쳐 쓰던 Latex Suite와 예전 snippet | 예전 동작과 비교할 때 |

## 진행 상황

구현은 끝났습니다. 세 문서가 지금의 코드를 설명합니다.

| 부분 | 상태 |
|---|---|
| Latex Suite에서 가져오는 기능 | 끝났습니다. |
| Equation Citator에서 가져오는 기능 | 끝났습니다. 수식 자동 번호, 인용 표시, 번호 자동 완성, 미리보기와 이동, 다른 노트의 수식 인용을 구현했습니다. 번호 이름 바꾸기, 그림과 표의 인용, 수식 목록 패널은 가져오지 않았습니다. |
| caption | 끝났습니다. caption 안의 Enter와 `Format captions in current file`입니다. 두 플러그인에 없던 기능입니다. |
| Excalidraw 지원 | 나중에 추가할 기능으로 남겨 둡니다. |
| PDF export | 이 플러그인에서 다루지 않습니다. 테마를 다루는 별도의 플러그인에서 작업합니다. |

## 남은 일

나중에 추가할 것:

- Excalidraw 지원. Excalidraw의 수식 입력 창에서도 snippet과 키가 동작하게 합니다. Excalidraw가 다른 플러그인의 편집기 기능을 그 창에 연결하는 방식부터 확인해야 합니다.

Obsidian에서 아직 확인하지 않은 것. 시험 도구([plugin-design.md](plugin-design.md) 15장)로만 확인했습니다.

- 설정을 바꾸면 읽기 모드로 열려 있는 노트도 다시 그려지는지. Live Preview에서는 확인했습니다.
- 플러그인을 끄면 원래 렌더링으로 돌아가는지.
- 표시 기능이 인용 미리보기와 번호 자동 완성 목록의 수식에도 적용되는지.
- 화면보다 높은 수식으로 이동할 때 수식의 2/3 지점이 화면 가운데에 오는지.
- 한글을 조합하는 중에 누르는 키: caption 안의 Enter, 인용 안의 쉼표와 Space.
- caption 안에서 `[[`의 목록이 열려 있을 때의 Enter.
- `Format captions in current file`이 실제 노트의 caption을 고친 결과.
- Number by Headings의 단계와 Start From the First Heading's Number에 따른 번호.
- Reset to Defaults가 펼친 목록을 접고 View Snippets를 끄는지.
- 설정 화면에서 접은 묶음이 제목만 남는지, Obsidian을 다시 열어도 접혀 있는지, 두 되돌리기가 접은 묶음을 그대로 두는지, 펼친 묶음의 설정이 Obsidian 설정 창의 검색에 다시 나오는지.
- 환경 안에서 커서가 기호와 그 인자나 첨자 사이에 있을 때의 Tab과 Shift+Enter([features.md](features.md) 4.3, 4.4).

## 브랜치 관리

| 브랜치 | 담는 것 | 바꾸는 방법 |
|---|---|---|
| `main` | 플러그인을 만들고 쓰는 데 필요한 것 (코드, `snippets.js`, `custom.css`, license, README) | PR |
| `docs` | 작업할 때만 보는 것 (이 브랜치) | PR 없이 바로 push |
| 작업 브랜치 | PR 하나에 들어갈 변경 | `main`에서 만들고, PR로 `main`에 합칩니다. |

- `docs`와 `main`은 이력이 이어져 있지 않습니다. 서로 merge하지 않습니다.
- `main`에는 `docs/` 폴더를 올리지 않습니다. `main`의 `.gitignore`에 들어 있습니다.
- 기능을 하나 구현해 직접 쳐 본 다음, 해당하는 문서를 고칩니다. 코드와 문서가 어긋난 채로 다음 기능으로 넘어가지 않습니다.
- 동작을 바꾸면 [features.md](features.md)의 표를 실제 결과로 다시 채웁니다([plugin-design.md](plugin-design.md) 15장).
- repo가 public이므로 두 브랜치 모두 공개됩니다. 개인 노트나 연구 내용은 올리지 않습니다.

## PC에서 쓰는 방법

`main`을 받은 폴더 안의 `docs/`에 이 브랜치를 함께 펼쳐 놓고 씁니다(git worktree). 처음 한 번만 만듭니다.

```bat
git fetch origin
git worktree add docs docs
```

그 뒤로 `docs/` 안에서 실행한 git 명령은 `docs` 브랜치에, 바깥에서 실행한 명령은 `main`에 적용됩니다.

```bat
cd docs
git pull
git add -A
git commit -m "..."
git push
```

## custom/latex-suite

[Latex Suite](https://github.com/artisticat1/obsidian-latex-suite)(MIT, Copyright (c) 2022 artisticat1)를 고친 것입니다. license 원문은 [LICENSE](custom/latex-suite/LICENSE)에 있습니다.

| 파일 | 내용 |
|---|---|
| `main_custom.js` | 고친 bundle. 1.14.6을 바탕으로 했습니다. |
| `main_original.js` | 비교용 원본. 1.14.7입니다. |
| `LaTex Suite Snippets.js`, `LaTex Suite Snippet Variables.txt` | 새 `snippets.js` 전에 쓰던 snippet |
| `data.json`, `manifest.json`, `styles.css` | 설정과 부속 파일 |

고친 곳은 두 군데(칸의 끝에서 한 번 멈추기, 괄호 자동 확대)이고, 새 플러그인에서의 동작은 [features.md](features.md) 2.5와 3.2에 있습니다. 참고용이므로 고치지 않습니다.
