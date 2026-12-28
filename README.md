# LaTeX Toolkit 문서

플러그인의 문서와 참고 자료를 모은 브랜치입니다. 플러그인 코드는 `main` 브랜치에 있습니다.

| 파일 | 내용 | 볼 때 |
|---|---|---|
| [features.md](features.md) | 작동 설명. 무엇을 누르면 무엇이 나오는지, 설정, `snippets.js`와 `snippets.css`의 구성 | 쓰는 법을 찾을 때 |
| [editing-rules.md](editing-rules.md) | 편집 규칙. 수식을 어떤 모양으로 적는지와 그 이유 | 새 snippet이나 기능을 정할 때 |
| [plugin-design.md](plugin-design.md) | 구현 설명. 코드의 구조와 원리, Obsidian에 기대는 곳 | 코드를 고칠 때 |
| [custom/latex-suite/](custom/latex-suite) | 직접 고쳐 쓰던 Latex Suite와 예전 snippet | 예전 동작과 비교할 때 |

## 진행 상황

| 부분 | 상태 |
|---|---|
| Latex Suite에서 가져오는 기능 | 끝났습니다. 세 문서가 지금의 코드를 설명합니다. |
| Equation Citator에서 가져오는 기능 | 수식 자동 번호(PR 29, 30)는 Obsidian에서 확인했습니다. 인용 표시(PR 31)는 Obsidian에서 확인했습니다. 번호 자동 완성(PR 32, 33, 34)은 Obsidian에서 확인했습니다. 별행 수식의 크기, 스크롤 설정(PR 35)은 Obsidian에서 확인했습니다. 커서가 닿은 인라인 수식을 그리는 기능은 PR 35에 넣었다가 PR 36에서 뺐습니다. 미리보기, 이동, 돌아가기 버튼(PR 40)은 Obsidian에서 확인했습니다. 이동한 수식을 가운데에 두고 잠깐 강조하는 것(PR 41)은 Obsidian에서의 확인을 기다립니다. 설정 화면의 간격과 Color Palette의 흐린 기본 색(PR 39)은 Obsidian에서 확인했습니다. 다른 노트의 수식 인용(화면 표시, 번호 자동 완성, 미리보기와 이동; PR 44)은 Obsidian에서의 확인을 기다립니다. |
| Excalidraw 지원 | 이후에 구현합니다. |

## 남은 일

이후 할 것:

- Excalidraw 지원. Excalidraw의 수식 입력 창에서도 snippet과 키가 동작하게 합니다. Excalidraw가 다른 플러그인의 편집기 기능을 그 창에 연결하는 방식부터 확인해야 합니다.

Obsidian에서 아직 확인하지 않은 것:

- 표시 기능이 PDF export에도 적용되는지. Live Preview와 읽기 모드에서는 확인했습니다.
- 설정을 바꾸면 읽기 모드로 열려 있는 노트도 다시 그려지는지. Live Preview에서는 확인했습니다.
- 플러그인을 끄면 원래 렌더링으로 돌아가는지.
- 표시 기능이 Equation Citator에서 가져올 수식 미리보기에도 적용되는지.

## 브랜치 관리

| 브랜치 | 담는 것 | 바꾸는 방법 |
|---|---|---|
| `main` | 플러그인을 만들고 쓰는 데 필요한 것 (코드, `snippets.js`, `snippets.css`, license, README) | PR |
| `docs` | 작업할 때만 보는 것 (이 브랜치) | PR 없이 바로 push |
| 작업 브랜치 | PR 하나에 들어갈 변경 | `main`에서 만들고, PR로 `main`에 합칩니다. |

- `docs`와 `main`은 이력이 이어져 있지 않습니다. 서로 merge하지 않습니다.
- `main`에는 `docs/` 폴더를 올리지 않습니다. `main`의 `.gitignore`에 들어 있습니다.
- 기능을 하나 구현해 직접 쳐 본 다음, 해당하는 문서를 고칩니다. 코드와 문서가 어긋난 채로 다음 기능으로 넘어가지 않습니다.
- 동작을 바꾸면 [features.md](features.md)의 표를 실제 결과로 다시 채웁니다([plugin-design.md](plugin-design.md) 9장).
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
