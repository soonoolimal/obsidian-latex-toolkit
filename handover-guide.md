# 인수인계 지침서

coding agent와 함께 이 플러그인을 이어서 고칠 때 Agent가 가장 먼저 읽는 문서다. 공개된 자료로 알 수 있는 것과, 공개되지 않아 사용자에게 요청해야 하는 것을 나누어 적는다.

## 1. 먼저 읽을 것

모두 이 repo에 있다. 위에서부터 읽는다.

| 순서 | 문서 | 알게 되는 것 |
|---|---|---|
| 1 | `main` 브랜치의 [README](https://github.com/soonoolimal/obsidian-latex-toolkit/blob/main/README.md) | repo의 구성, build, 설치 |
| 2 | [README.md](README.md) | 문서의 역할, 진행 상황과 남은 일, 브랜치를 다루는 규칙 |
| 3 | [features.md](features.md) 1장 | 기능의 목록. 고칠 기능의 장은 그때 읽는다. |
| 4 | [plugin-design.md](plugin-design.md) 1장, 15장 | 코드의 구조와 확인하는 방법. 고칠 기능의 장은 그때 읽는다. |
| 5 | [editing-rules.md](editing-rules.md) 1장 | 수식을 적는 규칙의 대원칙. 새 snippet이나 규칙을 정할 때는 전체를 읽는다. |

## 2. 사용자에게 요청할 것

다음 자료는 GitHub에 없다. 사용자가 zip 파일 하나로 가지고 있다. Agent는 작업을 시작하기 전에 이 zip을 올려 달라고 사용자에게 요청한다. 작업하는 곳에 `handover/handover.md`가 이미 있으면 요청하지 않는다.

| 자료 | zip 안의 자리 | 없으면 |
|---|---|---|
| 인수인계 문서. 사용자와 일하는 방식, 결정의 배경, 해 보고 되돌린 것, 실제 vault에 설치할 때 할 일 | `handover/handover.md` | 이미 정한 것을 다시 묻거나, 되돌린 것을 다시 제안하게 된다. |
| 시험 도구 | `latex-suite/test-tools/` | [features.md](features.md)의 표를 실제 결과로 다시 채울 수 없다([plugin-design.md](plugin-design.md) 15장). |
| 작업 기록과 그때의 자료 | `handover/memory/`와 그 밖의 폴더 | 어떤 결정이 왜 그렇게 되었는지 확인할 수 없다. |

zip을 받으면 다음 순서로 한다.

1. repo 밖의 폴더 하나에 그대로 푼다. Claude의 프로젝트에서는 프로젝트 파일 폴더(`/mnt/project-files/`)가 그 자리다. 기록과 도구에 적힌 경로가 이 폴더를 기준으로 한다.
2. `handover/handover.md`를 끝까지 읽고, 그 문서의 "처음 할 일"을 따른다.
3. zip의 내용은 repo, 문서, PR에 옮겨 적지 않는다. repo가 public이다.

zip이 없는 경우, 예를 들어 이 repo를 fork해 자기 용도로 고치는 경우에는 이 지침서 1장의 문서만으로 작업한다. [features.md](features.md)의 표는 도구로 채운 것이므로, 동작을 바꾸면 직접 쳐 본 결과로 해당 행을 고친다.

작업하는 동안에는 다음도 사용자에게 요청한다.

- Obsidian에서의 확인. 설정 화면은 Agent가 시험 도구로 Obsidian을 띄워 직접 확인한다([plugin-design.md](plugin-design.md) 15장). 사용자의 vault와 테마에서만 보이는 것은 어느 모드에서 무엇을 누르고 무엇이 보여야 하는지를 적어 요청한다.
- 실제 노트에서 나온 예. 필요할 때만 요청하고, repo와 문서에는 넣지 않는다.
- PR의 merge. `main`은 사용자가 merge한다.

## 3. zip을 다시 만들 때

인수인계 문서, 시험 도구, 작업 기록 가운데 하나라도 바뀌었으면 계정을 옮기기 전에 zip을 다시 만든다. 자료가 있는 프로젝트에서만 만들 수 있다.

1. Agent의 프로젝트 메모리를 `handover/memory/`에 다시 내보낸다. 메모리는 파일이 아니므로, 문서를 하나씩 읽어 같은 이름의 파일로 저장하고 크기를 메모리 목록의 크기와 비교한다.
2. 담을 경로는 `handover/package-list.txt`에 한 줄에 하나씩 적혀 있다. 새 자료가 생겼으면 더한다. 사용자의 노트는 담지 않는다. 대화에 올린 파일이 그대로 쌓이는 폴더(`uploads/`)도 담지 않는다.
3. 자료가 있는 폴더에서 zip을 만들고, 들어간 파일의 수를 확인한다.

```sh
cd /mnt/project-files
zip -r -FS handover/latex-toolkit-handover.zip -@ < handover/package-list.txt
unzip -l handover/latex-toolkit-handover.zip | tail -1
```

`-FS`는 이미 있는 zip을 지금의 파일에 맞춘다. 새 파일은 더하고, 없어진 파일은 zip에서 뺀다.
