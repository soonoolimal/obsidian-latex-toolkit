# LaTeX Toolkit 작업 자료

플러그인을 만들 때 보는 문서와 참고 자료를 모은 브랜치입니다. 플러그인 코드는 `main` 브랜치에 있습니다.

| 파일 | 내용 |
|---|---|
| [editing-rules.md](editing-rules.md) | 무엇을 치면 무엇이 되는지, 수식을 어떤 모양으로 적는지 |
| [features.md](features.md) | 기능과 설정, `snippets.js`의 구성 |
| [plugin-design.md](plugin-design.md) | 명세를 코드로 옮기는 방법과 순서 |
| [custom/latex-suite/](custom/latex-suite) | 직접 고쳐 쓰던 Latex Suite와 예전 snippet |

## 브랜치 관리

| 브랜치 | 담는 것 | 바꾸는 방법 |
|---|---|---|
| `main` | 플러그인을 만들고 쓰는 데 필요한 것 (코드, `snippets.js`, license, README) | PR |
| `docs` | 작업할 때만 보는 것 (이 브랜치) | PR 없이 바로 push |
| 작업 브랜치 | PR 하나에 들어갈 변경 | `main`에서 만들고, PR로 `main`에 합칩니다. |

- `docs`와 `main`은 이력이 이어져 있지 않습니다. 서로 merge하지 않습니다.
- `main`에는 `docs/` 폴더를 올리지 않습니다. `main`의 `.gitignore`에 들어 있습니다.
- 기능을 하나 구현해 직접 쳐 본 다음, 해당하는 문서를 함께 보며 고칩니다. 코드와 문서가 어긋난 채로 다음 기능으로 넘어가지 않습니다.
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

고친 곳은 두 군데이고, 새 플러그인에서의 동작은 [features.md](features.md) 2.2와 3.1에 있습니다. 참고용이므로 고치지 않습니다.
