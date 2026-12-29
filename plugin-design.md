# 구현 설명

LaTeX Toolkit의 코드가 어떻게 짜여 있는지를 적은 문서입니다. 무엇을 하는지는 [features.md](features.md)에, 왜 그렇게 적는지는 [editing-rules.md](editing-rules.md)에 있습니다.

- 예에서 `‸`는 커서입니다.
- 코드를 고치면 이 문서에서 해당하는 곳도 함께 고칩니다.

## 1. 구조

코드는 세 층입니다. 아래 표에서 위에 있는 층은 아래에 있는 층을 모릅니다.

| 층 | 하는 일 | 기대는 것 | 확인하는 방법 |
|---|---|---|---|
| `core` | 이름 끊기, 결과 만들기, 공백 판단, 수식 문자열 읽기, 표시용 변환, 설정 검사, 수식 번호 | 없음. 문자열을 받아 문자열을 냅니다. | 자동 시험 |
| `editor` | 키 입력을 받고, 문서를 고치고, 칸을 옮기고, 실행 취소를 맞춥니다. | CodeMirror 6 (Obsidian의 편집기) | 편집기 상태에 키를 넣는 자동 시험 |
| `obsidian` | 설정 화면, `snippets.js`와 `custom.css` 읽기, MathJax와의 연결, 알림, 수식 번호 명령 | Obsidian | Obsidian에서 직접 확인 |

이렇게 나눈 이유는 둘입니다.

- 규칙 대부분은 "문자열을 받아 문자열을 내는 함수"로 쓸 수 있습니다. 그런 함수는 입력과 기대 결과를 표로 적어 두고 자동으로 시험할 수 있습니다. Python에 비유하면 `core`는 `pytest`로 시험하는 순수 함수 모듈이고, 나머지 두 층은 그 모듈을 불러 쓰는 실행 스크립트입니다.
- Obsidian은 자동 시험 안에서 실행할 수 없습니다. Obsidian 안에서만 확인되는 부분은 직접 쳐 봐야 하므로, 그 부분을 가장 얇게 둡니다.

### 1.1 파일

세 층이 그대로 폴더입니다.

```
src/
├─ main.ts                  시작점. 아래 세 폴더를 조립만 합니다.
├─ core/                    문자열을 받아 문자열을 내는 순수 함수
│  ├─ snippets/
│  │  ├─ parse.ts           snippets.js를 글자로 읽기
│  │  ├─ validate.ts        내용 검사
│  │  ├─ table.ts           수식의 이름 표 만들기
│  │  └─ text-table.ts      본문의 이름 표 만들기
│  ├─ engine/
│  │  ├─ cut.ts             이름 끊기
│  │  ├─ render.ts          조각을 결과로
│  │  ├─ template.ts        틀과 칸 읽기, 채우기
│  │  ├─ selection.ts       선택한 글을 틀에 넣기
│  │  ├─ space.ts           공백이 필요한지 판단
│  │  ├─ annotation.ts      where, if의 앞부분 고르기
│  │  ├─ brackets.ts        괄호의 크기 고르기
│  │  ├─ symbol.ts          "기호 하나" 찾기
│  │  ├─ scripts.ts         앞 기호에 첨자 붙이기, 합치기
│  │  └─ wrappers.ts        뒤 기호에 글꼴과 악센트 씌우기
│  ├─ tex/
│  │  ├─ scan.ts            환경, 중괄호, \text 안인지 읽기
│  │  ├─ rows.ts            윗줄의 처음과 `&`의 수 찾기
│  │  ├─ tokens.ts          명령어와 글자로 나누기, 여러 곳이 함께 쓰는 읽기 (괄호 목록, `\\`, 끝의 공백, 식 뒤인지)
│  │  ├─ classes.ts         관계 기호, 이항 연산자, 글자처럼 쓰는 명령어의 표
│  │  ├─ lines.ts           줄 앞의 callout, 목록 표시
│  │  ├─ brackets.ts        열린 괄호와 닫히는 자리
│  │  ├─ pairs.ts           괄호의 짝 찾기
│  │  └─ tabout.ts          Tab이 넘어갈 괄호 찾기
│  ├─ text/
│  │  ├─ inline.ts          한 줄의 인라인 코드와 인라인 수식 읽기
│  │  ├─ line-ends.ts       파일의 `\r\n`을 `\n`으로 읽고, 고친 뒤 되돌리기
│  │  ├─ spans.ts           caption 읽기: 종류, 가린 글, 커서가 든 caption, 번호
│  │  └─ captions.ts        caption을 칠 때의 모양으로 맞추기
│  ├─ display/
│  │  ├─ transform.ts       아래 변환을 차례로 적용
│  │  ├─ quote-marks.ts     callout의 `>` 떼기
│  │  ├─ row-gap.ts         줄 간격
│  │  ├─ label-size.ts      설명의 크기
│  │  ├─ palette.ts         색 이름을 팔레트의 색으로
│  │  ├─ block.ts           별행 수식의 크기와 스크롤
│  │  └─ bracket-colors.ts  괄호의 색 정하기
│  ├─ equations/
│  │  ├─ note.ts            노트에서 별행 수식과 제목 찾기
│  │  ├─ tags.ts            수식 하나의 `\tag` 찾기, 자리 맞추기, 번호 넣기
│  │  ├─ number.ts          제목에 따른 번호, 노트를 고칠 변경 만들기
│  │  ├─ citations.ts       인용 읽기, 번호가 바뀐 수식의 인용 고치기, 인용이 보여 줄 글, 커서가 있는 번호
│  │  ├─ plan.ts            명령 하나가 노트에 할 일: 번호와 인용의 변경, 알림이 알려 줄 줄
│  │  ├─ candidates.ts      인용할 수 있는 번호와 그 수식, 가리키는 행
│  │  └─ report.ts          알림의 글
│  └─ settings.ts           설정의 기본값, 읽기, 검사
├─ editor/                  CodeMirror(편집기)를 다루는 코드
│  ├─ context.ts            수식 안인지, 인라인인지 별행인지
│  ├─ input.ts              키 입력 받기
│  ├─ keys.ts               키마다 할 일 고르기
│  ├─ run.ts                수식에서 글자, Backspace, Ctrl+Z가 만드는 변화
│  ├─ text.ts               본문의 이름
│  ├─ visual.ts             선택한 부분 감싸기
│  ├─ session.ts            이어 친 글자와 칸을 기억하기
│  ├─ edit.ts               문서에서 달라진 부분만 고치기
│  ├─ rows.ts               Shift+Enter, 환경 안의 Tab
│  ├─ tabout.ts             괄호와 수식 밖으로 나가기
│  ├─ dollars.ts            빈 `$$` 지우기
│  ├─ equations/            인용 안의 쉼표와 공백(citation)
│  ├─ tabstops/             칸의 위치(stops), 이동(move), 표시(marks)
│  ├─ brackets/             닫는 괄호 넘어가기(skip), 자동 확대와 brace 크기(resize)
│  └─ highlight/            괄호 색상(brackets), `$` 강조(dollars), 인용문의 `>` 숨기기(quote-marks)
└─ obsidian/                Obsidian에만 있는 기능을 쓰는 코드
   ├─ snippets-file.ts      snippets.js를 폴더에서 가져오기, 알림
   ├─ custom-css.ts         custom.css를 폴더에서 가져와 화면에 넣기
   ├─ plugin-folder.ts      플러그인 폴더에 있는 파일의 경로
   ├─ settings.ts           설정 화면
   ├─ mathjax.ts            표시 기능 연결, 노트 다시 그리기
   ├─ bracket-size.ts       MathJax로 괄호의 크기 재기
   ├─ status-bar.ts         커서의 상황 표시
   ├─ note-file.ts          노트의 파일 읽기와 쓰기
   ├─ captions.ts           명령 "Format captions": 노트의 caption 고치기
   ├─ equations/
   │  ├─ numbering.ts       명령 "Autonumber equations": 노트와 다른 노트의 인용 고치기
   │  ├─ citations.ts       인용을 `Eq. 1.1`로 그리기, 수식이 없는 번호 표시하기
   │  ├─ completion.ts      인용의 번호를 고르는 목록
   │  ├─ entry.ts           목록과 미리보기의 항목 그리기
   │  └─ preview.ts         인용의 미리보기, 수식으로 이동, 돌아가기 버튼
   └─ diagnostics.ts        "Copy diagnostics"에 담을 화면의 구조
tests/                      src와 같은 구조의 자동 시험
```

- `obsidian` → `editor` → `core` 순서로만 가져다 씁니다. `core`는 CodeMirror와 Obsidian을 모릅니다.
- 플러그인 폴더에 놓이는 것은 `main.js`(build 결과), `manifest.json`, `styles.css`, `snippets.js`, `custom.css`, `data.json`(설정)입니다.

## 2. 이름 읽기

### 2.1 원리

$t$번째로 친 글자를 $k_t$, 그때 문서에 보이는 결과를 $D_t$라고 하겠습니다.

Latex Suite는 문서에 이미 들어간 결과에 새 글자를 붙여서 다시 바꿉니다.

$$D_t = f(D_{t-1}\,k_t)$$

결과가 중간 과정에 달려 있습니다. `exists`를 치는 도중에 `xi`가 먼저 `\xi`로 바뀌므로, `e\xi sts`를 `\exists`로 되돌리는 규칙과 규칙 사이의 우선순위가 따로 필요했습니다.

이 플러그인은 친 글자 $r_t$를 따로 기억하고, 화면을 그 글자의 함수로 둡니다.

$$r_t = r_{t-1}\,k_t, \qquad D_t = R(C(r_t);\ c)$$

- $C$는 끊기입니다([editing-rules.md](editing-rules.md) 2.2). $r$을 이름과 낱글자로 나누는 방법 중 조각 수가 가장 적은 것을 고릅니다.
- $R$은 조각을 차례로 결과로 바꿉니다.
- $c$는 주변 상황입니다. 왼쪽에 있는 글, 인라인인지 별행인지, 어느 환경 안인지를 뜻합니다.

이 식에서 따라 나오는 것:

- 결과는 친 글자만으로 정해집니다. 중간에 화면이 어떻게 보였는지와 무관합니다. 되돌리는 규칙과 우선순위가 필요 없습니다.
- 이름을 새로 더했을 때 다른 입력이 달라지는지는 $C$만 보면 압니다.
- $C$와 $R$이 순수 함수이므로, 문서에 적은 예가 그대로 시험이 됩니다.

글자마다 처음부터 다시 끊어도, 글자 하나에 더 드는 시간은 0.1~1.2ms입니다.

### 2.2 이어 친 글자

- 공백 없이 이어 친 글자를 한 묶음으로 봅니다. 플러그인은 지금 치고 있는 묶음만 기억합니다(커서마다 하나). 기억하는 것은 친 글자와, 그 결과가 문서에서 차지하는 범위입니다.
- 글자를 치면 묶음 뒤에 붙이고, 처음부터 다시 읽어서 그 범위를 새 결과로 바꿉니다. 실제로 고치는 것은 달라진 부분뿐입니다.
- 커서를 옮기거나 다른 곳을 고치면 묶음을 잊습니다. 돌아와서 다시 치면, 커서 바로 앞에 있는 아직 명령어가 아닌 글자부터 새 묶음이 됩니다.
  - `alph` 뒤로 돌아와 `a` → `\alpha`
  - `\xi` 뒤로 돌아와 `i` → `\xi i`. 이미 명령어가 된 것은 다시 읽지 않습니다.
- 이렇게 다시 읽은 글자는 새로 친 글자와 합쳐 이름이 될 때만 바꿉니다. 그대로 두려고 되돌린 `xi`가 `j`를 치는 순간 `\xi j`가 되지 않게 하기 위해서입니다.
- `\`를 직접 쳐서 쓰는 명령어는 바꾸지 않습니다.
- Backspace는 묶음에서 글자 하나를 빼고 다시 읽습니다. 화면을 따로 되돌리지 않아도 바로 전의 화면이 나옵니다.
- 도중의 화면(`e\xi st`)은 실행 취소 기록에 남기지 않습니다. 변환이 들어간 묶음의 편집을 앞의 기록과 하나로 합칩니다. CodeMirror에서 한글 같은 조합 입력을 기록하는 방법과 같습니다.
- 틀이 나온 뒤에도 묶음은 첫 칸 안에서 이어집니다. Tab으로 칸을 옮기면 묶음이 끝납니다.
  - `fracxii` → `\frac{x_{i}‸}{}`
  - `set`에서 `\{‸\}`가 나오지만, 이어서 `minus`를 치면 틀이 물러나고 `\setminus`가 됩니다. `var`와 `varphi`도 같습니다.
  - 물러난 틀은 실행 취소 기록에도 남지 않습니다. `\setminus` 직후의 Ctrl+Z는 `setminus`입니다.
- 첫 칸이 수식이 아니면(`\text{}`, 색 이름) 묶음은 거기서 닫히고, 그 뒤의 글자는 보통의 입력입니다.

### 2.3 결과 만들기

조각은 속한 그룹에 따라 한 가지로만 동작합니다([features.md](features.md) 10.2).

| 그룹 | 조각이 하는 일 |
|---|---|
| `names`, `aliases` | 정해진 글자를 냅니다. |
| `wrappers` | 틀처럼 칸을 열고, 다음에 오는 기호 하나를 감싸면서 칸을 닫습니다. `dd`는 기호가 올 때까지 친 글자 그대로 둡니다. |
| `scripts` | 왼쪽에 있는 기호 하나에 붙습니다. |
| `templates` | 틀을 내고 첫 칸을 엽니다. 뒤따르는 조각은 그 칸으로 들어갑니다. |
| `annotations`, `ENV`, `MAT` | 상황 $c$를 보고 앞부분이나 `\begin`, `\end`를 붙입니다. |
| 설정 Leading Symbols의 기호 | `align`의 행 맨 앞에서만 뒤에 `\;&`를 붙이고, 그 밖에서는 원래의 결과를 냅니다. |

- 이웃한 두 결과 사이의 공백은 "왼쪽과 오른쪽 사이에 공백이 필요한가"를 묻는 함수 하나가 정합니다([editing-rules.md](editing-rules.md) 4.3).
- 묶음은 명령어 이름의 한가운데에서는 시작하지 않습니다. 커서 앞이 `\`로 시작한 이름이고 뒤가 글자이면(`\al‸ha`) 그 글자들은 이미 한 명령어의 이름이므로, 친 글자를 Obsidian이 그대로 넣게 둡니다. 여기서 묶음을 시작하면 뒤의 글자를 다른 조각으로 보고 사이에 공백을 넣게 됩니다.
- "바로 앞에 식이 있는가"도 함수 하나(`core/tex/tokens.ts`의 `endsFormula`)가 답합니다. `&`, `\\`, `\qquad` 앞의 공백과 조건과 설명의 앞부분이 이 답을 함께 씁니다. 그래서 한쪽이 식 뒤로 본 자리를 다른 쪽이 달리 보는 일이 없습니다.
- `\ `의 공백은 그 명령어의 일부입니다. 끝의 공백을 세거나 지우는 일은 이것을 아는 함수(`spacesAtEnd`, `dropSpace`, `dropSpaces`)로만 합니다.
- `scripts`와 숫자 첨자가 붙을 "기호 하나"는 묶음 안의 것이든 문서에 원래 있던 것이든 같은 방법으로 찾습니다.
- 첨자를 합치려면 묶음 앞에 이미 있던 첨자를 고쳐야 합니다. 그래서 묶음은 바로 앞 기호의 첨자까지 자기 범위로 가지고 시작합니다.
- 틀의 칸 안에서는 그 칸 밖에 있는 첨자를 고치지 않습니다. 그래서 `grad` 바로 뒤의 `_`는 합쳐지지 않고 첨자가 둘이 됩니다([features.md](features.md) 12장).
- 윗줄에 딸린 행(`&\qquad\text{where }`, `\Leftrightarrow\;&`)은 묶음의 범위 밖에 있는 윗줄을 고쳐야 합니다([features.md](features.md) 5.3). 결과를 만드는 함수는 "이 묶음이 윗줄에 딸린 행을 열었다"는 사실만 알려 주고(`hangsOnRowAbove`), 윗줄의 처음을 찾아 `&`를 넣는 일은 문서를 볼 수 있는 편집기 쪽(`editor/run.ts`의 `markRowAbove`)이 같은 변경 안에서 합니다. 묶음은 자기가 `&`를 넣었는지를 기억하고, 글자를 다시 썼을 때 더는 필요하지 않으면 그 `&`를 뺍니다. 그래서 Backspace와 Ctrl+Z로 되돌리면 `&`도 사라지고, 원래 있던 `&`는 남습니다.
- 연산자인지(`&=` 뒤의 공백)는 MathJax의 기호 표에서 뽑아 플러그인 안에 넣어 둔 표로 판단합니다. 직접 관리하는 목록은 없습니다. 그리스 문자와 글자처럼 쓰는 명령어의 목록도 같은 파일(`core/tex/classes.ts`)에 있습니다.

### 2.4 본문

본문에서는 끊지 않습니다. 커서 앞의 글자와 맞는 이름 중 가장 긴 것 하나를 찾는 별도의 짧은 경로입니다(`editor/text.ts`). 한글을 조합하는 중에는 동작하지 않습니다.

Enter는 한 곳에서만 받습니다(`enterInSpan`). 커서가 있는 문단을 빈 줄까지 거슬러 읽어, `exceptions.BR`이나 `exceptions.ITEM`의 class를 가진 `<span>`이 열려 있는지 봅니다(`core/text/spans.ts`의 `openCaption`, 안쪽 것이 우선). `BR`이면 `<br>`을 넣고, `ITEM`이면 줄바꿈, 줄 앞의 표시(callout, 목록), 다음 번호(`nextLabel`)를 한 번에 넣습니다. 무엇이 번호인지는 명령 `Format captions`와 같은 함수(`labelsOf`, 16장)가 읽습니다. 그 밖에서는 `null`을 돌려주어 Obsidian이 처리합니다. 바꾼 것은 본문의 이름과 같은 기록(`TextRun`)으로 남겨서, 직후의 Backspace가 지운 공백까지 되돌립니다. 기록의 `typed` 끝에 줄 끝 글자를 두므로 이 기록은 다른 이름으로 이어지지 않습니다.

- 이름을 다 친 상태를 먼저 문서에 적고, 그다음 결과로 바꿉니다. 둘을 실행 취소 기록에 따로 남기므로, 나중에 Ctrl+Z로 돌아와도 `$$`의 바로 앞은 `mk`입니다.
- 바꾼 이름은 커서를 옮기기 전까지 기억합니다. Backspace가 글자 하나를 되돌리는 데 쓰고, `<-` 다음에 `<->`처럼 더 긴 이름이 완성되는 경우에도 씁니다.
- `mk`가 연 칸에서 치는 글자는 새 묶음입니다. 여기부터는 수식의 규칙을 따릅니다.

### 2.5 괄호의 크기

이름을 읽을 때는 괄호가 바뀌지 않았다고 보고, 괄호의 크기는 그 결과 위에서 키를 누를 때마다 다시 정합니다.

- 묶음이 이어지는 동안 크기가 바뀐 괄호의 자리와 원래 모양을 기억합니다. 글자를 치면 원래 모양으로 되돌린 수식에서 이름을 다시 읽고, 키울 괄호를 다시 고릅니다. 그래서 `(\frac`이 `(fra`로 돌아가면 따로 규칙을 두지 않아도 괄호가 함께 돌아갑니다.
- 글자와 괄호는 한 번에 바꾸므로 실행 취소도 한 번입니다.
- `&`, `)`처럼 이름이 될 수 없는 기호는 보통 Obsidian이 넣도록 둡니다. 괄호 짝 넣기 같은 Obsidian의 동작을 그대로 쓰기 위해서입니다. 다만 그 기호 때문에 괄호의 크기가 달라질 때는 플러그인이 기호와 괄호를 함께 바꿉니다. 판단은 하나입니다. 기호를 그냥 넣은 문서와 플러그인이 만들 문서가 같으면 Obsidian에 맡기고, 다르면 플러그인이 씁니다. 그래서 괄호의 크기는 친 순서와 무관하고, 기호를 Backspace로 지우면 괄호도 바로 전의 모양으로 돌아갑니다.
- 묶음이 끝나면 기억을 지웁니다. 그 뒤로 괄호는 보통 글자와 같습니다.
- brace를 씌울 때는 brace를 뺀 `\left...\right`를 MathJax로 그려 보고, 그려진 괄호의 단계를 `\big`부터 `\Bigg`까지와 비교합니다(`obsidian/bracket-size.ts`). 재지 못하면 `\left...\right`를 그대로 둡니다.

## 3. 상황 판별

두 단계입니다.

1. **수식 안인지, 인라인인지 별행인지**: Obsidian 편집기가 이미 가지고 있는 문서 분석 결과(syntax tree)를 읽습니다. Latex Suite는 Markdown과 LaTeX parser를 자체로 하나 더 돌리는데, 무겁고 이 플러그인에는 필요하지 않아 가져오지 않았습니다.
2. **수식 안의 어디인지**: 수식 문자열을 직접 읽는 함수(`core/tex/scan.ts`)가 알려 줍니다. 어느 환경 안인지, `{}`가 몇 겹인지, `\text{}`나 `\tag{}`처럼 글자를 적는 자리인지, 지금 행에 `&`가 몇 개 있는지입니다. callout의 줄 앞 `> `와 목록의 들여쓰기는 `core/tex/lines.ts`가 읽습니다.

1단계는 Obsidian 버전에 따라 달라질 수 있으므로 `editor/context.ts` 하나에 가두었습니다. 바뀌면 그 파일만 고칩니다.

- `mk`가 만든 `$‸$`처럼 두 `$` 사이에 커서가 있으면 빈 인라인 수식입니다. Obsidian은 붙어 있는 `$$`를 별행 수식의 시작으로 읽고, 위쪽에 빈 `$$`가 하나 더 있으면 그 끝으로 읽습니다. 어느 쪽으로 읽혔든 커서가 그 두 글자 사이에 있으면 빈 인라인 수식으로 봅니다. 그래서 커서 여러 개로 `mk`를 쳐도 모든 커서에서 수식이 열립니다.

2단계에서 여러 기능이 함께 쓰는 읽기는 `core/tex/tokens.ts` 한 곳에서 정의합니다. 같은 것을 기능마다 따로 읽으면 한 기능이 괄호로 본 것을 다른 기능이 간격으로 보는 식으로 어긋나기 때문입니다.

| 읽는 것 | 정의 | 쓰는 곳 |
|---|---|---|
| 괄호와 그 짝 | `CLOSING_OF` (`()`, `[]`, `\{\}`, `\langle\rangle` 등) | 짝의 색, 자동 확대, Tab으로 넘어가기 |
| 행의 끝 | `ROW_BREAK`: `\\`, 바로 붙은 `*`, 바로 붙은 `[길이]` | 행 나누기, 윗줄 찾기, Shift+Enter, 줄 간격 표시, 번호 매기기, 괄호의 짝 |
| 길이 | `isLength`: MathJax가 길이로 읽는 글자 | 행의 끝, 설정 Gap의 검사 |
| 끝의 공백 | `spacesAtEnd`: `\ `의 공백은 세지 않음 | 공백 지우기, Tab으로 나가기, Shift+Enter |
| 식 뒤인지 | `endsFormula` | `&`, `\\`, `\qquad`, `\tag` 앞의 공백, 조건과 설명의 앞부분 |

- 행의 끝은 MathJax 4.1.3이 읽는 대로 읽습니다. MathJax는 `\\` 바로 뒤의 글자가 `*`인지, 그다음 글자가 `[`인지만 봅니다. 그래서 `\\ [1em]`이나 다음 줄의 `[1em]`은 간격이 아니라 다음 행의 내용이고, 플러그인도 괄호로 읽습니다. `\\` 바로 뒤의 `[`라도 안에 든 것이 길이가 아니면 괄호로 읽습니다.
- 환경의 첫 행은 `\begin{...}`의 인수가 끝난 뒤에 시작합니다. `\begin{array}{cc}`, `\begin{alignat}{2}`의 `{cc}`, `{2}`는 행의 내용이 아닙니다.

Obsidian 1.16.2에서 확인한 구조는 다음과 같습니다. 문서로 공개된 것이 아니므로, 버전을 올린 뒤 이상하면 명령 `Copy diagnostics`로 다시 확인합니다.

- 수식의 시작과 끝은 이름에 `math-begin`, `math-end`가 든 마디이고, 그 자리의 글자가 `$`인지 `$$`인지로 인라인과 별행을 가립니다.
- 코드는 이름에 `inline-code`가 든 마디이거나 `HyperMD-codeblock`이 든 줄입니다. 이 이름은 Latex Suite의 코드에서 가져왔습니다.
- 인라인 수식에서는 이 마디가 가장 바깥에 있습니다. 별행 수식에서는 줄마다 `HyperMD-math` 마디가 하나씩 있고, 그 안에 들어 있습니다.

자동 시험은 이 구조를 흉내 낸 문서 분석기(`tests/editor/fake-markdown.ts`)를 씁니다.

## 4. 칸

칸은 "Tab이 들르는 순서"로 늘어놓은 목록 하나입니다(`editor/tabstops/stops.ts`). 묶음을 다시 읽을 때마다 묶음에서 나온 칸을 새로 만들어야 하므로, Latex Suite의 코드를 옮기지 않고 새로 썼습니다. 칸을 표시하는 모양만 가져왔습니다.

- **순서**: 안쪽 틀의 칸을 바깥 칸의 앞에 넣습니다. 그러면 안쪽 칸을 다 지난 다음에 들르는 곳이 바깥 칸이 되어, 그 칸의 끝에서 한 번 멈추는 동작([features.md](features.md) 2.5)이 따로 규칙 없이 나옵니다.
- **틀 밖으로 나가기**: 칸으로 끝나지 않는 틀에는 보이지 않는 칸을 끝에 하나 더합니다.
- **같은 번호의 칸**: 칸 하나가 여러 범위를 가집니다. 그 칸으로 가면 커서가 범위마다 하나씩 생기고, 묶음도 커서마다 하나씩 둡니다.
- **문서가 바뀔 때**: 칸의 가장자리에 친 글자는 칸에 들어갑니다. 칸을 둘러싼 글이 통째로 바뀌면 그 칸은 잊습니다.
- **끝**: 커서가 칸 밖으로 나가거나 마지막 칸의 끝에 서면 칸을 모두 잊습니다.
- **실행 취소**: 되돌리면 그때의 칸도 함께 돌아옵니다.

`snippets.js`의 `env`는 첫 칸 `$0`이 두 곳(`\begin{$0}`, `\end{$0}`)에 있어서 커서도 둘입니다. 환경의 이름을 적는 자리에서는 묶음을 읽지 않으므로, 두 커서에 같은 글자가 그대로 들어갑니다.

## 5. 키

- `editor/input.ts`가 글자, Backspace, Ctrl+Z, Enter, Shift+Enter, Tab, Shift+Tab을 가장 높은 우선순위로 받습니다. `snippets.js`를 읽지 못했거나, 읽기 전용이거나, 한글을 조합하는 중이면 아무것도 하지 않습니다.
- `editor/keys.ts`에는 키마다 할 일의 후보가 순서대로 적혀 있습니다. 앞에서부터 물어서 처음으로 답이 나온 것 하나만 합니다. 답이 없으면 그 키는 Obsidian의 것입니다.

| 키 | 후보의 순서 |
|---|---|
| 글자 | 닫는 괄호 넘어가기 → 선택한 부분 감싸기 → 수식의 이름 읽기 → 본문의 이름 |
| Backspace | 인용의 쉼표와 공백 지우기 → 수식의 글자 되돌리기 → 본문의 글자 되돌리기 → 빈 `$$` 지우기 |
| Ctrl+Z | 마지막 변환 되돌리기 |
| Tab | 이름을 틀로 펼치기 → 다음 칸 → 행렬의 다음 칸 → 환경 밖으로 → 괄호나 수식 밖으로 |
| Shift+Tab | 앞 칸 → 여는 괄호 앞으로 |
| Shift+Enter | 새 행 |
| Enter | caption 안의 `<br>`, 다음 번호 |

각 키가 하는 일은 [features.md](features.md) 4장에 있습니다.

## 6. snippets.js

- 플러그인 폴더에 있는 `snippets.js`를 실행 중에 읽습니다. 파일을 고치고 Obsidian 창으로 돌아오면 다시 읽으므로, build를 다시 하지 않아도 됩니다.
- 파일을 JavaScript로 실행하지 않고 글자로 읽습니다(`core/snippets/parse.ts`). 이 파일은 이름과 글자뿐이어서 가능합니다. 덕분에 잘못된 곳이 몇 행인지 알 수 있고, JavaScript가 알리지 않는 실수(`'\alpha'`처럼 백슬래시를 한 번만 적은 것, 같은 이름을 두 번 적은 것)도 찾습니다.
- 읽을 때 검사합니다(`validate.ts`). 모르는 그룹, 겹치는 이름, 짝이 안 맞는 괄호, 빠진 칸 번호가 있으면 어느 항목인지 알리고, 마지막으로 읽은 정상 내용을 계속 씁니다.
- 읽은 내용은 이름 표 셋으로 만듭니다(`table.ts`): 인라인 수식, 별행 수식, 본문. `env`의 이름은 별행 수식 표에만 들어갑니다(`MAT` 제외).
- 설정 Leading Symbols의 명령은 이름이 아니라 결과로 찾습니다. 결과가 그 명령 하나뿐인 이름(`<>`, `cause`, `therefore`)에 표시를 해 둡니다.
- 설정에서 오는 이름도 이때 표에 넣습니다. Words for Notes의 단어는 `env.annotations`의 항목처럼, 색 팔레트의 이름은 본문의 `color-이름`으로 들어갑니다. `text.custom`의 이름 중 설정에서 끈 것은 빼고 만듭니다. `data.json`에는 끈 이름만 적으므로(`customOff`), `snippets.js`에 새로 더한 이름은 켜져 있습니다. 설정을 바꾸면 파일을 다시 읽지 않고 표만 다시 만듭니다.
- 대문자 분류는 정해진 목록([features.md](features.md) 10.2)과 비교해서 알아봅니다. 대문자인지로 판단하지 않습니다.
- `custom.css`도 같은 방식으로 다시 읽습니다(`obsidian/custom-css.ts`). `styles.css`는 Obsidian이 플러그인을 켤 때만 읽으므로, 고치면 바로 보여야 하는 CSS를 따로 두었습니다. 플러그인의 다른 규칙과 분리된 `<style>`에 넣어서, 파일에 실수가 있어도 다른 규칙은 그대로입니다.

## 7. 표시 기능

- 수식의 변환(줄 간격, 설명의 크기, 색 이름)은 문자열을 받아 문자열을 내는 함수 셋으로 `core/display`에 있습니다. `transform.ts`가 설정에서 이 셋을 엮은 함수 하나를 만듭니다.
- Obsidian이 MathJax에 수식을 넘기는 지점 한 곳을 감싸서 그 함수를 적용합니다(`obsidian/mathjax.ts`).
- callout의 `> `를 떼는 함수는 설정과 관계없이 항상 가장 먼저 적용합니다. 첫 줄을 뺀 모든 줄이 `>`로 시작할 때만 뗍니다. callout 밖에서는 `$$`로 닫는 줄이 `>`로 시작하지 않으므로, 부등호와 헷갈리지 않습니다.
- 본문의 색은 CSS로 바꿉니다. 규칙이 설정에 따라 달라지므로 `styles.css`에 두지 않고, 플러그인이 팔레트에서 만들어 넣습니다. MathJax가 그린 요소에는 적용하지 않습니다. 수식의 색은 이미 문자열에서 바꾸었기 때문입니다. 색마다 `--latex-toolkit-이름` 변수도 만들어, `custom.css`에서 팔레트의 색을 쓸 수 있습니다.
- 인용문 안 수식의 빈 줄도 CSS로 없앱니다(`styles.css`). Live Preview는 그 수식을 글줄 안에 block 요소로 넣는데, 브라우저는 block의 앞과 뒤에 빈 글줄을 하나씩 만듭니다. 수식을 너비가 100%인 `inline-block`으로 바꾸면 한 줄에 들어갑니다.
- 인용문 안 수식의 `>`는 편집기의 표시(`editor/highlight/quote-marks.ts`)로 숨깁니다. 자리는 그대로 두고 보이지만 않게 합니다.
- 인용문에서 편집 중인 수식의 결과를 숨기는 설정도 CSS입니다. 끄면 숨기는 규칙을 위의 색 규칙과 함께 넣습니다.
- 별행 수식의 크기와 스크롤도 CSS입니다(`core/display/block.ts`). 규칙 하나를 설정에서 만들어 위의 규칙들과 함께 넣습니다. MathJax는 수식을 그린 높이보다 몇 픽셀 높게 배치하므로, 가로로 스크롤하게 할 때 세로는 숨깁니다. 그러지 않으면 수식마다 세로 스크롤바가 생깁니다.

감싸는 지점은 `MathJax.tex2chtml`입니다. Obsidian 1.16.2(MathJax 4.1.3)에서 Live Preview와 읽기 모드 모두 이 함수로 수식을 그리는 것을 확인했습니다. 공개된 API는 아닙니다.

플러그인이 켜지기 전에 이미 그려진 수식은 이 지점을 거치지 않으므로, 켤 때와 끌 때 열려 있는 노트를 다시 그립니다. 설정을 바꿀 때도 같습니다. 노트마다 바꾸기 전과 후의 변환 결과를 비교해, 달라지는 수식이 있는 노트만 다시 그립니다. 설정을 입력하는 동안에는 0.5초를 기다렸다가 한 번만 그립니다.

설정 화면은 Obsidian 1.13부터 있는 방식(항목의 목록을 넘기면 Obsidian이 그리는 방식)으로 만들었습니다. 그래서 지원하는 최소 버전은 1.13.0입니다. 모든 묶음에는 class `latex-toolkit-settings`를 붙이고, 설명과 그 뒤의 스위치나 입력칸 사이의 간격은 `styles.css`의 규칙 하나로 정합니다. 목록 묶음에서는 Obsidian이 이 간격을 두지 않아, 긴 설명이 스위치에 닿았기 때문입니다. Color Palette에서 기본 이름의 색 칸이 비어 있을 때 쓰는 기본 색은 `core/settings.ts`의 `defaultColorOf`가 정하고, 설정 화면의 흐린 글자와 `colorsOf`가 같이 씁니다.

View Snippets의 스위치는 설정이 아니라 화면의 상태입니다(`SettingsTab.showsSnippets`). 그래서 `Settings`에 없고, 묶음에 되돌리기 버튼도 없습니다. 파일의 내용은 스위치를 켤 때와 화면을 다시 그릴 때 `SnippetsFile.read()`로 새로 읽습니다.

## 8. 새로 쓴 것과 옮긴 것

| | 대상 |
|---|---|
| 새로 썼습니다 | 이름 읽기, 칸 이동, 환경 안의 Tab, 공백, 상황 판별, `snippets.js` 읽기, Shift+Enter, LaTeX Convention, 괄호의 크기, 표시 기능, 설정 화면 |
| Latex Suite에서 옮겨서 고쳤습니다 | 칸의 표시(`editor/tabstops/marks.ts`), tabout(`core/tex/tabout.ts`, `editor/tabout.ts`) |
| Latex Suite에서 거의 그대로 옮겼습니다 | 괄호 색상과 커서 괄호 강조(`core/display/bracket-colors.ts`, `editor/highlight/brackets.ts`), `$` 강조의 색(`editor/highlight/dollars.ts`) |
| Equation Citator에서 방식을 옮겨 새로 썼습니다 | 제목에 따른 번호(`core/equations/number.ts`), 인용의 묶음과 범위 고치기(`core/equations/citations.ts`) |

옮긴 코드는 Latex Suite의 parser에 기대고 있었으므로, 그 부분을 3장의 판별로 바꿔 끼웠습니다. 옮긴 파일의 첫머리에는 출처를 적습니다(`THIRD_PARTY_NOTICES.md`의 규칙).

## 9. 확인하는 방법

| 방법 | 대상 | 어디에 |
|---|---|---|
| 자동 시험 (`npm test`) | `core`의 함수, 그리고 편집기 상태에 키를 차례로 넣은 결과 | repo의 `tests/`. `src`와 같은 구조입니다. |
| build와 type 검사 (`npm run build`) | 전체 | PR을 올리면 GitHub가 build와 자동 시험을 돌립니다. |
| 실제 편집기에 키 넣기 | build한 `main.js`를 화면 없는 브라우저의 CodeMirror와 MathJax에 올리고 키를 누릅니다. [features.md](features.md)의 표는 이렇게 채웠습니다. | repo 밖의 시험 도구 |
| 직접 쳐 보기 | Obsidian에서만 확인되는 것: 설정 화면, 렌더링, 다른 플러그인과의 충돌 | test vault |

- 문서의 예와 시험은 함께 고칩니다. 동작을 바꾸면 [features.md](features.md)의 표를 다시 채웁니다.
- 개인 노트에서 나온 입력은 repo에 넣지 않습니다.

## 10. Obsidian에 기대는 곳

공개된 API가 아닌 것에 기대는 곳은 다음이 전부입니다. Obsidian을 올린 뒤 동작이 이상하면 이 순서로 봅니다.

| 기대는 것 | 파일 | 달라지면 생기는 일 | 확인하는 방법 |
|---|---|---|---|
| 문서 분석 결과의 마디 이름 (3장) | `editor/context.ts` | 수식 안에서 이름이 바뀌지 않거나, 본문에서 바뀝니다. | 상태 표시줄 설정을 켜서 커서의 상황을 봅니다. `Copy diagnostics`로 구조를 복사합니다. |
| `MathJax.tex2chtml` (7장) | `obsidian/mathjax.ts` | 표시 기능이 적용되지 않습니다. 연결하지 못하면 알림이 뜹니다. | `Copy diagnostics`에 MathJax에 관한 정보가 들어 있습니다. |
| MathJax가 괄호의 단계를 적는 class 이름 (2.5) | `obsidian/bracket-size.ts` | brace를 씌워도 `\left...\right`가 그대로입니다. | `\left(\int x\right)`의 안을 선택하고 `U`를 누릅니다. |
| 노트 탭의 내용 요소(`.view-content`)가 스크롤되지 않고 그 안의 편집기나 읽기 화면이 스크롤된다는 것 (15장) | `styles.css`, `obsidian/equations/preview.ts` | 돌아가기 버튼이 구석에 머물지 않고 글과 함께 움직이거나 보이지 않습니다. | 미리보기에서 수식을 클릭해 이동한 뒤 버튼의 자리를 봅니다. |
| Live Preview가 인용문의 수식을 넣는 구조 (7장) | `styles.css`, `editor/highlight/quote-marks.ts` | 인용문의 수식 위아래에 빈 줄이 다시 보이거나, 줄 앞에 `>`가 보입니다. | 인용문 안에 별행 수식을 씁니다. |

Tab, Enter, Shift+Enter는 다른 플러그인이나 Obsidian의 동작(표, 목록)보다 먼저 받습니다. 플러그인이 할 일이 없을 때만 넘깁니다(5장).

## 11. 하지 않는 것

- Vim 모드, IME 전용 모드, 모바일.
- `snippets.js` 안의 함수와 정규식. 규칙은 플러그인이 가집니다([features.md](features.md) 10.4).
- Latex Suite의 자체 parser, 수식 미리보기, conceal([features.md](features.md) 1장).

## 12. 수식 번호

Equation Citator에서 가져오는 부분은 층마다 `equations`라는 폴더에 둡니다(`core/equations/`, `obsidian/equations/`, 편집기 코드가 생기면 `editor/equations/`). Latex Suite에서 가져온 부분과 폴더로 구분하면서, 층 사이의 규칙은 그대로 지킵니다. 두 부분이 함께 쓰는 것은 수식 문자열을 읽는 `core/tex/`와 설정뿐입니다.

명령 `Autonumber equations`는 노트 전체의 글을 받아 "고칠 곳의 목록"과 알림에 쓸 줄을 내는 함수 하나(`core/equations/plan.ts`의 `planNumbering`)를 부릅니다. 편집기와 Obsidian을 모르는 함수이므로, 규칙은 모두 자동 시험으로 확인합니다. 동작은 [features.md](features.md) 13장, 규칙은 [editing-rules.md](editing-rules.md) 3.9에 있습니다.

| 단계 | 파일 | 하는 일 |
|---|---|---|
| 1 | `note.ts` | 노트를 줄 단위로 읽어 제목과 별행 수식을 차례로 냅니다. frontmatter, 코드 블록, 인라인 코드, `%%`와 `<!-- -->` 주석, 인라인 수식을 건너뛰고, 각주(`[^이름]:` 줄부터 다음 빈 줄까지, 그 뒤로는 들여 쓴 줄)의 수식은 내지 않습니다. 수식마다 줄 앞에 이어 갈 글자(`> `, 들여쓰기)와, 글과 같은 줄에 있는지를 함께 냅니다. |
| 2 | `tags.ts` | 수식 하나를 받아 번호를 넣은 수식을 냅니다. 수식을 "번호를 하나씩 갖는 단위"로 나누고, `\tag`를 단위마다 모은 뒤, 단위의 끝에 줄을 바꿔 다시 적습니다. |
| 3 | `number.ts` | 제목을 세어 다음 번호를 만들고, 수식마다 2단계를 불러 결과를 모읍니다. 바뀐 번호의 표(옛 번호 → 새 번호)도 만듭니다. 설정 Number by Headings를 끄면 제목을 세지 않으므로 번호가 1, 2, 3이 됩니다. |
| 4 | `citations.ts` | 그 표로 인용을 고칩니다. 무엇이 인용인지는 13장의 정의 하나(`citationOf`)가 정합니다. 묶음은 쉼표로 나누고, 범위는 풀어서 고친 뒤 다시 묶습니다. 번호가 하나도 바뀌지 않는 항목은 적힌 대로 둡니다. 이 노트에서는 인용의 공백도 고쳐 적습니다(`tidy`: 쉼표 뒤에 한 칸, 그 밖에는 없음). |
| 5 | `plan.ts` | 3과 4를 차례로 불러 변경을 노트의 순서로 모으고, 알림이 알려 줄 줄을 찾습니다: 고친 뒤에도 수식이 없는 번호를 가리키는 인용, 그리고 수식이 없던 번호를 가리켰는데 이제 그 번호의 수식이 생긴 인용. 뒤의 것은 고치기 전과 후의 번호 목록을 비교해 "새로 생긴 번호"를 구하고, 고치기 전의 글에서 그 번호를 가리키는 인용을 찾습니다. |
| 6 | `obsidian/equations/numbering.ts` | 5의 변경을 편집기에 한 번에 넣고(읽기 모드에서는 파일에 적고), 이 노트를 링크한 노트의 파일을 고치고, 알림을 띄웁니다. |

**단위.** 2단계의 핵심입니다. 수식 전체가 `\tag`를 안에 둘 수 있는 환경 하나이면 행마다 단위 하나이고, 그 뒤에 "`\end` 뒤"라는 단위가 하나 더 있습니다. 그 밖의 수식은 전체가 단위 하나입니다. `multline`과 `equation`은 안에 `\tag`를 두지만 번호가 하나이므로, 행으로 나누지 않습니다. 행을 나누는 `\\`는 그 환경 바로 안에 있고 중괄호 밖에 있는 것만 셉니다. 그래서 `align*` 안의 `cases`가 가진 `\\`는 행을 나누지 않습니다. 주석은 MathJax가 읽지 않으므로, 단위를 나눌 때는 없는 것으로 봅니다(`solidOf`).

**단위 하나에 번호 하나.** 단위에 `\tag`가 여럿 모이면 `\tag` 하나로 적고, 옛 이름은 모두 그 번호로 이어 줍니다. 그래서 인용은 어느 이름을 가리켰든 따라갑니다.

**`\tag`와 함께 지우는 것.** 번호를 넣을 때 수식에서 잘라 내는 것은 `\tag`와 그 이름뿐입니다. 이름은 중괄호 안의 글이거나, 중괄호가 없으면 글자 하나나 숫자 하나입니다(`tagLength`). MathJax는 중괄호가 없으면 뒤에 오는 것을 무엇이든 이름으로 삼지만, 여기서는 따르지 않습니다. `a \tag \\`의 `\\`나 `\tag` 바로 뒤의 `\end`가 이름으로 읽혀 지워지면 수식이 망가지기 때문입니다. 같은 이유로, 중괄호가 닫히지 않은 `\tag{`는 `\tag`로 읽지 않습니다.

**맨 밑의 번호.** 마지막 행과 "`\end` 뒤" 단위에 `\tag`도 `\notag`도 없으면 마지막 행에 빈 `\tag`를 하나 더한 뒤 번호를 채웁니다. 마지막 `\\` 뒤의 빈 행은 MathJax가 번호를 그리지 않으므로 단위로 만들지 않고, 그 앞의 행을 마지막 행으로 봅니다. 빈 행에 적힌 `\tag`와 `\notag`는 앞 행의 것이 됩니다(`Unit.end`가 `\end` 앞까지입니다).

**변경을 작게.** 수식의 새 글을 통째로 바꿔 넣지 않고, 옛 글과 비교해 달라진 부분만 변경으로 만듭니다. 줄 단위로 한 번, 달라진 줄 안에서 글자 단위로 한 번 비교합니다(가장 긴 공통 부분열). 편집기는 변경에 들어 있지 않은 글자의 자리를 지키므로 커서가 움직이지 않고, 변경이 한 묶음이므로 Ctrl+Z 한 번으로 돌아갑니다.

**읽기 모드.** 명령은 편집기 명령이 아니라, 앞에 있는 노트 화면(`MarkdownView`)에 대한 명령으로 등록합니다. 편집기 명령은 읽기 모드에서 명령 목록에 나오지 않기 때문입니다. 화면이 편집 모드이면 편집기에 변경을 넣고, 읽기 모드이면 파일을 고칩니다. 두 길 모두 같은 함수(`planNumbering`)가 만든 변경을 씁니다.

**다른 노트.** Obsidian이 가진 링크 표(`metadataCache.resolvedLinks`)에서 이 노트를 링크한 노트만 엽니다. 각주 `[^1]: [[노트]]`가 이 노트를 가리키는지는 Obsidian의 링크 찾기로 확인합니다. 파일은 읽고 쓰는 사이에 바뀔 수 있으므로, 쓸 때(`vault.process`) 받은 글로 다시 계산합니다.

**파일의 줄 끝.** `core`는 줄 끝이 `\n`인 글만 읽습니다. 편집기가 가진 글이 그렇습니다. 파일에는 `\r\n`이 있을 수 있으므로, 노트의 글을 Obsidian에서 받는 곳을 하나로 두고(`obsidian/note-file.ts`) 거기서 `\r\n`을 `\n`으로 바꿔 읽고, 고친 뒤 되돌립니다(`core/text/line-ends.ts`). 문은 셋입니다: 파일을 읽는 `readNoteFile`, 파일을 고쳐 쓰는 `changeNoteFile`, 그리고 노트가 지금 가진 글을 내는 `readNoteNow`(열린 탭이 있으면 그 탭의 글, 없으면 파일)입니다. Obsidian이 `metadataCache`의 `changed`로 건네는 글도 같은 함수(`withLineFeeds`)를 지나서 들어옵니다. 탭의 글에 `\r\n`이 있는지는 그 탭의 모드에 달린 일이어서, 묻지 않고 언제나 문을 지나게 했습니다. 번호 매기기, caption 정리, 다른 노트의 인용, 인용 표시, 번호 목록과 미리보기가 모두 이 문으로 글을 받으므로, 다른 코드는 `\r`을 모릅니다.

**한 줄 읽기.** 한 줄에서 인라인 코드와 인라인 수식을 읽는 곳은 `core/text/inline.ts` 하나입니다. 노트 읽기(`note.ts`), 인용 고치기(`citations.ts`), caption의 가린 글(`spans.ts`의 `masked`)이 모두 이것을 쓰므로, 한쪽이 수식으로 본 것을 다른 쪽이 코드로 보지 않습니다. 줄을 앞에서부터 읽고, 먼저 시작한 쪽이 그 안의 글자를 가집니다. `\` 뒤의 글자는 글자이고, `$$`는 별행 수식의 표시이며, 닫히지 않은 표시는 글자입니다. 인라인 수식은 공백 없이 시작하고 끝나므로, 한 줄의 가격 둘(`$5 and $6`)은 수식이 아닙니다. 수식 안의 `\$`는 달러 기호입니다.

**MathJax와의 관계.** 번호의 자리는 MathJax 4.1.3이 그리는 방식에 맞췄습니다: `aligned`, `split` 등의 안에서는 `\tag`가 오류이고, 한 행의 두 번째 `\tag`도 오류이며(`multline`과 `equation`은 전체가 한 행입니다), 마지막 `\\` 뒤의 빈 행에 있는 `\tag`는 그리지 않습니다. `\tag`와 `\notag`가 한 행에 있으면 뒤의 것을 따릅니다. 환경의 목록은 `tags.ts`의 첫머리에 있습니다.

## 13. 인용 표시

`$\ref{eq:1.1}$`을 `Eq. 1.1`로 보여 주는 부분입니다. 동작은 [features.md](features.md) 14장에 있습니다.

**인용의 정의.** 인용은 내용이 `\ref{eq:…}` 하나뿐인 인라인 수식입니다. 앞뒤의 공백을 빼면 `\ref{`로 시작하고, 그 중괄호를 닫는 `}`가 수식의 마지막 글자이며, 중괄호 안은 `eq:`로 시작합니다. 이것을 읽는 곳은 `core/equations/citations.ts`의 `citationOf` 하나입니다. 표시(`readCitation`), 번호 목록과 인용 안의 키(`openCitation`), 번호 고치기(`renameCitations`), 알림(`missingCitations`)이 모두 이 함수를 거치므로, 화면에 인용으로 보이는 것과 목록이 열리는 것과 번호가 고쳐지는 것이 언제나 같은 수식입니다. 다른 것이 섞인 수식의 `\ref`는 MathJax가 `???`로 그리는 것이어서 인용으로 다루지 않습니다. 닫는 중괄호가 없는 `\ref{eq:1.1`도 인용이 아닙니다. 어디까지가 번호인지 정할 수 없어서, 목록에서 고른 번호가 그 뒤의 글을 덮어쓸 수 있기 때문입니다. 쉼표로 나눌 때는 글자의 자리를 UTF-16 단위로 세어(`splitList`), 각주의 이름에 emoji 같은 글자가 있어도 자르는 자리가 어긋나지 않습니다.

**그리는 자리.** Obsidian은 모든 수식을 `MathJax.tex2chtml`로 그리고, 플러그인은 표시 기능(8장) 때문에 이미 그 함수 앞에 서 있습니다(`obsidian/mathjax.ts`). 인라인 수식이 인용이면 MathJax에 넘기지 않고, 글자가 든 `span`을 대신 돌려줍니다. Obsidian은 그것을 수식의 자리에 그대로 넣습니다. 그래서 인용은 Obsidian이 인라인 수식을 그리는 모든 곳(읽기 모드, Live Preview, 인용문, callout, 표)에서 따로 손대지 않아도 보이고, 커서가 들어가면 원문이 보이는 것 같은 동작도 인라인 수식과 같습니다. Equation Citator는 편집기에는 장식을, 읽기 모드에는 그려진 `???`를 찾아 바꾸는 처리를 따로 두었는데, 이 방식에는 둘 다 필요 없습니다.

**모양.** `span` 안은 보통 글자이고 상자도 여백도 없습니다. 글꼴은 물려받고, CSS는 색과 "번호 안에서 줄을 바꾸지 않기" 두 가지뿐입니다(`styles.css`). 번호 하나(또는 범위 하나)마다 안쪽 `span`으로 감싸서 그 안에서만 줄바꿈을 막으므로, 쉼표 뒤에서는 줄이 바뀝니다. 설정의 색은 `main.ts`가 넣는 style에 규칙으로 들어갑니다.

**글 만들기.** `core/equations/citations.ts`의 `readCitation`이 번호의 목록을 내고(범위는 풀어서), `citationPieces`가 보여 줄 조각을 만듭니다. 이어지는 번호가 셋 이상이면 범위 하나로, 노트에 없는 번호는 `???`로 냅니다.

**없는 번호.** 수식을 그리는 순간에는 그 수식이 어느 노트의 것인지 알 수 없습니다. 그래서 먼저 모든 번호가 있다고 보고 그린 뒤, 노트를 아는 곳에서 고칩니다(`obsidian/equations/citations.ts`의 `CitationMarks`). 인용의 `span`은 자기 번호를 속성(`data-numbers`)으로 갖고 있어서 다시 그릴 수 있습니다.

| 곳 | 누가 | 노트의 번호를 얻는 곳 |
|---|---|---|
| 읽기 모드, Live Preview가 Markdown으로 그리는 callout과 표, 끼워 넣은 노트 | Markdown post processor | 그 조각이 속한 노트(`sourcePath`)의 글. 열려 있으면 탭의 글, 아니면 파일(`readNoteNow`) |
| Live Preview의 줄에 있는 인용 | 편집기 extension. 화면이 바뀔 때마다 다음 그리기 직전에 한 번 | 편집기의 글 |
| 노트가 다른 곳에서 바뀐 뒤 | `metadataCache`의 `changed` | 바뀐 글 |

끼워 넣은 노트(`![[노트]]`)의 인용은 그 노트의 번호로 판단해야 하므로, post processor가 인용마다 노트의 경로를 기억해 두고 편집기 extension은 다른 노트의 인용을 건드리지 않습니다. 노트의 번호는 `noteLabels`가 12장의 `note.ts`와 `tags.ts`로 읽습니다. 수식의 글은 번호 목록의 `candidates`와 같은 함수(`formulaTex`)로 꺼내므로, 있다고 보는 번호와 목록에 나오는 번호가 같습니다.

**알림.** `Autonumber equations`는 변경을 적용한 뒤의 글에서 `missingCitations`로 수식이 없는 인용의 줄을 찾아 알림에 더합니다.

**다른 노트의 번호.** `readCitation`은 `b^{2.1.3}`을 `b^2.1.3`이라는 번호 하나로 냅니다(`NOTE_MARK`, `splitNumber`). 각주의 이름이 번호의 일부이므로 범위 묶기와 없는 번호 찾기는 그대로 동작하고, 한 범위가 두 노트에 걸치지 않습니다. `citationPieces`는 조각마다 `isOther`를 내고, 그 조각의 span에 class `latex-toolkit-other`가 붙습니다. 색은 `citationCss`가 만드는 규칙이며 설정이 비어 있으면 `OTHER_DEFAULT`(`green`, 팔레트에 그 이름이 있으면 팔레트의 색)입니다. 번호가 있는지는 `CitationMarks.known`이 답합니다. 노트의 글에서 노트를 가리키는 각주(`noteFootnotes`: 내용이 노트 링크 하나뿐인 `[^이름]:` 줄)를 읽고, `metadataCache.getFirstLinkpathDest`로 파일을 찾고, 그 파일의 번호(`noteLabels`)를 `others`에 기억합니다. 아직 읽지 않은 노트의 번호는 있는 것으로 보고, 읽은 뒤 `fillAll`이 그려진 인용을 모두 다시 채웁니다. `metadataCache`의 `changed`(노트의 내용)와 `resolved`(링크가 가리키는 곳)에서도 `fillAll`을 부릅니다.

## 14. 번호 자동 완성

인용 안에서 번호를 고르는 목록입니다. 동작은 [features.md](features.md) 15장에 있습니다.

| 층 | 파일 | 하는 일 |
|---|---|---|
| core | `equations/candidates.ts` | 노트의 글에서 번호마다 "번호, `\tag`를 뺀 수식, 가리키는 행"을 냅니다(`candidates`). 친 글자와 이미 적은 번호로 거릅니다(`matching`). |
| core | `equations/citations.ts`의 `openCitation` | 인라인 수식의 내용과 그 안의 커서 자리를 받습니다. 수식이 인용(13장)이고 커서가 번호를 적는 곳에 있으면, 커서가 있는 번호의 범위와 커서 앞에 친 글자, 인용의 다른 번호를 냅니다. 번호는 맨 바깥의 쉼표와 쉼표 사이에서 앞뒤 공백을 뺀 것이므로, 범위는 인용의 중괄호를 벗어나지 않습니다. |
| core | `equations/tags.ts`의 `placeTags` | 수식에서 `\tag`를 빼고, 각 `\tag`가 몇 번째 행의 것인지 냅니다. 행을 나누는 방법은 번호 매기기(12장)와 같은 함수를 씁니다. |
| editor | `equations/citation.ts` | 커서가 있는 인라인 수식의 내용을 `openCitation`에 넘겨 커서가 인용 안에 있는지 보고(`citationAt`), 그 안의 `,`와 Space를 처리합니다(`typeInCitation`). `, ` 뒤의 Backspace는 둘을 함께 지웁니다(`eraseInCitation`). `keys.ts`가 글자와 Backspace마다 가장 먼저 묻습니다. |
| obsidian | `equations/completion.ts` | Obsidian의 `EditorSuggest`입니다. 목록을 열지 정하고, 항목을 그리고, 고른 번호를 넣습니다. |

**다른 노트의 수식.** `candidates.ts`의 `askedFootnotes`가 친 글자에서 어느 각주를 묻는지 정합니다(`^` 앞은 이름 전체, `^`가 없으면 글자로 시작할 때만 이름의 앞부분). `completion.ts`는 그 각주의 링크를 `metadataCache.getFirstLinkpathDest`로 파일로 바꾸고, `readNoteFile`로 읽어 `candidates`를 냅니다. 읽은 결과는 경로와 파일의 `stat.mtime`으로 기억하며, 모두 기억에 있으면 `getSuggestions`는 배열을, 아니면 `Promise`를 돌려줍니다. `matchingOther`가 `^` 뒤의 글자로 거르고 항목에 `from`(각주, 노트의 제목)을 붙입니다. `writtenNumber`가 고른 항목을 `b^{2.1.3}`으로 적습니다. `openCitation`의 `others`는 다른 노트의 번호를 `b^2.1.3` 꼴로 내므로 이미 적은 번호가 목록에서 빠집니다. 그린 항목은 "노트의 제목, 번호, 수식"으로 기억하고, 노트를 다시 읽을 때 없어진 것을 버립니다.

**목록을 여는 때.** Obsidian은 글이 바뀔 때마다 `onTrigger`를 부릅니다. 여기서 `citationAt`이 번호를 찾으면 목록이 열립니다. 번호를 고르면 글이 바뀌므로 목록이 곧바로 다시 열리게 되는데, 고른 자리(줄, 칸, 그 줄의 글)를 기억해 두고 그 상태 그대로인 동안에는 열지 않습니다. 무엇이든 다시 치면 기억은 지워집니다.

**키.** `EditorSuggest`는 ↑, ↓, Enter, Esc만 가져갑니다. Tab은 등록하지 않았으므로 편집기로 가서, 평소의 Tab(칸 이동, 인용 밖으로 나가기)이 됩니다. 커서가 인용을 벗어나면 목록은 닫힙니다.

**그리기.** 항목의 번호와 수식은 Obsidian의 `renderMath`로 그립니다. 이 함수는 `MathJax.tex2chtml`을 거치므로 표시 기능(8장)이 목록의 수식에도 적용됩니다. Obsidian은 키를 누를 때마다 목록을 새로 만드는데, 수식을 그리는 데 시간이 걸리므로(긴 수식 30개에 0.5초까지 재었습니다) 그린 것을 번호와 수식으로 기억해 두고 다시 씁니다. 노트의 글이 바뀌어 없어진 항목은 버리고, 설정이 바뀌면 모두 버립니다. MathJax가 글꼴의 일부를 아직 불러오는 중이라 그리지 못하면 그 항목은 수식의 원문을 보이고, 기억하지 않습니다.

**행 흐리게 하기.** MathJax가 그린 결과에서 바깥 표의 행(`mjx-mtr`)을 찾아, 번호가 가리키는 행이 아닌 것에 class(`latex-toolkit-dim`)를 답니다. 찾은 행의 수가 `placeTags`가 센 수와 다르면 아무것도 흐리게 하지 않습니다.

**크기.** 설정 List Width와 List Height는 `main.ts`가 넣는 style의 규칙 하나가 됩니다(`candidates.ts`의 `listCss`). 대상은 항목을 담은 Obsidian의 목록 창(`.suggestion-container:has(.latex-toolkit-suggestion)`)이므로, 다른 목록(링크, 태그)에는 닿지 않습니다. 너비를 비워 두면 Obsidian이 정한 너비의 한도를 없애 수식에 맞는 너비가 되게 하고, 숫자가 있으면 그 너비로 고정합니다. 넘치는 수식은 항목 안에서 가로로 스크롤됩니다(`styles.css`).

**확인하지 못한 것.** Obsidian의 목록 창은 플러그인 밖에서 돌릴 수 없어, 시험 도구는 "글이 바뀔 때마다 묻고, 열려 있으면 커서가 움직일 때도 묻고, ↑ ↓ Enter Esc만 가져간다"고 가정한 흉내로 확인했습니다. 크기는 Obsidian이 목록 창의 크기를 `.suggestion-container`의 `max-width`와 `max-height`로 정한다고 가정했습니다.

## 15. 인용 미리보기와 이동

인용 위에 마우스를 올리면 뜨는 창, 그 창에서의 이동, 돌아가기 버튼입니다. 동작은 [features.md](features.md) 16장에 있습니다.

| 층 | 파일 | 하는 일 |
|---|---|---|
| core | `equations/candidates.ts` | `Candidate`에 수식이 시작하는 줄(`line`)이 있습니다. `cited`는 인용의 번호들에서 그 수식들을 인용의 순서로 냅니다. 수식이 없는 번호와 두 번 적은 번호는 뺍니다. |
| obsidian | `equations/entry.ts` | 항목 하나(번호와 수식, 흐린 행)를 그립니다. 번호를 고르는 목록과 미리보기가 같이 씁니다. |
| obsidian | `equations/citations.ts` | 인용이 속한 노트와 그 글(`noteOf`), 인용이 있는 탭(`viewOf`)을 알려 줍니다. 포함된 노트의 인용은 그려질 때 적어 둔 경로로 구분합니다. |
| obsidian | `equations/preview.ts` | 마우스를 따라 창을 열고 닫고, 클릭하면 이동하고, 버튼을 관리합니다. |

**창.** Obsidian의 hover 창을 쓰지 않고 직접 만든 요소입니다. `document`의 `mouseover`와 `mouseout`으로 인용(`.latex-toolkit-citation[data-numbers]`)에 들어오고 나가는 것을 봅니다. 들어오면 0.3초 뒤에 열고, 인용과 창을 모두 벗어나면 0.15초 뒤에 닫습니다. 이 여유로 마우스가 인용과 창 사이의 틈을 건넙니다. `mousedown`, `keydown`, `scroll`은 capture 단계에서 받아 창 밖의 것이면 닫습니다. 창은 `document.body`에 `position: fixed`로 놓고, MathJax가 수식의 크기를 정한 뒤(`finishRenderMath`)에 자리를 잡아 보이게 합니다. 아래와 위 중 들어가는 쪽에 두고, 어느 쪽에도 들어가지 않으면 넓은 쪽의 높이로 잘라 창 안에서 스크롤되게 합니다.

**이동.** 두 단계입니다. 먼저 수식의 줄로 스크롤해 Obsidian이 그 수식을 그리게 합니다. 편집 모드에서는 `editor.scrollIntoView(range, true)`로 줄을 가운데에, 읽기 모드에서는 `view.currentMode.applyScroll(line)`으로 줄을 맨 위에 둡니다. 그다음 그려진 수식을 찾아, 노트를 스크롤하는 요소(편집기의 `.cm-scroller`, 읽기 화면)의 `scrollTop`을 고쳐 수식의 가운데가 화면의 가운데에 오게 합니다. 화면보다 높은 수식은 위에서 2/3 지점을 가운데에 둡니다. 요소의 `scrollIntoView`는 Obsidian의 바깥 틀까지 움직일 수 있어 쓰지 않습니다. 그려진 수식은 번호로 찾습니다. MathJax 연결(`obsidian/mathjax.ts`)이 별행 수식을 그릴 때마다 그 `\tag`의 번호들을 그려진 요소의 `data-tags`에 적어 둡니다(`markFormula`). Obsidian이 스크롤한 뒤에 수식을 그리는 경우가 있어 두 frame을 기다린 뒤 최대 1초 동안 찾고, 찾으면 0.1초 뒤에 한 번 더 가운데로 맞춥니다. 같은 번호의 요소가 여럿이면 첫 스크롤이 놓은 자리에 가장 가까운 것을 고릅니다. 강조는 그 요소에 class `latex-toolkit-flash`를 잠깐 붙이는 CSS animation입니다. 색은 그 요소의 변수 `--latex-toolkit-flash-color`이고, `main.ts`가 넣는 style의 규칙(`core/equations/citations.ts`의 `flashCss`)이 설정 Highlight Color를 `color-mix`로 40%만 남긴 색으로 정합니다. 설정이 비어 있으면 `FLASH_DEFAULT`(`khaki`)입니다. Obsidian의 `--text-highlight-bg`는 쓰지 않습니다. 테마에 따라 `body`에서 비어 있어 설정 화면의 색 상자가 읽을 수 없었기 때문입니다. 변수를 요소에 두는 것은 팔레트의 색 이름이 만드는 `--latex-toolkit-이름` 변수와 겹치지 않게 하기 위해서입니다. 되돌아갈 자리는 `getScroll()`로 기억하고 `applyScroll`로 되돌립니다. 커서는 옮기지 않습니다. 이동할 수 있는 것은 인용이 있는 탭의 노트가 인용이 속한 노트와 같을 때뿐입니다.

**다른 노트의 수식.** `show`는 인용의 번호에서 각주를 모으고(`citedFootnotes`), 노트의 글에서 각주의 링크를 읽어(`footnoteLinks`) `metadataCache.getFirstLinkpathDest`로 파일을 찾은 뒤 `readNoteFile`로 읽습니다. `cited`가 이 노트의 수식과 다른 노트의 수식을 인용의 순서로 내고, 다른 노트의 것에는 `from`이 붙습니다. 클릭하면 `jumpToNote`가 `leaf.openFile(file, { state: { mode: 'preview' }, eState: { scroll: line } })`로 같은 탭에 읽기 모드로 열고(Ctrl 또는 Cmd를 누르고 있으면 `workspace.getLeaf('tab')`의 새 탭), 열린 `leaf.view`에서 위의 이동을 그대로 합니다. 방금 연 노트는 그리는 데 더 걸리므로 수식을 찾는 횟수를 두 배로 둡니다. 같은 탭의 버튼은 `leaf.openFile(원래 파일, { state: { mode: 원래 모드 }, eState: { scroll } })` 뒤에 `applyScroll`을 한 번 더 부르고, 새 탭의 버튼은 `workspace.setActiveLeaf(원래 leaf, { focus: true })`를 부릅니다. 미리보기를 닫는 `keydown`은 Ctrl, Meta, Shift, Alt만 누른 것을 넘깁니다.

**보이는 수식만.** 탭은 보이지 않는 다른 모드가 그린 것도 DOM에 갖고 있습니다. 읽기 모드로 연 노트의 수식을 숨은 편집기도 그리므로, `drawnFormula`는 화면에 있는 것(`getClientRects()`가 비어 있지 않은 것)만 고릅니다. 숨은 쪽을 고르면 강조가 보이지 않다가, 편집 모드로 바꾸는 순간에야 켜집니다. 강조한 수식이 0.1초 뒤에 화면에 없으면 다시 찾습니다.

**버튼.** 탭의 `contentEl`에 넣은 `button` 하나입니다. 이동하기 직전의 `getScroll()` 값을 기억했다가 클릭하면 `applyScroll`로 되돌립니다. Esc 키(`window`의 `keydown`, capture), `editor-change`(그 탭), `active-leaf-change`(다른 노트의 탭), `file-open`(그 탭의 노트가 바뀜)에서 없앱니다. 창과 버튼은 `mousedown`의 기본 동작을 막아 편집기가 포커스를 잃지 않게 합니다.

**확인하는 방법.** 시험 도구(`test-tools/toolkit/preview/pre.cjs`)는 편집기 탭과 읽기 화면 탭의 흉내에 진짜 마우스를 움직여 확인합니다. 다른 노트로의 이동(`preo.cjs`)은 `leaf.openFile`과 `getLeaf`를 흉내 낸 것입니다. Obsidian이 노트를 여는 방식(모드, 스크롤, 그리는 때)은 흉내가 보장하지 못하므로, 이 부분을 고치면 Obsidian에서 확인합니다.

## 16. caption 정리

명령 `Format captions`는 `Autonumber equations`와 같은 구조입니다. 노트 전체의 글을 받아 "고칠 곳의 목록"을 내는 함수 하나(`core/text/captions.ts`의 `formatCaptions`)를 부르고, `obsidian/captions.ts`가 그 목록을 편집기에 한 번에 넣거나(읽기 모드에서는 파일에 적고) 알림을 띄웁니다. 동작은 [features.md](features.md) 18장에 있습니다.

- **가린 글.** `<span>`, `<br>`, 번호는 원래 글이 아니라 가린 글에서 찾습니다. `core/text/spans.ts`의 `masked`가 수식(인라인과 별행), 인라인 코드, 노트 링크를 같은 길이의 글자로 가리고, 명령은 여기에 코드 블록과 properties의 줄을 공백으로 더 가립니다(`withoutCode`). 무엇이 인라인 수식이고 코드인지는 수식 번호와 같은 곳에서 읽고(12장의 "한 줄 읽기"), 별행 수식과 코드 블록도 수식 번호가 읽는 것(`readNote`, `fenceAt`, `propertiesEnd`)을 그대로 씁니다. 찾은 자리는 길이가 같으므로 원래 글에 그대로 씁니다. 그래서 가린 곳에 적힌 것은 읽지도 고치지도 않습니다.
- **찾기.** 가린 글에서 `<span …>`을 차례로 보고, class가 `exceptions.BR`이나 `exceptions.ITEM`에 있는 것만 다룹니다. 닫는 `</span>`은 같은 문단 안에서 찾고, 안에 든 다른 `<span>`의 짝은 세어서 건너뜁니다. 문단은 공백과 callout 표시만 있는 줄에서 끝납니다. 코드 블록의 줄은 공백으로 가렸으므로 문단은 거기서도 끝나고, caption이 코드 블록으로 이어지면 닫히지 않은 것이 됩니다.
- **고치기.** caption 하나의 내용 전체를 새로 만들어, 원래와 다를 때만 변경 하나로 냅니다. 그래서 변경의 수가 고친 caption의 수입니다. 앞뒤의 공백과 줄바꿈을 떼고, `BR`이면 `<br>` 옆의 공백을 지우고, `ITEM`이면 번호를 다시 매기고 항목마다 마침표를 넣은 다음, 줄바꿈과 줄 앞의 표시(`nextLineStart`)를 붙여 `</span>`이 새 줄에 오게 합니다. 앞 caption이 닫히는 줄에서 열린 caption은 그 caption이 쓴 표시를 이어 씁니다. 그 줄이 무엇으로 시작하는지는 앞 caption이 이미 정했기 때문입니다.
- **번호.** 번호는 항목을 여는 것입니다. `labelsOf`가 `(a).` 모양의 후보 가운데, 뒤에 글이 이어지거나 줄 맨 앞에 있는 것만 번호로 냅니다. 문장을 끝내는 `(b).`가 번호로 읽히면 그 문장에 마침표가 하나 더 붙고 뒤의 번호가 밀리므로, "모양"이 아니라 "하는 일"로 번호를 정했습니다. Enter가 다음 번호를 정할 때(`nextLabel`)도 `labelsOf`를 씁니다.
- **글이 아닌 것.** 공백, 줄 끝과 그 뒤의 callout 표시, `<br>`는 항목의 글이 아닙니다(`NO_TEXT`). 이 한 가지를 두 곳에서 씁니다. 번호 뒤에 글이 있는지 볼 때 지우고, 마침표를 넣을 때 항목 끝에서 떼어 그 앞에 넣습니다. 둘이 같아야 "글이 없는 번호"와 "마침표를 넣을 글이 없는 항목"이 어긋나지 않습니다.
- **마침표가 번호를 만들지 않게.** 줄에 혼자 있는 `(b)` 뒤에는 마침표를 넣지 않습니다. 넣으면 줄 맨 앞의 번호가 되어, 다시 실행했을 때 결과가 달라집니다. 별행 수식으로 끝나는 항목에도 넣지 않습니다.
- **줄 맨 앞.** 줄의 시작과 그 자리 사이에 공백과 callout 표시뿐인지는 `startsLine` 하나가 답합니다. 번호가 줄 맨 앞에 있는지 볼 때와, `<br>` 앞의 공백이 줄의 들여쓰기인지 볼 때 씁니다.
- **한 줄이어야 하는 곳.** 여는 `<span>`의 줄이 표의 행, 제목, callout의 제목 줄(`core/tex/lines.ts`의 `isCalloutTitle`)이면 그 caption은 건너뜁니다.
- **Enter와의 관계.** 무엇이 caption인지는 Enter와 이 명령이 한 곳(`core/text/spans.ts`)에서 읽습니다. `<span>`을 찾는 식, class로 종류를 정하는 함수(`captionKind`), 가리는 함수(`masked`), 번호를 읽는 함수(`labelsOf`)가 모두 거기에 있습니다. 그래서 한쪽이 caption이나 번호로 본 것을 다른 쪽이 달리 보지 않습니다. Enter는 커서 앞에서 열려 있는 caption과 그 안의 마지막 번호만 보고, 이 명령은 닫힌 caption 전체를 봅니다.

**확인하는 방법.** 노트를 고치는 명령이므로 맞는 예보다 틀린 예로 확인합니다. 시험 도구(`test-tools/toolkit/audit/captions/`)는 callout, 목록, 각주, 표, 코드 블록 안팎에 caption을 무작위로 놓은 노트를 만들어 다음을 봅니다. 다시 실행하면 바뀌는 것이 없다. 공백, 마침표, 번호 말고는 바뀐 글자가 없다. 수식과 코드는 그대로다. 마침표가 글과 떨어져 있지 않다. 문단 하나에 들어 있던 caption은 실행 뒤에도 문단 하나에 들어 있고 노트의 블록 구성이 같다. 마지막 것은 Markdown 해석기(markdown-it)가 읽은 블록으로 비교합니다.
