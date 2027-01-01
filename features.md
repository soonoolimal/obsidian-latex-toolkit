# 작동 설명

LaTeX Toolkit이 무엇을 하는지를, 누르는 키와 그 결과로 적은 문서입니다.

- 표의 결과는 모두 플러그인을 실제로 돌려서 얻은 것입니다. 기본 설정과 repo의 `snippets.js`가 기준입니다.
- `‸`는 커서이고, `«x»`는 선택된 글자입니다.
- "치는 것"과 "누르는 키"에서 `alpha`처럼 코드 글꼴로 적은 것은 그대로 치는 글자이고, Tab, Space, Shift+Enter처럼 적은 것은 키입니다.
- 따로 말하지 않으면 별행 수식(`$$`) 안에서 친 것이고, 표에는 `$$` 사이의 내용만 적습니다. 커서가 수식 밖으로 나간 결과에는 `$$`까지 적습니다.
- 왜 그렇게 적는지는 [editing-rules.md](editing-rules.md)에, 어떻게 구현했는지는 [plugin-design.md](plugin-design.md)에 있습니다.

## 1. 기능 목록

| 기능 | 하는 일 | 자세한 내용 |
|---|---|---|
| 이름 읽기 | 수식에서 이름을 치면 명령어가 됩니다. 백슬래시는 치지 않습니다. | 2.1, 2.2 |
| 첨자, 글꼴, 악센트 | 앞이나 뒤의 기호 하나에 붙습니다. | 2.3, 2.4 |
| 틀과 칸 | 채울 칸이 있는 틀을 넣고, Tab으로 칸을 옮겨 다닙니다. | 2.5 |
| 공백 | 필요한 곳에만 공백을 넣고, 필요 없는 공백은 지웁니다. | 2.6 |
| 괄호 | 짝을 맞추고, 내용에 맞춰 크기를 정하고, 색으로 구분합니다. | 3장 |
| 환경과 키 | 환경을 열고, Shift+Enter와 Tab으로 행과 칸을 옮깁니다. | 4장 |
| LaTeX Convention | `cases`의 쉼표와, 조건과 설명의 앞부분을 넣습니다. 윗줄에 딸린 행은 두 행의 `&`를 맞추고, 명제를 잇는 기호는 열 앞에 겁니다. | 5장 |
| 본문 | 본문에서 `mk`, `dm` 등의 이름이 동작합니다. | 6장 |
| 선택하고 감싸기 | 글을 선택하고 키 하나를 누르면 감쌉니다. | 7장 |
| 표시 기능 | 노트는 그대로 두고, 줄 간격, 설명의 크기, 색, 별행 수식의 크기를 화면에서만 바꿉니다. | 8장 |
| 수식 번호 | 명령 하나로 노트의 수식에 번호를 매기고, `\tag`의 자리와 인용을 맞춥니다. | 9장 |
| 인용 표시 | `$\ref{eq:1.1}$`을 `Eq. 1.1`로 보여 주고, 수식이 없는 번호는 `???`로 알립니다. | 10장 |
| 번호 자동 완성 | 인용 안에서 번호를 치면 노트의 수식이 목록으로 나오고, 골라서 넣습니다. | 11장 |
| 인용 미리보기와 이동 | 인용 위에 마우스를 올리면 인용한 수식이 작은 창에 뜨고, 수식을 클릭하면 그 수식으로 이동합니다. 이동한 뒤에는 돌아가는 버튼이 있습니다. | 12장 |
| 다른 노트의 수식 | 각주로 가리킨 다른 노트의 수식을 `$\ref{eq:b^{2.1.3}}$`처럼 인용합니다. 표시, 번호 자동 완성, 미리보기와 이동이 그 노트의 수식에도 동작합니다. | 13장 |
| caption | caption 안에서는 Enter가 `<br>`을 넣거나 새 줄을 다음 번호로 시작합니다. 명령 하나로 노트의 caption을 칠 때 나오는 모양으로 맞춥니다. | 14장 |
| 설정 | | 15장 |
| `snippets.js` | 이름과 결과의 목록입니다. 고치면 바로 반영됩니다. | 16장 |
| `custom.css` | `custom`에 있는 이름의 모양입니다. 고치면 바로 반영됩니다. | 16.5 |

Latex Suite의 기능 중 가져오지 않은 것: `/` 자동 분수(분수는 `frac`, `div`로 입력), 수식 박스와 선택 명령, conceal, 수식 미리보기 popup, Vim, IME 전용 모드, debug, 중국어 UI. Excalidraw 지원은 이후에 구현합니다.

## 2. 수식에서 치기

### 2.1 이름과 약어

`snippets.js`에 있는 이름을 치면 명령어가 됩니다. 인라인 수식과 별행 수식에서 똑같이 동작합니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `alpha` | `\alpha‸` | 이름 |
| `eps` | `\epsilon‸` | 약어 |
| `RR` | `\mathbb{R}‸` |  |
| `a->b` | `a\rightarrow b‸` |  |
| `a,...,b` | `a,\dots,b‸` |  |
| `50%` | `50\%‸` | 수식에서 `%`는 주석을 시작하는 글자입니다(4.7). 퍼센트 기호가 보이려면 `\%`여야 하므로, `%`를 치면 `\%`가 됩니다. |
| `x\|y` | `x\mid y‸` |  |
| `xalpha` | `x\alpha‸` | 글자에 붙여 쳐도 됩니다. |
| `alphax` | `\alpha x‸` | 명령어 뒤의 글자는 한 칸 띄웁니다(2.6). |
| `2pi` | `2\pi‸` |  |
| `xleqy` | `x\leq y‸` |  |
| `xinnRR` | `x\in\mathbb{R}‸` | `inn`은 `\in`입니다([editing-rules.md](editing-rules.md) 2.5). |

이어서 친 글자는 **가장 적은 수의 조각**으로 끊어 읽습니다([editing-rules.md](editing-rules.md) 2.2). 글자를 칠 때마다 처음부터 다시 읽으므로, 도중에 나온 결과는 다음 글자에 따라 바뀝니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `exi` | `e\xi‸` | 도중의 모습 |
| `exis` | `e\xi s‸` |  |
| `exists` | `\exists‸` | 다 치면 한 조각 |
| `cdotsum` | `\cdot\sum‸` | `\cdots`, `u`, `m`이 아니라 두 조각 |
| `xinv` | `x^{-1}‸` | `\xi`, `n`, `v`가 아니라 두 조각 |
| `colon` | `:‸` |  |
| `coloneqq` | `\coloneqq‸` | `colon`에 이어서 치면 다른 이름 |

- 공백을 치면 이어 읽기가 끝납니다. 예: `sin` Space `n` → `\sin n`
- 커서를 옮기거나 다른 곳을 고쳐도 끝납니다. 돌아와서 다시 치면, 커서 바로 앞에 있는 글자부터 다시 읽습니다. 이미 있던 글자는 새로 친 글자와 합쳐 이름이 될 때만 바꿉니다.

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `alph‸` | `a` | `\alpha‸` | 합쳐서 이름이 됩니다. |
| `xi‸` | `nn` | `x\in‸` |  |
| `xi‸` | `j` | `xij‸` | `xi`는 그대로 둡니다. |
| `\xi‸` | `i` | `\xi i‸` | 이미 명령어인 것은 다시 읽지 않습니다. |

바꾸지 않는 것:

- **`\`를 직접 쳐서 쓴 명령어.** `\left`, `\right`, `\middle`, `\big` 계열은 바로 뒤의 괄호까지 명령어로 봅니다. 예: `\left|x\right|`를 그대로 치면 `|`가 `\mid`가 되지 않습니다.
- **명령어 이름의 한가운데.** 커서의 바로 앞이 `\`로 시작한 이름이고 바로 뒤가 글자이면, 그 이름을 손으로 고치는 중이므로 친 글자를 그대로 넣습니다.
- **글자를 적는 자리.** 아래 명령어의 중괄호 안에서는 이름이 친 대로 남습니다. 글을 적는 자리에서 `%`만은 `\%`가 됩니다(4.7).
  - 글: `\text`, `\textrm`, `\textup`, `\textit`, `\textbf`, `\textsf`, `\texttt`, `\textnormal`, `\mbox`, `\hbox`, `\fbox`
  - 이름: `\tag`, `\label`, `\ref`, `\eqref`, `\operatorname`, `\color`, `\unicode`, `\require`, `\begin`, `\end`
  - 첫 칸만 이름인 것: `\textcolor`, `\class`, `\cssId`, `\style`, `\href`의 첫 칸. `\colorbox`는 색과 글, `\fcolorbox`는 색 둘과 글입니다.
  - `array`의 열 지정(`{cc}`)과 `alignat`의 개수
- **`env` 묶음의 이름**(`ali`, `teq`, `where` 등)은 인라인 수식에서 동작하지 않습니다. 행렬(`mat` 등)만 인라인에서도 동작합니다.

| 처음 | 누르는 키 | 결과 |
|---|---|---|
| `\text{‸}` | `alpha` | `\text{alpha‸}` |
| `\text{‸}` | `50%` Space `of` | `\text{50\% of‸}` |
| `\tag{‸}` | `alpha` | `\tag{alpha‸}` |
| `\textcolor{red}{‸}` | `alpha` | `\textcolor{red}{\alpha‸}` |
| `\al‸ha` | `p` | `\alp‸ha` |

- 한글처럼 조합해서 입력하는 글자를 치는 동안에는 동작하지 않습니다.
- 커서가 여러 개면 커서마다 따로 읽습니다. 수식 안의 커서에서는 이름이 그 수식에 맞게 바뀌고, 본문에 있는 커서에는 친 글자가 그대로 들어갑니다.

### 2.2 되돌리기

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `alpha` Backspace | `alph‸` | Backspace는 마지막에 친 글자 하나를 되돌립니다. |
| `frac` Backspace | `fra‸` |  |
| `alpha+pi` Ctrl+Z | `\alpha+pi‸` | Ctrl+Z는 마지막 변환 하나를 친 글자로 되돌립니다. |
| `xi` Ctrl+Z `j` | `xij‸` | 되돌린 글자는 이어서 쳐도 다시 바꾸지 않습니다. |
| `frac` Ctrl+Z | `frac‸` |  |
| `setminus` Ctrl+Z | `setminus‸` |  |
| `alpha+pi` Ctrl+Z Ctrl+Z | `‸` | 한 번 더 누르면 이어서 친 글자가 모두 지워집니다. |

- Backspace가 친 글자를 되돌리는 것은 이어서 치는 동안뿐입니다. 커서를 옮긴 뒤에는 화면의 글자 하나를 지웁니다. 예: `\alpha‸`에서 Backspace → `\alph‸`
- 도중의 모습(`e\xi st`)은 실행 취소 기록에 남지 않습니다.

### 2.3 첨자

첨자는 앞에 있는 **기호 하나**에 붙고, 항상 중괄호로 씁니다([editing-rules.md](editing-rules.md) 2.4).

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `x_` | `x_{‸}` | `,,`도 같습니다. |
| `x^` | `x^{‸}` | `--`도 같습니다. |
| `xii` | `x_{i}‸` | 두 번 치는 첨자: `gg`, `ii`, `jj`, `kk`, `nn`, `tt` |
| `xtt` | `x_{t}‸` |  |
| `x1` | `x_{1}‸` | 기호 뒤의 숫자 한 자리 |
| `alpha1` | `\alpha_{1}‸` |  |
| `ax1` | `ax_{1}‸` |  |
| `x12` | `x_{1}2‸` | 둘째 숫자는 첨자가 아닙니다. |
| `x_12` | `x_{12‸}` | 두 자리 첨자는 `_`로 엽니다. |
| `xstar` | `x^{*}‸` | `**`도 같습니다. |
| `Atop` | `A^{\top}‸` | `trans`도 같습니다. |
| `Ainv` | `A^{-1}‸` |  |

붙는 곳:

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `hatxii` | `\hat{x}_{i}‸` | 글꼴이나 악센트를 씌운 글자도 기호 하나입니다. |
| `bfx1` | `\mathbf{x}_{1}‸` |  |
| `x'ii` | `x'_{i}‸` | 프라임도 같은 기호에 속합니다. |
| `(AB)top` | `(AB)^{\top}‸` | 첨자 약어는 괄호, 함수, 큰 연산자에도 붙습니다. |
| `logii` | `\log_{i}‸` |  |
| `sumii` | `\sum_{i}‸` |  |
| `(x)1` | `(x)1‸` | 숫자는 글자 뒤에서만 첨자가 됩니다. |
| `log2` | `\log2‸` |  |
| `=ii` | `=ii‸` | 붙을 기호가 없으면 친 대로 둡니다. |

첨자가 이미 있을 때:

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `xiitt` | `x_{it}‸` | 있는 첨자에 합칩니다. |
| `wstartop` | `w^{*\top}‸` |  |
| `x1_` | `x_{1‸}` | 있는 첨자 안으로 들어갑니다. |
| `xii1` | `x_{i}1‸` | 숫자는 합치지 않습니다. |
| `x_ii` | `x_{ii‸}` | 막 연 첨자 안에서는 내용만 넣습니다. |
| `A^top` | `A^{\top‸}` |  |
| `x_yii` | `x_{y_{i}‸}` |  |
| `x'iitop` | `x'^{\top}_{i}‸` | 위 첨자는 프라임 바로 뒤에 둡니다. |

이미 있던 기호에도 똑같이 붙습니다.

| 처음 | 누르는 키 | 결과 |
|---|---|---|
| `x_{i}‸` | `tt` | `x_{it}‸` |
| `\mathbb{R}‸` | `^n` | `\mathbb{R}^{n‸}` |

### 2.4 글꼴과 악센트

글꼴(`bf`, `rm`, `cal`, `bb`)과 악센트(`hat`, `bar`, `tilde`, `vec`)는 뒤에 오는 기호 하나에 씌웁니다. 이름을 치면 바로 중괄호가 열리고, 기호 하나를 치면 커서가 중괄호 밖으로 나옵니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `hat` | `\hat{‸}` |  |
| `hatx` | `\hat{x}‸` |  |
| `bfx` | `\mathbf{x}‸` |  |
| `bfalpha` | `\boldsymbol{\alpha}‸` | 그리스 문자와 기호는 `\boldsymbol`입니다([editing-rules.md](editing-rules.md) 3.2). |
| `bf1` | `\mathbf{1}‸` |  |
| `rmP` | `\mathrm{P}‸` |  |
| `calL` | `\mathcal{L}‸` |  |
| `bbR` | `\mathbb{R}‸` |  |
| `hatalpha` | `\hat{\alpha}‸` |  |
| `hatbf` | `\hat{\mathbf{‸}}` | 겹쳐 쓸 수 있습니다. |
| `hatbfx` | `\hat{\mathbf{x}}‸` |  |
| `hatx_i` | `\hat{x}_{i‸}` |  |
| `hat{` | `\hat{‸}` | 여러 기호에 씌울 때는 `{`를 칩니다. |
| `hat(` | `\hat{(‸)}` | 기호가 아닌 것은 중괄호 안에 들어갑니다. |
| `hat` Tab | `\hat{}‸` | Tab으로 빈 중괄호에서 나옵니다. |
| `hatgrad` | `\hat{\nabla}_{}‸()` | 틀의 첫 기호에 씌웁니다. |

`dd`는 미분 기호입니다. 뒤에 기호가 올 때만 동작합니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `fddx` | `f\,dx‸` |  |
| `xdd` | `xdd‸` | 기호가 올 때까지는 친 대로 둡니다. |
| `x_odd` | `x_{odd‸}` | `odd`의 `dd`는 바뀌지 않습니다. |

### 2.5 틀과 칸

채울 칸이 있는 것은 틀로 나옵니다. 커서는 첫 칸에 들어가고, Tab으로 다음 칸으로 갑니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `frac` | `\frac{‸}{}` | `div`도 같습니다. |
| `fraca` Tab `b` | `\frac{a}{b‸}` |  |
| `fraca` Tab `b` Tab | `\frac{a}{b}‸` | 마지막 칸에서 Tab을 누르면 틀 밖으로 나갑니다. |
| `fraca` Tab `b` Shift+Tab | `\frac{«a»}{b}` | Shift+Tab은 앞 칸으로 돌아가 그 내용을 선택합니다. |
| `fracxii` | `\frac{x_{i}‸}{}` | 첫 칸 안에서도 이름을 계속 읽습니다. |
| `fracsqrtx` Tab | `\frac{\sqrt{x}‸}{}` | 칸 안에서 다른 틀을 썼으면, 그 칸의 끝에서 한 번 멈춥니다. |
| `fracsqrtx` Tab Tab | `\frac{\sqrt{x}}{‸}` |  |
| `fracbfx` Tab | `\frac{\mathbf{x}}{‸}` | 글꼴은 스스로 닫히므로 멈추지 않습니다. |

- 아직 가지 않은 칸은 옅게 표시합니다.
- 커서가 틀 밖으로 나가면 그 틀의 칸은 잊습니다.
- 실행 취소로 틀이 돌아오면 칸도 함께 돌아옵니다.

기본값이 있는 칸은 그 값이 선택된 채로 열립니다. 바로 치면 바뀌고, Tab을 누르면 그대로 둡니다.

| 치는 것 | 결과 |
|---|---|
| `dint` | `\int_{‸}^{}\,dx` |
| `dint0` Tab `1` Tab `f` Tab | `\int_{0}^{1}f\,d«x»` |
| `dint0` Tab `1` Tab `f` Tab `t` | `\int_{0}^{1}f\,dt‸` |
| `dint0` Tab `1` Tab `f` Tab Tab | `\int_{0}^{1}f\,dx‸` |
| `color` | `\textcolor{«gray»}{}` |
| `colorred` Tab `alpha` | `\textcolor{red}{\alpha‸}` |

번호가 같은 칸은 커서가 여러 개 생겨 함께 채워집니다.

| 치는 것 | 결과 |
|---|---|
| `grad` | `\nabla_{}‸()` |
| `gradJ` Tab `theta` | `\nabla_{\theta‸}J(\theta‸)` |
| `gradJ` Tab `theta` Tab | `\nabla_{\theta}J(\theta)‸` |
| `env` | `\begin{‸}`<br>*(빈 줄)*<br>`\end{‸}` |
| `envalign` Tab `x` | `\begin{align}`<br>`x‸`<br>`\end{align}` |

틀은 이름이 완성되는 즉시 나옵니다. 이어서 친 글자가 더 긴 이름이 되면 틀은 물러납니다.

| 치는 것 | 결과 |
|---|---|
| `set` | `\{‸\}` |
| `setminus` | `\setminus‸` |
| `var` | `\operatorname{Var}[‸]` |
| `varphi` | `\varphi‸` |

다음 이름은 바로 뒤에서 **Tab을 누르면** 자주 쓰는 틀로 펼쳐집니다(`snippets.js`의 `expand`).

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `sum` Tab | `\sum_{«i»=1}^{N}` |  |
| `prod` Tab | `\prod_{«i»=1}^{N}` |  |
| `cap` Tab | `\bigcap_{«i»=1}^{N}` |  |
| `cup` Tab | `\bigcup_{«i»=1}^{N}` |  |
| `int` Tab | `\int‸\,dx` |  |
| `iint` Tab | `\iint‸\,dx\,dy` |  |
| `iiint` Tab | `\iiint‸\,dx\,dy\,dz` |  |
| `lim` Tab | `\lim_{«n»\to\infty}` |  |
| `exp` Tab | `\mathbb{E}_{‸}[]` |  |
| `sum` Tab `j` Tab `1` Tab `K` Tab `x` | `\sum_{j=1}^{K}x‸` |  |
| `int` Tab `f` Tab `t` | `\int f\,dt‸` |  |
| `int` Tab Tab | `\int\,d«x»` | 이미 펼친 틀에서는 다음 칸으로 갑니다. |
| `sum` Tab Ctrl+Z | `\sum‸` | 직후의 Ctrl+Z는 틀만 되돌립니다. |

위아래 첨자가 이미 붙어 있는 명령어 바로 뒤(`\sum‸_{i=1}^{n}`)에서는 펼치지 않습니다. 틀이 한 번 더 들어가 첨자가 겹치기 때문입니다.

그 밖의 틀입니다. 전체 목록은 `snippets.js`의 `math.templates`에 있습니다.

| 치는 것 | 결과 |
|---|---|
| `dfrac` | `\dfrac{‸}{}` |
| `prac` | `\frac{\partial‸}{\partial}` |
| `dprac` | `\dfrac{\partial‸}{\partial}` |
| `sqrt` | `\sqrt{‸}` |
| `fint` | `\int_{-\infty}^{\infty}‸\,dx` |
| `max` | `\max_{‸}` |
| `argmax` | `\operatorname*{argmax}_{‸}` |
| `amin` | `\operatorname*{argmin}_{‸}` |
| `PP` | `\mathrm{P}[‸]` |
| `EE` | `\mathbb{E}[‸]` |
| `cov` | `\operatorname{Cov}[‸]` |
| `kld` | `D_{\mathrm{KL}}\left[‸\;\middle\\|\;\right]` |
| `indic` | `\boldsymbol{1}[‸]` |
| `trace` | `\operatorname{tr}(‸)` |
| `pdot` | `\langle‸\rangle` |
| `abs` | `\lvert‸\rvert` |
| `norm` | `\lVert‸\rVert` |
| `plug` | `\left.‸\right\|_{=}` |
| `over` | `\overset{}{‸}` |
| `over=` Tab `(a)` Tab | `\overset{(a)}{=}‸` |
| `stack` | `\substack{‸\\}` |
| `X->` | `\xrightarrow[]{‸}` |
| `X->f` Tab | `\xrightarrow[‸]{f}` |
| `text` | `\text{‸}` |
| `small` | `{\small{‸}}` |

- `argmax`, `argmin`은 인라인 수식에서 별표 없이 `\operatorname{argmax}_{‸}`가 됩니다([editing-rules.md](editing-rules.md) 3.4).
- `text`는 `"`로도 엽니다.

### 2.6 공백

`x\alpha`처럼 붙여 쓰고, 정해진 다섯 곳에만 공백을 넣습니다([editing-rules.md](editing-rules.md) 4장). 직접 친 `&`, `\\`, `\qquad`에도 똑같이 넣습니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `alphax` | `\alpha x‸` | 명령어와 글자 사이 |
| `a,` Space Space `b` | `a,\ b‸` | 쉼표 뒤에 공백 두 칸을 치면 `\ ` |
| `mata` Tab `b` | `\begin{bmatrix}`<br>`a & b‸`<br>`\end{bmatrix}` | 행렬의 `&` 뒤 |
| `mat1` Tab `-1` | `\begin{bmatrix}`<br>`1 & -1‸`<br>`\end{bmatrix}` | 행렬에서는 연산자 뒤에 넣지 않습니다. |
| `alix&=y` | `\begin{align*}`<br>`x &= y‸`<br>`\end{align*}` | 그 밖의 환경에서는 `&`와 연산자 뒤, 그리고 `&` 앞 |
| `alixteqy` | `\begin{align*}`<br>`x &= y‸`<br>`\end{align*}` | `teq`는 `&=`입니다. |
| `alix\\` | `\begin{align*}`<br>`x \\‸`<br>`\end{align*}` | 식 뒤의 `\\` 앞 |
| `xquady` | `x \qquad y‸` | 식 뒤의 `\qquad` 앞. `quad`와 `qquad`는 둘 다 `\qquad`입니다([editing-rules.md](editing-rules.md) 3.7). |
| `\\` | `\\‸` | 앞에 식이 없으면 넣지 않습니다. |
| `(quad` | `(\qquad‸)` | 여는 괄호 바로 뒤도 앞에 식이 없는 자리입니다. `&`와 `\\`도 같습니다. |
| `a,` Space Space `)` | `a,\ )‸` | `\ `는 공백까지가 명령어이므로, 뒤에 공백을 더 넣지 않습니다. |
| `alix=y` | `\begin{align*}`<br>`x=y‸`<br>`\end{align*}` | `&`가 없는 `=`에는 넣지 않습니다. |

필요 없는 공백은 명령어가 들어갈 때 한 칸 지우고, 직접 더 띄운 공백과 필요한 공백은 지킵니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `x` Space `alpha` | `x\alpha‸` | 친 공백 한 칸을 지웁니다. |
| `x` Space Space `alpha` | `x \alpha‸` | 두 칸을 쳤으면 한 칸이 남습니다. |
| `x` Space `+` Space `y` | `x + y‸` | 명령어가 들어가지 않으면 그대로입니다. |
| `alix&=alpha` | `\begin{align*}`<br>`x &= \alpha‸`<br>`\end{align*}` | 넣은 공백은 지우지 않습니다. |

- callout의 `> ` 뒤에 있는 공백과 줄 맨 앞의 들여쓰기도 지우지 않습니다.

## 3. 괄호

### 3.1 짝

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `(` | `(‸)` | `[`, `{`도 같습니다. |
| `f(x)` | `f(x)‸` | 닫는 괄호를 치면 새로 넣지 않고 그 뒤로 넘어갑니다. |
| `set` | `\{‸\}` |  |
| `f'` | `f'‸` | `'`는 프라임이므로 하나만 들어갑니다. |

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `\left(x‸\right)` | `)` | `\left(x\right)‸` | 크기가 붙은 괄호도 넘어갑니다. |
| `\{x‸\}` | `}` | `\{x\}‸` |  |
| `x‸)` | `)` | `x)‸)` | 짝이 되는 여는 괄호가 없으면 친 대로 들어갑니다. |
| `«x+y»` | `(` | `(«x+y»)` | 선택하고 여는 괄호를 치면 Obsidian이 감쌉니다. |

### 3.2 자동 확대와 `\mid`

키가 큰 명령어를 괄호 안에 치면, 그 괄호를 `\left...\right`로 키웁니다. 키가 큰 명령어는 `\sum`, `\int`, `\frac`, `\prod`, `\bigcup`, `\bigcap`과, 이름이 이것으로 끝나는 명령어(`\dfrac`, `\iint` 등)입니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `(frac` | `\left(\frac{‸}{}\right)` |  |
| `(fraca` Tab `b` | `\left(\frac{a}{b‸}\right)` |  |
| `[int` | `\left[\int‸\right]` |  |
| `(dfrac` | `\left(\dfrac{‸}{}\right)` |  |
| `setfraca` | `\left\{\frac{a‸}{}\right\}` |  |
| `absfrac` | `\left\lvert\frac{‸}{}\right\rvert` |  |
| `pdotsum` | `\left\langle\sum‸\right\rangle` |  |
| `p(x\|fraca` Tab `b` | `p\left(x\;\middle\|\;\frac{a}{b‸}\right)` | 그 괄호의 `\mid`도 함께 키웁니다. |
| `(frac` Backspace | `(fra‸)` | 명령어가 되돌아가면 괄호도 되돌아갑니다. |
| `(frac` Ctrl+Z | `(frac‸)` |  |

- 괄호는 `()`, `[]`, `\{\}`, `\lbrack\rbrack`, `\lbrace\rbrace`, `\langle\rangle`, `\lvert\rvert`, `\lVert\rVert`, `\lfloor\rfloor`, `\lceil\rceil`, `\ulcorner\urcorner`입니다. 짝의 색(3.4), 자동 확대, Tab으로 넘어가기(4.5)가 모두 이 목록 하나를 씁니다.
- 괄호의 크기는 글자든 기호든 키를 누를 때마다 다시 정합니다. 그래서 어떤 순서로 쳤는지와 무관하고, 친 것을 Backspace로 지우면 괄호도 바로 전의 모양으로 돌아갑니다.
- `\middle|`은 양옆 간격이 없으므로 `\;`를 넣어 `\mid`와 간격을 맞춥니다.
- 지금 치고 있는 명령어를 둘러싼 괄호만 바꿉니다. 직접 `(...)`로 되돌려 둔 다른 괄호는 건드리지 않습니다.

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `\left(\frac{a}{b}‸\right)` | `\|c` | `\left(\frac{a}{b}\;\middle\|\;c‸\right)` | 이미 `\left...\right`이면 `\mid`만 바꿉니다. |
| `(x‸)` | `\|y` | `(x\mid y‸)` | 키가 큰 명령어가 없으면 `\mid`를 그대로 둡니다. |
| `\big(‸\big)` | `frac` | `\big(\frac{‸}{}\big)` | 크기를 정한 괄호는 바꾸지 않습니다. |
| `\sqrt[‸]{x}` | `frac` | `\sqrt[\frac{‸}{}]{x}` | 옵션의 `[]`는 바꾸지 않습니다. |
| `\begin{bmatrix}`<br>`(a & ‸)`<br>`\end{bmatrix}` | `frac` | `\begin{bmatrix}`<br>`(a & \frac{‸}{})`<br>`\end{bmatrix}` | 사이에 `&`나 `\\`가 있으면 바꾸지 않습니다. `\left...\right`로 쓰면 오류이기 때문입니다. |
| `\begin{align*}`<br>`(‸)`<br>`\end{align*}` | `sum&` | `\begin{align*}`<br>`(\sum &‸)`<br>`\end{align*}` | 키운 뒤에 `&`를 쳐도 같습니다. 괄호가 보통 크기로 돌아갑니다. |
| `\begin{align*}`<br>`(‸)`<br>`\end{align*}` | `sum&` Backspace | `\begin{align*}`<br>`\left(\sum‸\right)`<br>`\end{align*}` | `&`를 지우면 다시 커집니다. |
| `\begin{align*}`<br>`x \\`<br>`‸`<br>`\end{align*}` | `[frac` | `\begin{align*}`<br>`x \\`<br>`\left[\frac{‸}{}\right]`<br>`\end{align*}` | 행 맨 앞의 `[`는 괄호입니다. 윗줄 `\\`의 간격은 `\\[0.5em]`처럼 바로 붙여 쓴 길이뿐입니다(8.1). |

- 안쪽 괄호, `{}` 그룹, 환경, 첨자에 속한 `\mid`는 바꾸지 않습니다.
- 처음부터 `\left...\right`로 쓰려면 `lr(`, `lr[`, `lr{`, `lr<`, `lrabs`, `lrnorm`을 칩니다.

| 치는 것 | 결과 |
|---|---|
| `lr(` | `\left(‸\right)` |
| `lr[` | `\left[‸\right]` |
| `lr{` | `\left\{‸\right\}` |
| `lr<` | `\left\langle‸\right\rangle` |
| `lrabs` | `\left\lvert‸\right\rvert` |
| `lrnorm` | `\left\lVert‸\right\rVert` |

### 3.3 brace가 있는 괄호의 크기

`\left...\right` 안의 내용을 선택하고 `U`나 `O`로 brace를 씌우면(7장), 괄호를 알맞은 고정 크기로 바꿉니다. `\left`는 brace와 그 설명까지 덮으려 해서 지나치게 커지기 때문입니다.

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `\left(«\int x»\right)` | `U` | `\bigg(\underbrace{\int x}_{‸}\bigg)` | brace가 없었다면 `\left`가 골랐을 크기입니다. |
| `\left(«\frac{a}{b}»\right)` | `O` | `\Big(\overbrace{\frac{a}{b}}^{‸}\Big)` |  |
| `\left(«\sum_{i=1}^{N}x_{i}»\right)` | `U` | `\Bigg(\underbrace{\sum_{i=1}^{N}x_{i}}_{‸}\Bigg)` |  |
| `\left(«x+y»\right)` | `U` | `(\underbrace{x+y}_{‸})` | 보통 크기이면 보통 괄호가 됩니다. |
| `\left(a\;\middle\|\;«\int b»\right)` | `U` | `\bigg(a\biggm\|\underbrace{\int b}_{‸}\bigg)` | 안의 `\;\middle\|\;`도 같은 크기로 바꿉니다. |
| `\left[\left(«\int x»\right)\right]` | `U` | `\bigg[\bigg(\underbrace{\int x}_{‸}\bigg)\bigg]` | 여러 겹이면 모두 바꿉니다. |
| `«\left(\int x\right)»` | `U` | `\underbrace{\left(\int x\right)}_{‸}` | 괄호까지 통째로 감싸면 바꾸지 않습니다. |

- 크기는 brace를 씌우는 순간 정합니다. brace의 설명과는 무관합니다.
- 크기 값은 고정해 두지 않고 Obsidian의 MathJax로 재서 고릅니다. `\left`의 크기가 `\big` 계열의 사이에 있으면 작은 쪽을 고릅니다. 위 표는 MathJax 4.1.3의 결과입니다.
- `\middle`은 `\left...\right` 밖에서는 오류이므로 `\biggm|`이나 `\mid`로 바꿉니다. 이 둘은 간격이 자동으로 들어가므로 `\;`를 뺍니다.
- brace가 없으면 `\left...\right`를 그대로 둡니다. 위아래 범위가 있는 `\sum`만으로는 바꾸지 않습니다.
- MathJax가 크기를 재지 못할 때도 그대로 둡니다.

### 3.4 색과 강조

편집하는 수식에만 보이고, 렌더링에는 영향이 없습니다.

- 짝이 맞는 괄호는 같은 색으로 칠합니다. 안으로 들어갈수록 파랑, 분홍, 초록 순서로 바뀌고 다시 파랑으로 돌아갑니다.
- 커서를 둘러싼 가장 안쪽의 괄호 한 쌍에 배경색을 넣습니다.
- 짝이 없는 괄호는 빨간색입니다. `\left(`만 있고 `\right`가 없을 때도 같습니다. 구간 `[0,1)`은 짝이 없는 것으로 보이지만 오류는 아닙니다.
- 수식을 여닫는 `$`는 초록색입니다. 수식이 닫히지 않았으면 빨간색입니다.
- `\text{}` 안의 괄호는 글자로 보고 칠하지 않습니다.

## 4. 환경과 키

### 4.1 환경 열기

`\begin`, `\end`와 줄바꿈은 플러그인이 붙입니다. 별행 수식에서만 동작합니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `ali` | `\begin{align*}`<br>`‸`<br>`\end{align*}` |  |
| `gather` | `\begin{gather*}`<br>`‸`<br>`\end{gather*}` |  |
| `case` | `\begin{cases}`<br>`‸`<br>`\end{cases}` |  |
| `mat` | `\begin{bmatrix}`<br>`‸`<br>`\end{bmatrix}` | `bmat`도 같습니다. `pmat`, `Bmat`, `vmat`, `Vmat`도 있습니다. |
| `array` | `\begin{array}{c‸}`<br>*(빈 줄)*<br>`\end{array}` |  |
| `env` | `\begin{‸}`<br>*(빈 줄)*<br>`\end{‸}` | 이름을 직접 적습니다(2.5). |
| `teq` | `&=‸` |  |
| `tab` | `&‸` |  |
| `xtag` | `x`<br>`\tag{‸}` | `\tag`는 새 줄에서 시작합니다(9.7). |
| `xnotag` | `x`<br>`\notag‸` | `\notag`도 같습니다. |

행렬은 인라인 수식에서도 동작하고, 그때는 한 줄로 넣습니다.

| 치는 것 | 결과 |
|---|---|
| `mat` | `\begin{bmatrix}‸\end{bmatrix}` |
| `bmat1` Tab `2` Shift+Enter `3` | `\begin{bmatrix}1 & 2 \\ 3‸\end{bmatrix}` |

### 4.2 키

| 키 | 동작 |
|---|---|
| Enter | 줄바꿈만 합니다. 소스의 가독성을 위한 것이고 수식에는 영향이 없습니다. |
| Shift+Enter | 환경 안에서 `\\`를 넣고 줄을 바꿉니다. 환경 밖에서는 Obsidian의 동작 그대로입니다. |
| Tab | 아래 순서로 할 일을 찾아, 처음 해당하는 것 하나만 합니다. 해당하는 것이 없으면 Obsidian의 동작 그대로입니다. |
| Shift+Tab | 앞 칸으로 돌아갑니다. 돌아갈 칸이 없으면 여는 괄호 앞으로 갑니다(4.5). |

Tab의 순서:

1. 바로 앞의 이름을 틀로 펼칩니다(`sum`, `int` 등, 2.5). 이미 펼친 `\int‸\,dx`처럼 커서가 빈 칸에 있거나, `\sum‸_{i=1}^{n}`처럼 위아래 첨자가 이미 붙어 있으면 건너뜁니다.
2. 다음 칸으로 갑니다. 행렬 안에서는 행렬 밖의 칸으로 건너가지 않습니다.
3. 행렬 안에서, 커서가 괄호 안에 있으면 그 괄호 밖으로 나갑니다.
4. 행렬 안에서, 커서가 기호와 그 인자나 첨자 사이에 있으면(`\frac{a}‸{b}`, `x‸_{i}`) 그 인자와 첨자 뒤로 갑니다.
5. 행렬 안에서 ` & `를 넣습니다.
6. 그 외 환경에서, 뒤에 남은 내용이 없으면 환경 밖으로 나갑니다.
7. 닫는 괄호 뒤나 수식 밖으로 나갑니다(4.5).

환경에 따라 다른 것은 다음뿐입니다. 별표가 붙은 이름(`align*`, `gather*`)도 같습니다.

| | 행렬 (`matrix` 계열, `array`) | 그 외 (`align`, `gather`, `cases` 등) |
|---|---|---|
| `&` 넣기 | Tab | `tab`, `teq`. `cases`에서는 `if` 등을 칠 때 들어갑니다(5.2). |
| 환경에서 나가기 | 방향키나 마우스 | Tab |

### 4.3 Shift+Enter

모든 환경에서 똑같이 동작합니다. `cases`에서만 쉼표가 함께 들어갑니다(5.1).

| 치는 것 | 결과 |
|---|---|
| `alix=y` Shift+Enter `z` | `\begin{align*}`<br>`x=y \\`<br>`z‸`<br>`\end{align*}` |
| `bmat1` Tab `2` Shift+Enter `3` Tab `4` | `\begin{bmatrix}`<br>`1 & 2 \\`<br>`3 & 4‸`<br>`\end{bmatrix}` |
| `casex` Shift+Enter `y` | `\begin{cases}`<br>`x, \\`<br>`y‸`<br>`\end{cases}` |

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `\begin{align*}`<br>`x \\‸`<br>`\end{align*}` | Shift+Enter | `\begin{align*}`<br>`x \\`<br>`‸`<br>`\end{align*}` | 줄 끝에 이미 `\\`가 있으면 줄만 바꿉니다. |
| `\begin{align*}`<br>`x‸ \\`<br>`y`<br>`\end{align*}` | Shift+Enter | `\begin{align*}`<br>`x \\`<br>`‸`<br>`y`<br>`\end{align*}` | 커서 뒤에 있어도 같습니다. |
| `\begin{align*}`<br>`x \\[1em]‸`<br>`\end{align*}` | Shift+Enter | `\begin{align*}`<br>`x \\[1em]`<br>`‸`<br>`\end{align*}` | 간격을 붙여 쓴 `\\[1em]`도 같습니다. |
| `\begin{align*}`<br>`\frac{x‸}{y}`<br>`\end{align*}` | Shift+Enter | `\begin{align*}`<br>`\frac{x}{y} \\`<br>`‸`<br>`\end{align*}` | `{}` 안에서는 그 밖으로 나간 다음 넣습니다. 안에 넣으면 수식이 깨집니다. |
| `\begin{align*}`<br>`\left(x‸\right)`<br>`\end{align*}` | Shift+Enter | `\begin{align*}`<br>`\left(x\right) \\`<br>`‸`<br>`\end{align*}` | `\left...\right`도 같습니다. |
| `\begin{align*}`<br>`\frac{x}‸{y}`<br>`\end{align*}` | Shift+Enter | `\begin{align*}`<br>`\frac{x}{y} \\`<br>`‸`<br>`\end{align*}` | 기호와 그 인자 사이에서는 인자 뒤에 넣습니다. 사이에 넣으면 `{y}`가 다음 행으로 떨어져 수식이 깨집니다. |
| `\begin{align*}`<br>`x‸_{i}^{2} + y`<br>`\end{align*}` | Shift+Enter | `\begin{align*}`<br>`x_{i}^{2} \\`<br>`‸+ y`<br>`\end{align*}` | 첨자 앞에서도 같습니다. 이어진 첨자를 모두 지난 자리에 넣습니다. |
| `\begin{align*}`<br>`a &= b \\`<br>`c &= d‸`<br>`\tag{1.1}`<br>`\end{align*}` | Shift+Enter `e` | `\begin{align*}`<br>`a &= b \\`<br>`c &= d \\`<br>`e‸`<br>`\tag{1.1}`<br>`\end{align*}` | 번호가 아랫줄에 있는 행의 끝에서 누르면 새 행이 그 번호 위에 생깁니다. 그래서 수식의 맨 밑에 있는 번호(9.2)는 행을 이어 적어도 맨 밑에 남습니다. |
| `\begin{align*}`<br>`a &= b`<br>`\tag{1.1}‸`<br>`\end{align*}` | Shift+Enter `c` | `\begin{align*}`<br>`a &= b`<br>`\tag{1.1} \\`<br>`c‸`<br>`\end{align*}` | 번호 뒤에서 누르면 번호는 그 행에 남고, 새 행이 그 아래에 생깁니다. |
| `\begin{align*}`<br>`f(x‸)`<br>`\end{align*}` | Shift+Enter | `\begin{align*}`<br>`f(x \\`<br>`‸)`<br>`\end{align*}` | 짝이 없어도 되는 `()`, `[]`에서는 나가지 않습니다. |

- 인라인 수식의 행렬에서는 줄바꿈 없이 ` \\ `만 넣습니다(4.1).
- `\begin{...}`의 이름을 적는 자리에서는 동작하지 않습니다.
- 나갈 `{}`나 지날 인자가 닫혀 있지 않으면 동작하지 않습니다. 예: `\frac{x}‸{y`

### 4.4 Tab

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `mat1` Tab `2` | `\begin{bmatrix}`<br>`1 & 2‸`<br>`\end{bmatrix}` | 행렬에서는 ` & ` |
| `fracmat1` Tab `2` | `\frac{\begin{bmatrix}`<br>`1 & 2‸`<br>`\end{bmatrix}}{}` | 분자에 넣은 행렬에서도 분모로 가지 않습니다. |
| `alix` Tab | `\begin{align*}`<br>`x`<br>`\end{align*}‸` | 그 외 환경에서는 밖으로 |
| `alix` Tab Tab | `$$`<br>`\begin{align*}`<br>`x`<br>`\end{align*}`<br>`$$`<br>`‸` | 한 번 더 누르면 수식 아랫줄로(4.5) |

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `\begin{bmatrix}`<br>`f(x‸)`<br>`\end{bmatrix}` | Tab | `\begin{bmatrix}`<br>`f(x)‸`<br>`\end{bmatrix}` | 행렬에서도 괄호 밖으로 먼저 나갑니다. |
| `\begin{bmatrix}`<br>`f(x‸)`<br>`\end{bmatrix}` | Tab Tab | `\begin{bmatrix}`<br>`f(x) & ‸`<br>`\end{bmatrix}` |  |
| `\begin{bmatrix}`<br>`\frac{a}‸{b}`<br>`\end{bmatrix}` | Tab | `\begin{bmatrix}`<br>`\frac{a}{b}‸`<br>`\end{bmatrix}` | 기호와 그 인자나 첨자 사이에서는 그 뒤로 먼저 갑니다. 사이에 ` & `를 넣으면 수식이 깨집니다. |
| `\begin{bmatrix}`<br>`\frac{a‸}{b}`<br>`\end{bmatrix}` | Tab Tab | `\begin{bmatrix}`<br>`\frac{a}{b}‸`<br>`\end{bmatrix}` | 분자에서 두 번 누르면 분수 뒤입니다. |
| `\begin{bmatrix}`<br>`x‸_{i}^{2}`<br>`\end{bmatrix}` | Tab | `\begin{bmatrix}`<br>`x_{i}^{2}‸`<br>`\end{bmatrix}` | 이어진 첨자를 모두 지납니다. |
| `\begin{cases}`<br>`x‸`<br>`\end{cases}` | Tab | `\begin{cases}`<br>`x`<br>`\end{cases}‸` |  |

- 환경 안에서 뒤에 내용이 남아 있으면 나가지 않습니다. 예: `x‸ + y`

### 4.5 수식 밖으로 나가기, 빈 `$$` 지우기

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `$f(x‸)+1$` | Tab | `$f(x)‸+1$` | 뒤에 있는 닫는 괄호 뒤로 |
| `$a‸+(b)$` | Tab | `$a+(b)‸$` | 커서 뒤에서 열린 괄호도 셉니다. |
| `$\left(x‸\right)$` | Tab | `$\left(x\right)‸$` | `\right)`, `\big)`는 하나로 봅니다. |
| `$x‸$ a` | Tab | `$x$‸ a` | 인라인 수식의 끝에서는 `$` 뒤로 |
| `$$`<br>`x‸`<br>`$$` | Tab | `$$`<br>`x`<br>`$$`<br>`‸` | 별행 수식의 끝에서는 아랫줄로. 없으면 만듭니다. |
| `$$`<br>`x‸`<br>`$$`<br>`next` | Tab | `$$`<br>`x`<br>`$$`<br>`‸next` |  |
| `$f(x‸)$` | Shift+Tab | `$f‸(x)$` | Shift+Tab은 여는 괄호 앞으로 |
| `$‸x$` | Shift+Tab | `‸$x$` | 수식의 처음에서는 `$` 앞으로 |
| `$‸$` | Backspace | `‸` | 빈 `$$`에서 Backspace는 둘 다 지웁니다. |

- Tab이 넘어가는 닫는 괄호는 `)`, `]`, `}`, `\}`, `\rbrack`, `\rbrace`, `\rangle`, `\rvert`, `\rVert`, `\rfloor`, `\rceil`, `\urcorner`와, `\right` 뒤의 모든 기호입니다. `\begin{...}`, `\end{...}`의 중괄호는 세지 않습니다.
- 뒤에 내용이 남았는데 닫는 괄호가 없으면 Tab은 Obsidian의 동작 그대로입니다.
- 별행 수식에서 나갈 때, 떠나는 줄 끝의 공백은 지웁니다. 내용이 없는 줄의 들여쓰기와 `\ `의 공백은 남깁니다.
- Shift+Tab은 돌아갈 칸이 있으면 그 칸부터 갑니다(2.5).

### 4.6 callout과 목록 안

새로 생기는 줄은 지금 줄의 callout 표시(`> `)와 목록의 들여쓰기를 이어받습니다. 환경을 펼칠 때, Shift+Enter를 누를 때, 수식 아랫줄로 나갈 때 모두 같습니다.

| 처음 | 누르는 키 | 결과 |
|---|---|---|
| `> ‸` | `dm` | `> $$`<br>`> ‸`<br>`> $$` |
| `> $$`<br>`> ‸`<br>`> $$` | `alix` Shift+Enter `y` | `> $$`<br>`> \begin{align*}`<br>`> x \\`<br>`> y‸`<br>`> \end{align*}`<br>`> $$` |
| `> $$`<br>`> x‸`<br>`> $$` | Tab | `> $$`<br>`> x`<br>`> $$`<br>`> ‸` |
| `- ‸` | `dm` | `- $$`<br>`  ‸`<br>`  $$` |
| `- $$`<br>`  ‸`<br>`  $$` | `alix` Shift+Enter `y` | `- $$`<br>`  \begin{align*}`<br>`  x \\`<br>`  y‸`<br>`  \end{align*}`<br>`  $$` |
| `- $$`<br>`  x‸`<br>`  $$` | Tab | `- $$`<br>`  x`<br>`  $$`<br>`  ‸` |
| `> - ‸` | `dmali` | `> - $$`<br>`>   \begin{align*}`<br>`>   ‸`<br>`>   \end{align*}`<br>`>   $$` |

### 4.7 주석과 `\verb`

MathJax가 수식으로 읽지 않는 글자는 플러그인도 수식으로 읽지 않습니다. 주석(`%`부터 그 줄의 끝까지)과 `\verb|…|`로 적은 글자가 그렇습니다.

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `x % ‸` | `alpha` | `x % alpha‸` | 주석 안에서 친 글자는 그대로 둡니다. |
| `x‸` | `%` Ctrl+Z `sum` Enter `alpha` | `x%sum`<br>`\alpha‸` | `%`를 치면 `\%`가 되므로(2.1), 주석은 `%`를 치고 바로 Ctrl+Z로 되돌려서 씁니다. 그 뒤에 친 글자는 그대로 두고, 다음 줄부터는 다시 이름을 읽습니다. |
| `x‸` | `\%alpha` | `x\%\alpha‸` | `\%`는 퍼센트 기호이고, 주석이 아닙니다. |
| `\verb\|‸\|` | `alpha` | `\verb\|alpha‸\|` | `\verb`의 글자도 그대로 둡니다. |
| `x % ‸` | `50%` | `x % 50%‸` | 주석과 `\verb` 안에서는 `%`도 친 대로 둡니다. |
| `\text{95 ‸}` | `%` Space `sure` | `\text{95 \% sure‸}` | `\text{…}` 안에서도 `%`는 `\%`가 됩니다. 앞의 공백과 뒤에 친 글자는 그대로 둡니다. |
| `\text{50‸}` | `%` Ctrl+Z | `\text{50%‸}` | 바로 Ctrl+Z를 누르면 수식에서처럼 `%`로 돌아갑니다. Backspace는 `\%`를 통째로 지웁니다. |

- 이름 읽기뿐 아니라 괄호의 짝과 색(3장), Tab(4.4), 환경과 칸을 가리는 일, 수식 번호(9장), 표시 기능(8장)이 모두 주석과 `\verb`를 같은 한 가지 방식으로 읽습니다. 그래서 주석 안에 적힌 괄호, `\\`, `\end{...}`, `\tag`는 어느 기능에도 없는 것입니다.
- 주석이 끝나는 자리는 MathJax가 읽는 대로 읽습니다. `\text{50% of}`처럼 명령의 인자인 `{…}` 안에서는 그 인자를 닫는 `}` 앞에서 끝납니다. MathJax는 명령의 인자를 중괄호의 짝만 세어 먼저 잘라 내므로, `%` 뒤에 있는 `}`도 인자를 닫기 때문입니다. 첨자의 `_{…}`처럼 인자가 아닌 `{…}` 안에서는 줄의 끝까지입니다.
- `{`가 인자를 여는지는 바로 앞의 글자로 정합니다. 영문자 명령어, 옵션을 닫는 `]`, 앞 인자를 닫는 `}`의 바로 뒤에서 열리면 인자이고, 인자 안에서 열리는 `{…}`도 모두 인자입니다.
- `\verb`는 바로 뒤의 글자와 같은 글자가 다시 나올 때까지입니다. 닫는 글자가 아직 없으면 `\verb`가 있는 줄의 끝까지로 읽습니다. 그런 수식은 MathJax가 그리지 않습니다.
- 주석은 없는 것으로, `\verb`는 수식은 아니지만 내용이 있는 것으로 읽습니다. 그래서 주석만 있는 행은 빈 행이고, `\verb`만 있는 행은 번호를 받습니다(9.2).
- Obsidian의 MathJax는 `\text{…}` 안의 글자도 TeX의 글로 읽습니다(`textmacros`). 그래서 거기서도 `%`는 주석이고, `\text{50% of}`는 `50`만 보입니다. 퍼센트 기호가 보이려면 글 안에서도 `\%`여야 하므로, 글을 적는 자리(2.1의 `\text`, `\textbf`, `\mbox` 등)에서도 `%`를 치면 `\%`가 됩니다. 그 밖의 글자는 글 안에서 친 대로 남습니다.
- 글 안에서 `\`를 직접 치고 이어서 `%`를 치면 `\%` 그대로입니다. `snippets.js`에서 `%`의 약어를 지우면 수식과 글 어디서도 바꾸지 않습니다(16.2).
- 같은 이유로 `\text{a_b}`는 오류가 됩니다. 글 안의 밑줄은 `\_`로 직접 적습니다.

## 5. LaTeX Convention

설정의 LaTeX Conventions에서 켜고 끕니다(15장). 기본값은 켜짐입니다.

### 5.1 `cases`의 쉼표

`cases` 안에서 Shift+Enter로 다음 줄로 넘어갈 때, 쉼표도 함께 넣습니다. 다른 환경에서는 `\\`만 넣습니다.

| 치는 것 | 결과 |
|---|---|
| `casexifa>0` Shift+Enter `0` | `\begin{cases}`<br>`x &\text{if }a>0, \\`<br>`0‸`<br>`\end{cases}` |
| `casex` Shift+Enter | `\begin{cases}`<br>`x, \\`<br>`‸`<br>`\end{cases}` |
| `alix` Shift+Enter | `\begin{align*}`<br>`x \\`<br>`‸`<br>`\end{align*}` |

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `\begin{cases}`<br>`x,‸`<br>`\end{cases}` | Shift+Enter | `\begin{cases}`<br>`x, \\`<br>`‸`<br>`\end{cases}` | 이미 `,`, `;`, `.`로 끝나는 줄에는 넣지 않습니다. |
| `\begin{cases}`<br>`x &‸`<br>`\end{cases}` | Shift+Enter | `\begin{cases}`<br>`x &\\`<br>`‸`<br>`\end{cases}` | `&`로 끝나는 줄에도 넣지 않습니다. |
| `\begin{cases}`<br>`‸`<br>`\end{cases}` | Shift+Enter | `\begin{cases}`<br>`\\`<br>`‸`<br>`\end{cases}` | 빈 줄에도 넣지 않습니다. |

- 줄에 무엇이 있는지는 구분하지 않습니다. 값만 있는 줄과 조건만 있는 줄에도 넣습니다.
- 마지막 줄에서는 Shift+Enter를 치지 않으므로 쉼표가 들어가지 않습니다. 문장에 따라 `,`나 `.`을 직접 적습니다.
- 줄만 바꾸는 Enter는 쉼표를 넣지 않습니다.
- `dcases`, `rcases`와 별표가 붙은 이름도 `cases`로 봅니다.

끄면:

| 치는 것 | 결과 |
|---|---|
| `casex` Shift+Enter | `\begin{cases}`<br>`x \\`<br>`‸`<br>`\end{cases}` |

### 5.2 조건과 설명의 앞부분

`where`, `if`, `s.t.`, `i.e.,`와 `cause`, `desc`를 치면, 그 순간의 상황을 보고 맞는 앞부분(`&&`, `&`, `\qquad`)을 붙입니다([editing-rules.md](editing-rules.md) 3.6). 별행 수식에서만 동작합니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `alixif` | `\begin{align*}`<br>`x &&\text{if }‸`<br>`\end{align*}` | `align`에서 식 뒤 |
| `alixteqywhere` | `\begin{align*}`<br>`x &= y &&\text{where }‸`<br>`\end{align*}` | `&`가 하나 있어도 같습니다. |
| `aliwhere` | `\begin{align*}`<br>`&\qquad\text{where }‸`<br>`\end{align*}` | `align`에서 줄의 처음 |
| `alix` Shift+Enter `where` | `\begin{align*}`<br>`&x \\`<br>`&\qquad\text{where }‸`<br>`\end{align*}` | 새 행에서는 윗줄 맨 앞에 `&`도 넣습니다(5.3). |
| `casexif` | `\begin{cases}`<br>`x &\text{if }‸`<br>`\end{cases}` | `cases`에서 값 뒤 |
| `xif` | `x \qquad\text{if }‸` | 그 밖의 곳에서 식 뒤 |
| `gatherxwhere` | `\begin{gather*}`<br>`x \qquad\text{where }‸`<br>`\end{gather*}` |  |
| `if` | `\text{if }‸` | 앞에 식이 없을 때 |
| `(where` | `(\text{where }‸)` | 여는 괄호 바로 뒤도 같습니다. |
| `alix&&where` | `\begin{align*}`<br>`x &&\text{where }‸`<br>`\end{align*}` | 칸이 이미 있을 때 |
| `alix` Space `\qquad` Space `where` | `\begin{align*}`<br>`x \qquad\text{where }‸`<br>`\end{align*}` | 간격이 이미 있을 때 |
| `casex&yif` | `\begin{cases}`<br>`x &y \qquad\text{if }‸`<br>`\end{cases}` | `cases`에서 `&`를 이미 쓴 줄 |

- `&&`를 붙이는 환경은 `align`, `aligned`, `alignat`, `alignedat`, `flalign`, `xalignat`입니다. 별표가 붙은 이름도 같습니다. 그 안에서도 `&`가 이미 둘 이상인 줄에는 `\qquad`를 붙입니다.
- `{}` 안에서는 `&`를 붙이지 않고 `\qquad`를 붙입니다.

단어와 결과:

| 치는 것 | 결과 |
|---|---|
| `xwhere` | `x \qquad\text{where }‸` |
| `xs.t.` | `x \qquad\text{s.t. }‸` |
| `xi.e.,` | `x \qquad\text{i.e., }‸` |
| `xcause` | `x \qquad\because‸` |
| `xdesc` | `x \qquad(‸)` |

- 글자만 넣는 단어는 설정의 Words for Notes에서 고릅니다. 처음에는 `where`, `if`, `s.t.`, `i.e.,`가 골라져 있습니다. 목록에 없는 단어는 목록 아래의 칸에 적어 더합니다(15장).
- 단어는 두 글자 이상이어야 하고, `snippets.js`에 이미 있는 이름은 쓸 수 없습니다.
- `cause`, `desc`처럼 결과가 따로 있는 것은 `snippets.js`의 `env.annotations`에 적습니다.

Words for Notes에 `since`를 더하면:

| 치는 것 | 결과 |
|---|---|
| `alixsince` | `\begin{align*}`<br>`x &&\text{since }‸`<br>`\end{align*}` |

Column for Notes를 끄면 앞부분 없이 단어만 넣습니다.

| 치는 것 | 결과 |
|---|---|
| `alixif` | `\begin{align*}`<br>`x\text{if }‸`<br>`\end{align*}` |
| `xcause` | `x\because‸` |

### 5.3 윗줄에 딸린 행

`align`에서 `=`로 맞출 것이 없는 명제는 `&`로 시작해서 왼쪽을 맞춥니다. 그 아래에 설명을 달거나 다음 명제를 이어 쓰면, 두 행이 같은 자리에서 시작하도록 플러그인이 `&`를 넣습니다. 이유는 [editing-rules.md](editing-rules.md) 3.6과 3.11에 있습니다.

**설명을 다음 행에 쓸 때.** 새 행의 맨 앞에서 5.2의 단어를 치면 `&\qquad`가 붙습니다. 이때 바로 윗줄에 `&`가 하나도 없으면 윗줄 맨 앞에 `&`를 넣습니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `alix,` Shift+Enter `where` | `\begin{align*}`<br>`&x, \\`<br>`&\qquad\text{where }‸`<br>`\end{align*}` | 쉼표는 직접 칩니다. |
| `alix,` Shift+Enter `wherey,` Shift+Enter `wherez` | `\begin{align*}`<br>`&x, \\`<br>`&\qquad\text{where }y, \\`<br>`&\qquad\text{where }z‸`<br>`\end{align*}` | 설명이 여러 줄이어도 같습니다. |
| `alixteqy` Shift+Enter `where` | `\begin{align*}`<br>`x &= y \\`<br>`&\qquad\text{where }‸`<br>`\end{align*}` | 윗줄에 `&`가 있으면 그대로 둡니다. |

**기호로 다음 명제를 이을 때.** 설정의 Leading Symbols에 있는 기호를 새 행의 맨 앞에서 치면, 기호 뒤에 `\;&`가 붙어 기호가 열 앞에 걸립니다. 윗줄의 `&`는 위와 같은 방식으로 넣습니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `aliA` Shift+Enter `<>B` | `\begin{align*}`<br>`&A \\`<br>`\Leftrightarrow\;&B‸`<br>`\end{align*}` |  |
| `aliA` Shift+Enter `=>B` | `\begin{align*}`<br>`&A \\`<br>`\Rightarrow\;&B‸`<br>`\end{align*}` |  |
| `aliA` Shift+Enter `causeB` | `\begin{align*}`<br>`&A \\`<br>`\because\;&B‸`<br>`\end{align*}` | `because`도 같습니다. |
| `aliA` Shift+Enter `thereforeB` | `\begin{align*}`<br>`&A \\`<br>`\therefore\;&B‸`<br>`\end{align*}` |  |
| `aliA` Shift+Enter `LeftrightarrowB` | `\begin{align*}`<br>`&A \\`<br>`\Leftrightarrow\;&B‸`<br>`\end{align*}` | 명령의 이름을 글자로 쳐도 같습니다. |
| `aliA` Shift+Enter `<>B` Shift+Enter `<>C` | `\begin{align*}`<br>`&A \\`<br>`\Leftrightarrow\;&B \\`<br>`\Leftrightarrow\;&C‸`<br>`\end{align*}` | 계속 이어도 같습니다. |
| `alixteqy` Shift+Enter `<>z` | `\begin{align*}`<br>`x &= y \\`<br>`\Leftrightarrow\;&z‸`<br>`\end{align*}` | 윗줄에 `&`가 있으면 그대로 둡니다. |
| `alix<>y` | `\begin{align*}`<br>`x\Leftrightarrow y‸`<br>`\end{align*}` | 행의 중간에서는 기호만 넣습니다. |
| `gatherA` Shift+Enter `<>B` | `\begin{gather*}`<br>`A \\`<br>`\Leftrightarrow B‸`<br>`\end{gather*}` | `align`과 그 변형이 아닌 곳에서도 기호만 넣습니다. |

- 동작하는 환경은 5.2에서 `&&`를 붙이는 환경과 같습니다.
- 기호는 설정의 Leading Symbols에서 고릅니다. 처음에는 `\Leftrightarrow`, `\Rightarrow`, `\because`, `\therefore`가 골라져 있습니다(15장). 치는 이름은 `snippets.js`에 있는 그대로입니다(`<>`와 `Leftrightarrow`, `=>`와 `Rightarrow`, `cause`와 `because`, `therefore`). 예를 들어 `\Leftarrow`를 고르면 `<=`도 같은 방식으로 동작합니다.
- `\because`를 골라 둔 동안, 새 행의 맨 앞에서 친 `cause`는 `&\qquad\because`가 아니라 `\because\;&`가 됩니다. 식 뒤에서 친 `cause`는 5.2대로 `&&\because`입니다.
- `\`까지 직접 친 `\Leftrightarrow`는 바꾸지 않습니다. `\`로 시작한 명령은 어디서 끝나는지 알 수 없기 때문입니다(`\to`와 `\top`).
- 윗줄이 없는 첫 행이거나 윗줄이 비어 있으면 `&`를 넣지 않습니다. callout 안, `\\[0.5em]`처럼 간격을 적은 줄바꿈 뒤, 여러 줄에 걸쳐 쓴 행에서도 윗줄의 처음을 찾습니다.

넣은 `&`는 그것이 필요했던 단어나 기호를 되돌리면 함께 사라집니다. 원래 있던 `&`는 건드리지 않습니다.

| 치는 것 | 결과 |
|---|---|
| `alix,` Shift+Enter `where` Backspace | `\begin{align*}`<br>`x, \\`<br>`wher‸`<br>`\end{align*}` |
| `alix,` Shift+Enter `where` Ctrl+Z | `\begin{align*}`<br>`x, \\`<br>`where‸`<br>`\end{align*}` |
| `aliA` Shift+Enter `<>` Ctrl+Z | `\begin{align*}`<br>`A \\`<br>`<>‸`<br>`\end{align*}` |

Leading Symbols에서 아무것도 고르지 않으면 기호만 넣습니다. `cause`는 다시 설명으로 동작합니다.

| 치는 것 | 결과 |
|---|---|
| `aliA` Shift+Enter `<>B` | `\begin{align*}`<br>`A \\`<br>`\Leftrightarrow B‸`<br>`\end{align*}` |
| `aliA` Shift+Enter `causeB` | `\begin{align*}`<br>`&A \\`<br>`&\qquad\because B‸`<br>`\end{align*}` |

## 6. 본문

본문에서는 끊어 읽지 않습니다. 커서 앞의 글자와 맞는 이름 중 가장 긴 것이 동작합니다. 예: `mmk`는 `mk`가 아니라 `mmk`

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `mk` | `$‸$` | 인라인 수식 |
| `mkx` Tab | `$x$‸` |  |
| `mmk` | `$$‸$$` |  |
| `dm` | `$$`<br>`‸`<br>`$$` | 별행 수식 |
| `dmx` Tab | `$$`<br>`x`<br>`$$`<br>`‸` |  |
| `Eq.` Space | `$\ref{eq:‸}$` | `eq.`도 같습니다. |
| `Eq.` Space `1` Tab | `$\ref{eq:1}$‸` |  |
| `(Eq.` Space `1` Tab | `($\ref{eq:1}$)‸` | 괄호 안에서는 마지막 Tab이 닫는 괄호 뒤로 갑니다. |
| `fnote` | `[^‸]` |  |
| `->` | `→‸` | `<-`, `=>`, `<>`도 있습니다. |
| `color-green` | `<span style="color: green;">‸</span>` | 색 팔레트의 이름마다 있습니다(8.3). |
| `color-greenx` Tab | `<span style="color: green;">x</span>‸` |  |
| `css-color` | `<span style="color: «orange»;"></span>` | 색을 직접 고릅니다. |
| `css-colorgreen` Tab `x` Tab | `<span style="color: green;">x</span>‸` |  |
| `cbr` | `<br>‸` | 줄바꿈 |

`custom`의 이름은 모양을 정하는 CSS가 함께 있어야 합니다. 그 CSS는 `custom.css`에 있습니다(16.5).

| 치는 것 | 결과 |
|---|---|
| `h4` | `<span class="h4">‸</span>` |
| `####` Space | `<span class="h4">‸</span>` |
| `callout` | `> [!callout] ‸`<br>`> `<br>`> ` |
| `call-center` | `> [!center] `<br>`> ‸` |
| `css-caption` | `<span class="caption">‸`<br>`</span>` |
| `css-math-caption` | `<span class="math-caption">(«a»). `<br>`</span>` |

되돌리기는 수식과 같습니다.

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `mk` Backspace | `m‸` | Backspace는 마지막에 친 글자 하나를 되돌립니다. |
| `mk` Ctrl+Z | `mk‸` | Ctrl+Z는 친 글자로 되돌립니다. |

동작하지 않는 곳:

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `a‸` | `dmin` | `admin‸` | `dm`은 단어의 일부일 때 동작하지 않습니다(`exceptions.WORD`). |
| `-‸` | `->` | `-->‸` | 기호로 된 이름은 같은 기호가 앞에 이어져 있으면 동작하지 않습니다. |
| `‸` | `#####` Space | `##### ‸` |  |
| `` `‸` `` | `mk` | `` `mk‸` `` | 인라인 코드 |
| ```` ``` ````<br>`‸`<br>```` ``` ```` | `mk` | ```` ``` ````<br>`mk‸`<br>```` ``` ```` | 코드 블록 |

- `mk`와 `dm`이 연 수식 안에서 치는 글자는 수식의 규칙(2장)을 따릅니다.
- 여러 줄로 된 틀은 callout 표시와 목록의 들여쓰기를 이어받습니다(4.6).
- caption 안에서는 Enter가 줄을 바꾸는 대신 `<br>`이나 다음 번호를 넣습니다(14.1).
- 한글을 조합하는 중에는 동작하지 않습니다.

## 7. 선택하고 감싸기

글을 선택하고 `visual`의 키를 누르면 감쌉니다.

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `$«a+b»$` | `U` | `$\underbrace{a+b}_{‸}$` | 수식 |
| `$«a+b»$` | `U1` Tab | `$\underbrace{a+b}_{1}‸$` |  |
| `$«a+b»$` | `O` | `$\overbrace{a+b}^{‸}$` |  |
| `$«a+b»$` | `C` | `$\cancel{a+b}‸$` |  |
| `$«a+b»$` | `X` | `$\xcancel{a+b}‸$` |  |
| `«글자»` | `C` | `<span style="color: «orange»;">글자</span>` | 본문. 색 이름이 선택된 채로 나옵니다. |
| `«one`<br>`two»` | `>` | `> one`<br>`> two‸` | 선택한 줄마다 앞에 `> ` |
| `ab«c`<br>`d»ef` | `>` | `> abc`<br>`> def‸` | 줄의 일부만 선택해도 줄 전체에 적용합니다. |
| `$«a+b»$` | `U` Ctrl+Z | `$«a+b»$` | 직후의 Ctrl+Z는 선택한 상태로 돌아갑니다. |

- 수식의 키는 선택한 부분이 한 수식 안에 있을 때, 본문의 키는 양 끝이 모두 본문일 때 동작합니다. 코드 안에서는 동작하지 않습니다.
- `\left...\right` 안에서 `U`, `O`를 누르면 괄호의 크기도 바꿉니다(3.3).
- Tab으로 간 칸처럼 플러그인이 선택해 둔 것은 감싸지 않고 바꿔 씁니다. 예: `\int f\,d«x»`에서 `X` → `\int f\,dX`
- 기능은 키의 이름이 아니라 노트에 들어간 결과를 보고 동작합니다. brace의 키를 `U`가 아닌 다른 글자로 바꿔도 3.3은 그대로 동작합니다.

## 8. 표시 기능

보이는 모양만 바꾸는 기능입니다. 모두 다음을 지킵니다.

- 노트 파일은 바꾸지 않습니다. 플러그인을 끄거나 다른 앱에서 열면 원래 모양으로 보입니다.
- 편집 모드(Live Preview)와 읽기 모드에서 똑같이 보입니다.
- 수식은 MathJax에 수식 문자열을 넘기기 직전에 바꿉니다. 아래 표의 왼쪽은 노트에 적힌 글자이고, 오른쪽은 MathJax가 받는 글자입니다.
- 설정을 바꾸면, 모양이 달라지는 수식이 있는 열린 노트를 다시 그립니다.

### 8.1 줄 간격

노트에는 `\\`만 적고, 화면에는 `\\[0.5em]`으로 쓴 것처럼 표시합니다. 기존 노트에서 `\\`만 쓴 수식도 간격이 넓어집니다.

| 노트 | MathJax가 받는 것 | 설명 |
|---|---|---|
| `\begin{align*}`<br>`a &= b \\`<br>`c &= d`<br>`\end{align*}` | `\begin{align*}`<br>`a &= b \\[0.5em]`<br>`c &= d`<br>`\end{align*}` |  |
| `\begin{cases}a \\ b\end{cases}` | `\begin{cases}a \\[0.5em] b\end{cases}` |  |
| `\begin{align*}`<br>`a \\`<br>`\begin{bmatrix}1 \\ 2\end{bmatrix} \\`<br>`b`<br>`\end{align*}` | `\begin{align*}`<br>`a \\[0.5em]`<br>`\begin{bmatrix}1 \\ 2\end{bmatrix} \\[0.5em]`<br>`b`<br>`\end{align*}` | 목록에 있는 환경에 **직접** 속한 `\\`에만 적용합니다. |
| `\begin{align*}`<br>`\sum_{\substack{i \\ j}} \\`<br>`b`<br>`\end{align*}` | `\begin{align*}`<br>`\sum_{\substack{i \\ j}} \\[0.5em]`<br>`b`<br>`\end{align*}` | `{}` 안에 있는 `\\`는 바꾸지 않습니다. |
| `\begin{align*}`<br>`a \\[1em]`<br>`b \\[0pt]`<br>`c`<br>`\end{align*}` | `\begin{align*}`<br>`a \\[1em]`<br>`b \\[0pt]`<br>`c`<br>`\end{align*}` | 직접 쓴 값이 우선합니다. 한 줄만 제외하려면 `\\[0pt]`을 씁니다. |
| `\begin{align*}`<br>`a \\`<br>`b \\`<br>`\end{align*}` | `\begin{align*}`<br>`a \\[0.5em]`<br>`b \\`<br>`\end{align*}` | `\end{...}` 바로 앞의 `\\`에는 적용하지 않습니다. |
| `\begin{align*}`<br>`a \\ % x \\ y`<br>`b`<br>`\end{align*}` | `\begin{align*}`<br>`a \\[0.5em] % x \\ y`<br>`b`<br>`\end{align*}` | `%` 뒤의 주석은 건드리지 않습니다(4.7). |
| `\begin{align*}`<br>`a &= \text{50% of } b \\`<br>`c`<br>`\end{align*}` | `\begin{align*}`<br>`a &= \text{50% of } b \\[0.5em]`<br>`c`<br>`\end{align*}` | 명령의 인자 안에 있는 주석은 그 인자를 닫는 `}` 앞에서 끝나므로, 뒤의 `\\`는 행의 끝입니다. |
| `\begin{align*}`<br>`a \\`<br>`[x] + b`<br>`\end{align*}` | `\begin{align*}`<br>`a \\[0.5em]`<br>`[x] + b`<br>`\end{align*}` | 다음 줄이 `[`로 시작해도 간격 값으로 오해하지 않습니다. |
| `\begin{align*}`<br>`a \\ [1em]`<br>`b`<br>`\end{align*}` | `\begin{align*}`<br>`a \\[0.5em] [1em]`<br>`b`<br>`\end{align*}` | 띄어 쓴 `[1em]`도 간격이 아닙니다. MathJax는 `\\`에 바로 붙은 `[…]`만 간격으로 읽고, 플러그인도 똑같이 읽습니다. |
| `\begin{align*}`<br>`a \\[]`<br>`b \\[x]`<br>`c`<br>`\end{align*}` | `\begin{align*}`<br>`a \\[]`<br>`b \\[x]`<br>`c`<br>`\end{align*}` | `\\`에 바로 붙은 `[`가 있으면 간격을 넣지 않습니다. MathJax가 그 대괄호를 이 행의 간격으로 읽기 때문입니다. 빈 `[]`는 간격이 없는 줄바꿈이고, 길이가 아닌 것이 들어 있으면 MathJax가 수식을 그리지 않습니다. |
| `\begin{bmatrix}1 \\ 2\end{bmatrix}` | `\begin{bmatrix}1 \\ 2\end{bmatrix}` | 목록에 없는 환경은 그대로입니다. |
| `a \\ b` | `a \\ b` | 환경 밖도 그대로입니다. |

설정:

| 설정 | 기본값 | 정하는 법 |
|---|---|---|
| Show a Gap Between Rows | 켜짐 | |
| Gap | `0.5em` | 숫자와 단위. 단위는 `em`, `ex`, `pt`, `pc`, `px`, `mu`, `mm`, `cm`, `in`입니다. |
| Environments | `align`, `gather`, `cases` | 목록에서 고릅니다(15장). 하나도 고르지 않으면 간격을 넣지 않습니다. |

목록에 있는 환경은 다음이 전부입니다. 모두 MathJax 4.1.3에서 간격이 적용되는 것을 확인했습니다.

| 종류 | 이름 |
|---|---|
| 수식 전체 | `align`, `gather`, `multline`, `alignat`, `flalign`, `eqnarray` |
| 수식의 일부 | `cases`, `aligned`, `gathered`, `split`, `alignedat` |
| 행렬 | `matrix`, `pmatrix`, `bmatrix`, `Bmatrix`, `vmatrix`, `Vmatrix`, `smallmatrix`, `array` |

- `align`을 고르면 `align*`에도 적용합니다.
- `aligned`처럼 `-ed`가 붙은 이름은 `align`과 별개입니다. 따로 골라야 적용합니다.
- 명령의 옵션 `[…]` 안에 있는 환경의 `\\`에는 넣지 않습니다(`\xrightarrow[\begin{cases}…\end{cases}]{…}`). MathJax는 옵션을 중괄호 밖의 첫 `]`에서 끝내므로, 간격의 `]`가 옵션을 끝내 버리기 때문입니다. 환경을 `{}`로 감싸면 넣습니다.

Environments에서 `align`과 `bmatrix`만 고르고 Gap을 `1ex`로 바꾸면:

| 노트 | MathJax가 받는 것 |
|---|---|
| `\begin{align*}`<br>`a \\`<br>`\begin{bmatrix}1 \\ 2\end{bmatrix} \\`<br>`b`<br>`\end{align*}` | `\begin{align*}`<br>`a \\[1ex]`<br>`\begin{bmatrix}1 \\[1ex] 2\end{bmatrix} \\[1ex]`<br>`b`<br>`\end{align*}` |

### 8.2 설명의 크기

노트에는 표준 LaTeX인 `\underbrace{...}_{1}`, `\xrightarrow[...]{...}`만 적고, 화면에는 설명을 설정한 크기로 표시합니다. `\large`는 원래 LaTeX의 수식 안에서는 효과가 없으므로 소스에 적지 않습니다.

| 노트 | MathJax가 받는 것 | 설명 |
|---|---|---|
| `\underbrace{x+y}_{1}` | `\underbrace{x+y}_{\large 1}` |  |
| `\underbrace{x+y}_1` | `\underbrace{x+y}_{\large 1}` | 중괄호 없이 적은 글자 하나나 숫자 하나는 중괄호를 넣어 바꿉니다. |
| `\underbrace{x+y}_\text{sum}` | `\underbrace{x+y}_\text{sum}` | 중괄호 없이 명령으로 시작하는 설명은 그대로 둡니다. |
| `\overbrace{x+y}^{n}` | `\overbrace{x+y}^{\large n}` |  |
| `\underbrace{x}_{a}^{b}` | `\underbrace{x}_{\large a}^{\large b}` | 위아래 모두 설명입니다. |
| `\xrightarrow{f}` | `\xrightarrow{\large f}` |  |
| `\xrightarrow[below]{above}` | `\xrightarrow[\large below]{\large above}` |  |
| `\underbrace{x}_{\small 1}` | `\underbrace{x}_{\small 1}` | 크기 명령을 직접 적었으면 그것을 따릅니다. |
| `\underbrace{x}_{\displaystyle 1}` | `\underbrace{x}_{\displaystyle 1}` | style 명령이 적힌 설명도 그대로 둡니다. |
| `\underbrace{x}_{}` | `\underbrace{x}_{}` | 빈 설명은 그대로 둡니다. |
| `\overset{(a)}{=}` | `\overset{(a)}{=}` | `\overset`, `\underset`의 설명은 바꾸지 않습니다. |

- 본체의 크기는 바꾸지 않고 설명만 바꿉니다. 설명은 brace에서는 뒤에 붙는 `_{}`와 `^{}`이고, 화살표에서는 `[]`와 `{}`입니다.
- 중괄호 없이 적은 설명은 글자 하나나 숫자 하나일 때만 바꿉니다. MathJax는 중괄호가 없으면 "다음 항목 하나"를 설명으로 읽는데, 명령으로 시작하는 항목은 어디까지인지가 명령마다 다릅니다(`_\frac12`, `_\text{a}`). 범위를 잘못 잡으면 그려지던 수식이 그려지지 않으므로 그대로 둡니다. 크기를 바꾸려면 `_{\text{sum}}`처럼 중괄호로 감쌉니다.
- 설정은 명령어와 크기가 한 줄을 이루고, 줄을 더하거나 지울 수 있습니다(15장). 명령어는 `\` 없이 적습니다. 붙여 적으면 빼고 받습니다.

기본값:

| 명령어 | 크기 |
|---|---|
| `underbrace` | `large` |
| `overbrace` | `large` |
| `xrightarrow` | `large` |
| `xleftarrow` | `large` |

적을 수 있는 것은 다음이 전부입니다.

| | 값 |
|---|---|
| 명령어 | `underbrace`, `overbrace`, 그리고 이름이 `x`로 시작하는 화살표 |
| 크기 | `tiny`, `scriptsize`, `footnotesize`, `small`, `normalsize`, `large`, `Large`, `LARGE`, `huge`, `Huge` |

- 화살표로 받는 이름은 `x…arrow`(`xrightarrow`, `xleftarrow`, `xleftrightarrow`, `xRightarrow`, `xLeftarrow`, `xLeftrightarrow`, `xhookrightarrow`, `xhookleftarrow`, `xtwoheadrightarrow`, `xtwoheadleftarrow`), `x…harpoonup`, `x…harpoondown`, `x…harpoons`(`xrightharpoonup`, `xrightleftharpoons` 등), `xmapsto`, `xlongequal`, `xtofrom`입니다. 실제로 그려지는지는 Obsidian의 MathJax가 그 명령어를 아는지에 달려 있습니다.
- 크기를 가리는 명령은 위의 크기 열 가지와 `\Tiny`, 그리고 `\displaystyle`, `\textstyle`, `\scriptstyle`, `\scriptscriptstyle`입니다. 이 중 하나가 설명에 있으면 바꾸지 않습니다.

### 8.3 색 팔레트

색 이름과 실제 색의 짝을 설정에서 정하고, 본문과 수식이 같은 팔레트를 씁니다. 노트에는 이름만 적고, 화면에는 팔레트의 색으로 표시합니다.

| 이름 | 기본 색 |
|---|---|
| `red` | `crimson` |
| `orange` | `orange` |
| `green` | `limegreen` |
| `blue` | `dodgerblue` |
| `purple` | `mediumorchid` |
| `gray` | `gray` |

수식:

| 노트 | MathJax가 받는 것 | 설명 |
|---|---|---|
| `\textcolor{green}{x}` | `\textcolor{limegreen}{x}` |  |
| `\color{red} x` | `\color{crimson} x` |  |
| `\colorbox{blue}{x}` | `\colorbox{dodgerblue}{x}` |  |
| `\fcolorbox{red}{blue}{x}` | `\fcolorbox{crimson}{dodgerblue}{x}` | 테두리와 배경 둘 다 바꿉니다. |
| `\textcolor{limegreen}{x}` | `\textcolor{limegreen}{x}` | 실제 색으로 적은 것은 그대로입니다. |
| `\textcolor{Green}{x}` | `\textcolor{Green}{x}` | 대소문자를 구분합니다. |
| `\textcolor[rgb]{0,1,0}{x}` | `\textcolor[rgb]{0,1,0}{x}` | 숫자로 적은 색은 그대로 둡니다. |
| `a % \textcolor{green}{x}` | `a % \textcolor{green}{x}` | 주석 안은 바꾸지 않습니다(4.7). |

본문에서는 `<span style="color: green;">` 같은 HTML의 `color`를 CSS로 덮어씁니다. `background-color`는 바꾸지 않습니다.

입력하는 방법:

| 어디서 | 입력 | 결과 |
|---|---|---|
| 수식 | `color` | `\textcolor{«gray»}{}` (2.5) |
| 본문 | `color-green` | `<span style="color: green;">‸</span>` (6장) |
| 본문 | `css-color` | `<span style="color: «orange»;"></span>` (6장) |
| 본문 | 글을 선택하고 `C` | `<span style="color: «orange»;">글</span>` (7장) |

- `color-이름`은 팔레트에 있는 이름마다 만들어집니다.
- 팔레트를 바꾸면 이미 쓴 노트에도 바로 적용됩니다.
- `custom.css`에서는 `var(--latex-toolkit-gray)`처럼 이름으로 씁니다(16.5).
- 이름에는 영문자, 숫자, `-`만 쓰고 영문자로 시작합니다. 색은 CSS의 색 이름이나 `#1e90ff` 같은 hex 값으로 적고, 색 선택기로 고를 수도 있습니다. `rgb(...)` 같은 표기는 LaTeX에서 다른 뜻인 기호가 들어 있어서 받지 않습니다.
- 같은 이름을 두 번 적으면 먼저 적은 색을 씁니다.
- 설정 화면에서 줄의 이름은 그 줄의 색으로 보입니다. 알림이 뜬 줄은 쓰이지 않으므로, 이름과 색 선택기에 색이 보이지 않습니다.

### 8.4 인용문과 callout 안의 별행 수식

편집 모드에서만 생기는 Obsidian의 문제를 고칩니다. 설정 없이 항상 동작합니다.

| 문제 | 고친 모양 |
|---|---|
| callout 안의 별행 수식을 그릴 때, 줄 앞의 `> `까지 수식으로 봐서 `>`가 부등호로 그려집니다. | `> `를 떼고 그려서 읽기 모드와 같게 만듭니다. 부등호로 쓴 `>`는 남깁니다. |
| 인용문, callout, 목록 안의 별행 수식 위아래에 빈 줄이 하나씩 보입니다. | 빈 줄을 없앱니다. |
| 인용문에서 커서를 수식 안에 두면, 둘째 줄부터 줄 앞의 `>`가 숨지 않고 남습니다. | 다른 인용문 줄처럼 커서가 있는 줄에만 `>`를 보여 줍니다. callout과 소스 모드에서는 바꾸지 않습니다. |

인용문의 수식을 고치는 동안, Obsidian은 소스 아래에 결과도 그려 보여 줍니다. callout에서는 보여 주지 않습니다. 설정의 Show the Result in Quotes While Editing을 끄면 인용문에서도 보여 주지 않고, 커서가 수식 밖으로 나가면 그립니다.

### 8.5 별행 수식의 크기와 스크롤

별행 수식(`$$`)에만 적용하고, 인라인 수식은 바꾸지 않습니다. Live Preview, 읽기 모드, 번호를 고르는 목록(11장) 등 별행 수식을 그리는 모든 곳에 적용합니다. 설정의 Block Formulas에 있습니다.

| 설정 | 기본값 | 하는 일 |
|---|---|---|
| Size | `1.1` | 별행 수식의 크기입니다. 본문 글자 크기의 몇 배인지 숫자로 적습니다. `1`은 본문 글자와 같은 크기입니다. 빈칸, `1.1em`, `110%`, `0`은 받지 않습니다. |
| Scroll Wide Formulas | 켜짐 | 본문보다 넓은 별행 수식을 수식 안에서 가로로 스크롤합니다. 끄면 Obsidian과 테마가 정하는 대로 보입니다. |

테마나 CSS snippet에 같은 요소(`mjx-container[display="true"]`)를 더 구체적으로 가리키는 규칙이 있으면 그 규칙이 이깁니다. 그때는 설정을 바꿔도 달라지지 않습니다.

## 9. 수식 번호

명령 `Autonumber equations in current file`을 실행하면 노트의 별행 수식에 번호를 매기고, `\tag`의 자리와 인용을 맞춥니다. Ctrl+P에서 실행합니다. 이 장의 표에서 "실행 전"과 "실행 후"는 노트 전체입니다.

### 9.1 번호

기본 설정에서는 번호를 수식을 감싸는 제목으로 정합니다. 제목의 번호 뒤에, 그 제목 아래에서 몇 번째 수식인지를 붙입니다. 사이에는 `.`을 둡니다.

| 실행 전 | 실행 후 | 설명 |
|---|---|---|
| `$$`<br>`x`<br>`$$`<br>`# A`<br>`$$`<br>`y`<br>`$$`<br>`## B`<br>`$$`<br>`z`<br>`$$`<br>`# C`<br>`$$`<br>`w`<br>`$$` | `$$`<br>`x`<br>`\tag{1}`<br>`$$`<br>`# A`<br>`$$`<br>`y`<br>`\tag{1.1}`<br>`$$`<br>`## B`<br>`$$`<br>`z`<br>`\tag{1.1.1}`<br>`$$`<br>`# C`<br>`$$`<br>`w`<br>`\tag{2.1}`<br>`$$` | 첫 제목 위의 수식은 따로 1, 2, …로 셉니다. |
| `### A`<br>`$$`<br>`x`<br>`$$`<br>`# B`<br>`### C`<br>`$$`<br>`y`<br>`$$` | `### A`<br>`$$`<br>`x`<br>`\tag{1.1}`<br>`$$`<br>`# B`<br>`### C`<br>`$$`<br>`y`<br>`\tag{2.1.1}`<br>`$$` | 제목의 단계는 `#`의 개수가 아니라, 그 위에 열려 있는 제목의 수로 정합니다. `#` 바로 아래의 `###`는 2단계입니다. |
| `# A`<br>`## B`<br>`### C`<br>`$$`<br>`x`<br>`$$`<br>`#### D`<br>`$$`<br>`y`<br>`$$` | `# A`<br>`## B`<br>`### C`<br>`$$`<br>`x`<br>`\tag{1.1.1.1}`<br>`$$`<br>`#### D`<br>`$$`<br>`y`<br>`\tag{1.1.1.2}`<br>`$$` | 번호는 네 부분까지입니다: 제목 셋과 수식의 순서. 4단계부터의 제목은 순서를 새로 시작하지 않습니다. |

제목을 어떤 순서로 섞어 적어도 번호는 하나로 정해지고, 두 수식이 같은 번호를 받지 않습니다. 단계를 `#`의 개수가 아니라 감싸는 제목의 수로 정하기 때문입니다. 그래서 단계를 건너뛴 제목이 있어도 번호를 매깁니다.

**제목의 단계 수.** 설정 Number by Headings에서 번호가 제목을 몇 단계까지 따르는지 고릅니다. 고른 단계보다 깊은 제목은 번호에 자리를 더하지 않고, 수식의 순서도 새로 시작하지 않습니다. `# A`, 그 아래 `## B`, 그 아래 `### C`가 있는 노트에서, 각 제목 바로 아래에 있는 수식의 번호는 다음과 같습니다.

| 설정 | `# A` 아래 | `## B` 아래 | `### C` 아래 |
|---|---|---|---|
| `Off` | `1` | `2` | `3` |
| `1 level` | `1.1` | `1.2` | `1.3` |
| `2 levels` | `1.1` | `1.1.1` | `1.1.2` |
| `3 levels` | `1.1` | `1.1.1` | `1.1.1.1` |

| 실행 전 | 실행 후 | 설명 |
|---|---|---|
| `$$`<br>`x`<br>`$$`<br>`# A`<br>`$$`<br>`y`<br>`$$`<br>`## B`<br>`$$`<br>`z`<br>`$$`<br>`# C`<br>`$$`<br>`w`<br>`$$` | `$$`<br>`x`<br>`\tag{1}`<br>`$$`<br>`# A`<br>`$$`<br>`y`<br>`\tag{1.1}`<br>`$$`<br>`## B`<br>`$$`<br>`z`<br>`\tag{1.2}`<br>`$$`<br>`# C`<br>`$$`<br>`w`<br>`\tag{2.1}`<br>`$$` | `1 level`: 위의 첫 예와 같은 노트입니다. `## B` 아래의 수식은 `# A`의 순서를 잇습니다. |
| `$$`<br>`x`<br>`$$`<br>`# A`<br>`$$`<br>`y`<br>`$$`<br>`## B`<br>`$$`<br>`z`<br>`$$`<br>`# C`<br>`$$`<br>`w`<br>`$$` | `$$`<br>`x`<br>`\tag{1}`<br>`$$`<br>`# A`<br>`$$`<br>`y`<br>`\tag{2}`<br>`$$`<br>`## B`<br>`$$`<br>`z`<br>`\tag{3}`<br>`$$`<br>`# C`<br>`$$`<br>`w`<br>`\tag{4}`<br>`$$` | `Off`: 제목과 관계없이 노트의 처음부터 끝까지 차례로 셉니다. |

**첫 제목의 번호.** 노트의 첫 제목이 `# 0. Basics`처럼 숫자와 마침표로 시작하면, 제목을 그 숫자부터 셉니다. 설정 Start From the First Heading's Number를 끄면 언제나 1부터 셉니다.

| 실행 전 | 실행 후 | 설명 |
|---|---|---|
| `# 0. Basics`<br>`$$`<br>`x`<br>`$$`<br>`# 1. Method`<br>`$$`<br>`y`<br>`$$` | `# 0. Basics`<br>`$$`<br>`x`<br>`\tag{0.1}`<br>`$$`<br>`# 1. Method`<br>`$$`<br>`y`<br>`\tag{1.1}`<br>`$$` | 0부터 셉니다. |
| `# 3. Method`<br>`$$`<br>`x`<br>`$$`<br>`## 3.1 Setup`<br>`$$`<br>`y`<br>`$$`<br>`# Results`<br>`$$`<br>`z`<br>`$$` | `# 3. Method`<br>`$$`<br>`x`<br>`\tag{3.1}`<br>`$$`<br>`## 3.1 Setup`<br>`$$`<br>`y`<br>`\tag{3.1.1}`<br>`$$`<br>`# Results`<br>`$$`<br>`z`<br>`\tag{4.1}`<br>`$$` | 읽는 것은 첫 제목 하나입니다. 그 뒤의 제목은 적힌 숫자와 관계없이 하나씩 올라갑니다. |
| `$$`<br>`x`<br>`$$`<br>`# 0. Basics`<br>`$$`<br>`y`<br>`$$` | `$$`<br>`x`<br>`\tag{1}`<br>`$$`<br>`# 0. Basics`<br>`$$`<br>`y`<br>`\tag{0.1}`<br>`$$` | 첫 제목 위의 수식은 이때도 따로 1, 2, …로 셉니다. |
| `# 1.2 Setup`<br>`$$`<br>`x`<br>`$$` | `# 1.2 Setup`<br>`$$`<br>`x`<br>`\tag{1.1}`<br>`$$` | 소수점이 있는 번호는 읽지 않습니다. |

- 숫자는 Markdown의 번호 목록과 같은 모양일 때만 읽습니다: 숫자, 마침표, 그 뒤의 공백이나 줄의 끝. 자릿수도 Markdown이 번호로 읽는 아홉 자리까지입니다. `# 1.2 Setup`은 장이 아니라 그 안의 절을 가리키는 번호이고, `# 2024 in review`와 `# 3 reasons`는 제목의 글이 숫자로 시작한 것일 수 있어서 읽지 않습니다.
- 세지 않는 제목(인용문과 callout 안, 주석 안, 코드 안)은 첫 제목이 될 수 없습니다.
- Number by Headings가 `Off`이면 제목을 세지 않으므로 이 설정은 쓰이지 않습니다.
- 설정을 바꾼 뒤 명령을 다시 실행하면 번호와 인용이 새 방식으로 바뀝니다.
- 번호를 받는 것은 행 하나이거나 수식 전체이고, 번호는 하나씩입니다. 여러 행에 `\tag`가 있으면 위에서부터 차례로 번호를 받습니다.
- 한 행에 `\tag`가 둘 이상 있으면 번호 하나로 합칩니다. MathJax는 한 행의 두 번째 `\tag`를 오류로 보고 수식을 그리지 않기 때문입니다. 합쳐진 `\tag`를 가리키던 인용은 모두 그 번호를 따라갑니다.
- 인용문과 callout 안의 제목, 주석 안의 제목은 세지 않습니다. frontmatter의 `# `도 제목이 아닙니다.

### 9.2 `\tag`의 자리

- `\tag`는 항상 새 줄의 맨 앞에 둡니다. 그 행의 `\\`는 `\tag` 뒤에 한 칸 띄우고 둡니다.
- 맨 밑에 번호가 없는 수식에는 번호를 하나 붙입니다. 안에 `\tag`를 둘 수 있는 환경에서는 `\end` 앞에, 그 밖의 수식에서는 수식의 끝에 붙입니다.
- 이미 있는 `\tag`는 그 행에 그대로 두고 줄만 맞춥니다. 빈 `\tag{}`도, 번호가 아닌 이름도 번호로 바뀝니다.

| 실행 전 | 실행 후 | 설명 |
|---|---|---|
| `$$x$$` | `$$`<br>`x`<br>`\tag{1}`<br>`$$` | 한 줄에 적은 수식은 네 줄로 나눕니다. |
| `$$`<br>`\begin{align*}`<br>`a &= b \\`<br>`c &= d`<br>`\end{align*}`<br>`$$` | `$$`<br>`\begin{align*}`<br>`a &= b \\`<br>`c &= d`<br>`\tag{1}`<br>`\end{align*}`<br>`$$` | 행마다 번호를 둘 수 있는 환경에서는 마지막 행에 붙입니다. |
| `$$`<br>`f = \begin{cases}`<br>`a \\`<br>`b`<br>`\end{cases}`<br>`$$` | `$$`<br>`f = \begin{cases}`<br>`a \\`<br>`b`<br>`\end{cases}`<br>`\tag{1}`<br>`$$` | 번호가 하나뿐인 수식에서는 끝에 붙입니다. |
| `$$`<br>`\begin{align*}`<br>`a &= b \tag{} \\[0.5em]`<br>`c &= d`<br>`\end{align*}`<br>`$$` | `$$`<br>`\begin{align*}`<br>`a &= b`<br>`\tag{1} \\[0.5em]`<br>`c &= d`<br>`\tag{2}`<br>`\end{align*}`<br>`$$` | 중간 행에 적어 둔 `\tag`는 그 행의 번호가 되고, 맨 밑에는 다음 번호가 붙습니다. |
| `$$`<br>`\begin{align*}`<br>`a &= b \tag{A} \tag{B} \\`<br>`c &= d`<br>`\end{align*}`<br>`$$` | `$$`<br>`\begin{align*}`<br>`a &= b`<br>`\tag{1} \\`<br>`c &= d`<br>`\tag{2}`<br>`\end{align*}`<br>`$$` | 한 행의 `\tag` 둘은 번호 하나가 됩니다. |
| `$$`<br>`\begin{align*}`<br>`a &= b \tag \\`<br>`c &= d`<br>`\end{align*}`<br>`$$` | `$$`<br>`\begin{align*}`<br>`a &= b`<br>`\tag{1} \\`<br>`c &= d`<br>`\tag{2}`<br>`\end{align*}`<br>`$$` | 번호를 적지 않은 `\tag`입니다. 뒤의 `\\`는 지우지 않습니다. |
| `$$`<br>`\begin{align*}`<br>`a &= b \\`<br>`c &= d`<br>`\end{align*}`<br>`\tag{eq}`<br>`$$` | `$$`<br>`\begin{align*}`<br>`a &= b \\`<br>`c &= d`<br>`\end{align*}`<br>`\tag{1}`<br>`$$` | `\end` 뒤에 적어 둔 `\tag`는 그 자리에 둡니다. 이 번호는 수식 전체의 가운데 높이에 그려집니다. |
| `$$`<br>`\begin{align*}`<br>`a &= b \\`<br>`c &= d \\`<br>`\end{align*}`<br>`$$` | `$$`<br>`\begin{align*}`<br>`a &= b \\`<br>`c &= d`<br>`\tag{1} \\`<br>`\end{align*}`<br>`$$` | 마지막 `\\` 뒤의 빈 행에 있는 번호는 MathJax가 그리지 않으므로, `\\` 앞의 행에 붙입니다. |
| `$$`<br>`\begin{aligned}`<br>`a &= b \tag{1} \\`<br>`c &= d`<br>`\end{aligned}`<br>`$$` | `$$`<br>`\begin{aligned}`<br>`a &= b \\`<br>`c &= d`<br>`\end{aligned}`<br>`\tag{1}`<br>`$$` | `aligned` 안의 `\tag`는 MathJax에서 오류이므로 밖으로 옮깁니다. |
| `> $$x$$`<br>*(빈 줄)*<br>`- $$y$$` | `> $$`<br>`> x`<br>`> \tag{1}`<br>`> $$`<br>*(빈 줄)*<br>`- $$`<br>`  y`<br>`  \tag{2}`<br>`  $$` | 인용문, callout, 목록 안에서는 줄의 앞부분을 그대로 이어 갑니다. |

- 안에 `\tag`를 둘 수 있는 환경: `align`, `alignat`, `gather`, `eqnarray`, `multline`, `equation`과 각각의 `*`, 그리고 `flalign`, `xalignat`
- `multline`과 `equation`은 행이 여러 개여도 번호가 하나입니다. 어느 행에든 `\tag`가 있으면 그것을 `\end` 앞으로 옮기고, 새로 붙이지 않습니다.
- `\tag*{…}`의 별표와 `\tag 1`처럼 중괄호 없이 적은 것도 `\tag`로 읽습니다. 별표는 남깁니다.
- 중괄호 없이 적은 번호는 글자 하나나 숫자 하나뿐입니다. 그 밖의 것 앞에 있는 `\tag`는 번호를 적지 않은 `\tag`로 읽고, 뒤의 것은 수식에 남깁니다. MathJax는 `\tag` 뒤에 오는 것을 무엇이든 번호로 삼아서 `\\`나 `\end`도 삼키는데, 그대로 따르면 번호를 넣을 때 그것이 지워지기 때문입니다.
- 마지막 `\\` 뒤의 빈 행은 행으로 세지 않습니다. 거기에 적어 둔 `\tag`와 `\notag`는 앞 행의 것으로 읽습니다. 주석만 있는 행도 빈 행입니다. MathJax가 주석을 읽지 않기 때문입니다. 주석 안에 적힌 `\tag`와 `\\`도 읽지 않습니다(4.7).
- `\tag{`의 중괄호가 닫히지 않았으면 `\tag`로 읽지 않습니다. 닫는 중괄호가 없으면 뒤의 수식이 모두 번호의 이름으로 읽혀서, 번호를 넣을 때 지워지기 때문입니다.

### 9.3 `\notag`

`\notag`가 있는 행에는 번호를 붙이지 않습니다. 맨 밑에 두면 수식의 끝에 번호가 붙지 않습니다.

| 실행 전 | 실행 후 | 설명 |
|---|---|---|
| `$$`<br>`x`<br>`\notag`<br>`$$` | *(그대로)* | 번호가 없는 수식. 세지도 않습니다. |
| `$$`<br>`\begin{align*}`<br>`a &= b`<br>`\tag{} \\`<br>`c &= d`<br>`\notag`<br>`\end{align*}`<br>`$$` | `$$`<br>`\begin{align*}`<br>`a &= b`<br>`\tag{1} \\`<br>`c &= d`<br>`\notag`<br>`\end{align*}`<br>`$$` | 중간 행에만 번호를 두는 수식 |
| `$$`<br>`\begin{align*}`<br>`a &= b \notag \\`<br>`c &= d`<br>`\end{align*}`<br>`$$` | `$$`<br>`\begin{align*}`<br>`a &= b \notag \\`<br>`c &= d`<br>`\tag{1}`<br>`\end{align*}`<br>`$$` | 중간 행의 `\notag`는 그 행에만 해당하므로, 맨 밑에는 번호가 붙습니다. |

- 중간 행은 `\tag`를 적어 둔 행만 번호를 받습니다. 그래서 `\notag`는 수식의 맨 밑에 한 번만 적으면 됩니다.
- `cases`처럼 번호가 하나뿐인 수식에서는 `\notag`가 어디에 있든 번호를 붙이지 않습니다.
- `\nonumber`는 `\notag`의 옛 이름이므로 똑같이 읽습니다.
- `\tag`와 `\notag`가 한 행에 함께 있으면 그 행은 그대로 둡니다. MathJax는 둘 중 뒤에 적은 것을 따릅니다.

### 9.4 번호를 매기지 않는 수식

| 실행 전 | 실행 후 | 알림 |
|---|---|---|
| `%%`<br>`$$`<br>`x`<br>`$$`<br>`%%`<br>`$$`<br>`y`<br>`$$` | `%%`<br>`$$`<br>`x`<br>`$$`<br>`%%`<br>`$$`<br>`y`<br>`\tag{1}`<br>`$$` | `Numbered 1 equation.` |
| ```` ``` ````<br>`$$`<br>`x`<br>`$$`<br>```` ``` ````<br>`$$`<br>`y`<br>`$$` | ```` ``` ````<br>`$$`<br>`x`<br>`$$`<br>```` ``` ````<br>`$$`<br>`y`<br>`\tag{1}`<br>`$$` | `Numbered 1 equation.` |
| `where $$x$$ holds`<br>`$$`<br>`y`<br>`$$` | `where $$x$$ holds`<br>`$$`<br>`y`<br>`\tag{1}`<br>`$$` | `Numbered 1 equation.`<br>`Skipped the equation on line 1: it shares a line with text.` |
| `$$`<br>`x`<br>`$$`<br>*(빈 줄)*<br>`$$`<br>`y`<br>*(빈 줄)*<br>`text` | *(그대로)* | `The $$ on line 5 is never closed. No equation was numbered.` |

- `%%` 주석, `<!-- -->`, 코드 블록, frontmatter 안의 수식은 번호를 받지 않고, 세지도 않습니다.
- 각주 안의 수식도 번호를 받지 않고, 세지도 않습니다. 각주는 `[^이름]:`으로 시작하는 줄부터 다음 빈 줄까지이고, 빈 줄 뒤에도 네 칸이나 탭으로 들여 쓴 줄은 각주에 속합니다. 각주의 글 사이에 `글$$…$$글`처럼 적은 수식도, `[^1]:$$x$$`처럼 붙여 쓴 수식도 같습니다. 이런 수식은 번호 목록과 미리보기에도 나오지 않습니다.
- 글과 같은 줄에 있는 수식과 표 안의 수식은 건너뛰고, 알림이 그 줄을 알려 줍니다.
- 빈 수식은 건너뜁니다.
- 닫히지 않은 `$$`가 있으면 노트를 바꾸지 않습니다.

### 9.5 인용

수식의 번호가 바뀌면 그 수식을 가리키는 `$\ref{eq:…}$`도 함께 바뀝니다.

| 실행 전 | 실행 후 | 알림 |
|---|---|---|
| `See $\ref{eq:7}$.`<br>`$$`<br>`x`<br>`\tag{7}`<br>`$$` | `See $\ref{eq:1}$.`<br>`$$`<br>`x`<br>`\tag{1}`<br>`$$` | `Numbered 1 equation.`<br>`Updated 1 citation in this note.` |
| `$\ref{eq:6, 4}$ and $\ref{eq:4~6}$`<br>`$$`<br>`x`<br>`\tag{4}`<br>`$$`<br>`$$`<br>`y`<br>`\tag{5}`<br>`$$`<br>`$$`<br>`z`<br>`\tag{6}`<br>`$$` | `$\ref{eq:3, 1}$ and $\ref{eq:1~3}$`<br>`$$`<br>`x`<br>`\tag{1}`<br>`$$`<br>`$$`<br>`y`<br>`\tag{2}`<br>`$$`<br>`$$`<br>`z`<br>`\tag{3}`<br>`$$` | `Numbered 3 equations.`<br>`Updated 2 citations in this note.` |
| `$\ref{eq:5}$`<br>`$$`<br>`x`<br>`\tag{5}`<br>`$$`<br>`$$`<br>`y`<br>`\tag{5}`<br>`$$` | `$\ref{eq:1}$`<br>`$$`<br>`x`<br>`\tag{1}`<br>`$$`<br>`$$`<br>`y`<br>`\tag{2}`<br>`$$` | `Numbered 2 equations.`<br>`Updated 1 citation in this note.`<br>`More than one equation had the number 5. Its citations now point to the first one.` |
| `$\ref{eq:1,2}$ and $\ref{eq: 1 ,  2 }$`<br>`$$`<br>`x`<br>`\tag{1}`<br>`$$`<br>`$$`<br>`y`<br>`\tag{2}`<br>`$$` | `$\ref{eq:1, 2}$ and $\ref{eq:1, 2}$`<br>`$$`<br>`x`<br>`\tag{1}`<br>`$$`<br>`$$`<br>`y`<br>`\tag{2}`<br>`$$` | `All 2 equations have their numbers already.`<br>`Updated 2 citations in this note.` |
| `$\ref{eq:7}$ and $(\ref{eq:7})$`<br>`$$`<br>`x`<br>`\tag{7}`<br>`$$` | `$\ref{eq:1}$ and $(\ref{eq:7})$`<br>`$$`<br>`x`<br>`\tag{1}`<br>`$$` | `Numbered 1 equation.`<br>`Updated 1 citation in this note.` |
| `$\ref{eq:2}$ and $\ref{eq:3}$`<br>`$$`<br>`x`<br>`\tag{1}`<br>`$$`<br>`$$`<br>`z`<br>`\tag{3}`<br>`$$` | `$\ref{eq:2}$ and $\ref{eq:2}$`<br>`$$`<br>`x`<br>`\tag{1}`<br>`$$`<br>`$$`<br>`z`<br>`\tag{2}`<br>`$$` | `Numbered 2 equations.`<br>`Updated 1 citation in this note.`<br>`A citation on line 1 named a number that no equation had. An equation has it now.` |

- 고치는 것은 인용(10.1)뿐입니다. 인용은 인라인 수식 전체가 `\ref{eq:…}` 하나인 것입니다. 표의 다섯째 예의 `$(\ref{eq:7})$`처럼 다른 것이 섞인 수식 안의 `\ref`는 고치지 않습니다. 그런 `\ref`는 화면에서도 인용이 아니어서 MathJax가 `???`로 그리므로, 번호를 따라가게 할 것이 없습니다. 괄호는 `$` 밖에 적습니다([editing-rules.md](editing-rules.md) 3.10).
- 목록 `1.1, 1.2`와 범위 `1.1~3`도 고칩니다. 범위는 풀어서 고친 뒤, 이어지는 번호끼리 다시 묶습니다.
- 다른 노트는 이 노트의 수식을 `[^1]: [[노트]]`라는 각주와 `$\ref{eq:1^{1.1}}$`로 인용합니다. 이 노트를 링크한 노트에서 그런 인용을 찾아 고칩니다.
- 같은 번호가 두 수식에 있었으면 인용은 첫 수식을 따라가고, 알림으로 알려 줍니다.
- 수식이 없는 번호를 가리키던 인용은 번호를 다시 매긴 뒤 다른 수식을 가리킬 수 있습니다. 표의 마지막 예는 2번 수식을 지운 노트입니다. 3번 수식이 2번이 되면서, 남아 있던 `$\ref{eq:2}$`가 그 수식을 가리키게 됩니다. 이런 인용이 있는 줄을 알림이 알려 줍니다. 다른 노트의 인용이면 그 노트의 경로를 알려 줍니다.
- 번호가 하나도 바뀌지 않는 범위는 풀었다가 다시 묶지 않습니다.
- 이 노트의 인용은 공백도 바로잡습니다. 쉼표 뒤에 한 칸을 두고, 그 밖의 공백은 지웁니다(11.3). 번호가 바뀌지 않는 인용도 같습니다. 붙여 넣은 인용과 예전에 적은 인용이 이렇게 한 모양이 됩니다. 다른 노트의 인용은 번호만 고칩니다.
- 코드 블록과 인라인 코드 안의 `\ref`는 고치지 않습니다. 한 줄에서 무엇이 코드이고 무엇이 수식인지는 앞에서부터 읽어, 먼저 시작한 쪽이 그 안의 글자를 가집니다. 그래서 코드 안의 `$`는 수식을 열지 않고, 붙여 쓴 인용 `$\ref{eq:1}$$\ref{eq:2}$`는 둘로 읽습니다. caption(14장)도 같은 방법으로 읽습니다.

### 9.6 되돌리기와 커서

- 편집 모드에서는 이 노트가 편집기 안에서 한 번에 바뀌므로, Ctrl+Z 한 번으로 실행 전으로 돌아갑니다.
- 바뀌지 않는 글자는 건드리지 않으므로, 커서는 실행 전에 있던 자리에 남습니다.
- 읽기 모드에서는 편집기가 없으므로 노트의 파일을 직접 고칩니다. 이때는 Ctrl+Z로 돌아가지 않습니다. 바뀌는 것이 없으면 파일을 쓰지 않습니다.
- 다른 노트의 인용은 그 파일에 바로 적습니다. Ctrl+Z로 돌아가지 않으므로, 알림이 고친 노트의 수를 알려 줍니다.
- 파일의 줄바꿈이 Windows 방식(CRLF)이면 고친 뒤에도 그 방식입니다.

### 9.7 `tag`와 `notag` 치기

`tag`와 `notag`는 새 줄에서 시작합니다. 번호는 비워 두어도 됩니다.

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `x‸` | `tag` | `x`<br>`\tag{‸}` | 식 뒤에서 치면 줄을 바꿉니다. 커서는 중괄호 안에 있습니다. |
| `x‸` | `tag1.1` Tab | `x`<br>`\tag{1.1}‸` | Tab을 누르면 중괄호 밖으로 나갑니다. |
| `x`<br>`‸` | `tag` | `x`<br>`\tag{‸}` | 빈 줄에서 치면 그 줄에 넣습니다. |
| `\begin{align*}`<br>`a &= b‸ \\`<br>`c &= d`<br>`\end{align*}` | `tag` | `\begin{align*}`<br>`a &= b`<br>`\tag{‸} \\`<br>`c &= d`<br>`\end{align*}` | 행의 `\\`는 `\tag` 뒤에 남습니다. |
| `x‸` | `notag` | `x`<br>`\notag‸` |  |

- 백슬래시를 붙여 직접 친 `\tag`는 줄을 바꾸지 않습니다. 번호를 매길 때 새 줄로 옮깁니다.

## 10. 인용 표시

`$\ref{eq:1.1}$`처럼 수식을 인용한 곳은 `Eq. 1.1`로 보입니다. 노트의 글자는 바뀌지 않습니다.

### 10.1 표기

`Eq. ` 뒤에 `\tag{}` 안의 번호를 그대로 적습니다. 아래 표는 노트에 1.1, 1.2, 1.3, 1.5, 2.1이 있을 때입니다.

| 소스 | 화면 | 설명 |
|---|---|---|
| `$\ref{eq:1.1}$` | Eq. 1.1 |  |
| `$\ref{eq:1.1, 1.3}$` | Eq. 1.1, 1.3 | 여러 번호는 쉼표와 공백 한 칸으로 나열합니다. `Eq.`는 한 번만 씁니다. |
| `$\ref{eq:1.1, 1.2}$` | Eq. 1.1, 1.2 | 이어지는 번호가 둘이면 나열합니다. |
| `$\ref{eq:1.1, 1.2, 1.3}$` | Eq. 1.1-1.3 | 셋 이상 이어지면 범위로 묶습니다. |
| `$\ref{eq:1.1, 1.2, 1.3, 1.5}$` | Eq. 1.1-1.3, 1.5 |  |
| `$\ref{eq:1.5, 1.1, 1.2, 1.3}$` | Eq. 1.5, 1.1-1.3 | 적은 순서를 지킵니다. |
| `$\ref{eq:1.1~3}$` | Eq. 1.1-1.3 | 직접 적은 범위도 풀어서 같은 규칙으로 보입니다. |
| `$\ref{eq:1.1~2}$` | Eq. 1.1, 1.2 |  |
| `$\ref{eq:1.3, 1.5, 2.1}$` | Eq. 1.3, 1.5, 2.1 | 마지막 숫자가 1씩 커질 때만 이어진다고 봅니다. |

- 인라인 수식 전체가 `\ref{eq:…}` 하나일 때만 인용입니다. 앞뒤의 공백을 빼면 수식이 `\ref{`로 시작하고, 그 중괄호를 닫는 `}`로 끝나며, 중괄호 안이 `eq:`로 시작하는 것입니다. `$x \ref{eq:1.1}$`처럼 다른 것이 섞인 수식과 닫는 중괄호가 빠진 `$\ref{eq:1.1$`은 인용이 아니고, MathJax가 그립니다.
- 인용의 정의는 이것 하나입니다. 인용 표시, 번호 목록과 인용 안의 키(11장), 미리보기(12장), 번호를 고치는 `Autonumber equations in current file`(9.5)이 모두 같은 수식을 인용으로 봅니다. 그래서 화면에 `Eq. 1.1`로 보이는 것만 목록이 열리고 번호가 고쳐집니다.
- 별행 수식 안의 `\ref`는 바꾸지 않습니다.
- 다른 노트의 수식을 인용한 `$\ref{eq:b^{2.1.3}}$`의 표시는 13장에 있습니다.

### 10.2 수식이 없는 번호

노트의 어느 수식에도 없는 번호는 `???`로 보입니다. 아래 표도 노트에 1.1, 1.2, 1.3, 1.5, 2.1이 있을 때입니다.

| 소스 | 화면 | 설명 |
|---|---|---|
| `$\ref{eq:9.9}$` | Eq. ??? |  |
| `$\ref{eq:1.1, 9.9}$` | Eq. 1.1, ??? | 없는 번호만 `???`가 됩니다. |
| `$\ref{eq:1.1, 1.2, 9.9, 1.3}$` | Eq. 1.1, 1.2, ???, 1.3 | `???`를 건너서 묶지 않습니다. |
| `$\ref{eq:1.3~5}$` | Eq. 1.3, ???, 1.5 | 범위 안의 없는 번호도 드러납니다. |
| `$\ref{eq:1.1~1.3}$` | Eq. ??? | 범위는 `1.1~3`처럼 `~` 뒤에 마지막 숫자만 적습니다. 번호 전체를 적은 것은 범위로 읽지 않습니다. |
| `$\ref{eq:1.1-1.3}$` | Eq. ??? | 화면의 `1.1-1.3`은 보이는 모양입니다. 소스에서는 `~`만 범위입니다. |
| `$\ref{eq:}$` | Eq. ??? | 번호를 적지 않은 인용입니다. |

- 수식의 번호가 생기거나 사라지면 인용도 바로 바뀝니다. 편집 모드에서는 글자를 칠 때마다, 읽기 모드에서는 노트가 저장될 때 바뀝니다.
- `Autonumber equations in current file`을 실행하면 알림이 그런 인용이 있는 줄을 알려 줍니다(17장).
- 번호가 있는지는 `\tag`가 적혀 있는지로 판단합니다. 주석과 코드 블록 안의 수식은 세지 않습니다(9.4).

### 10.3 모양

인용은 MathJax가 그리는 수식 대신 그 자리에 놓이는 보통 글자입니다.

- 글꼴과 크기는 주변 글을 따릅니다. 읽기 모드와 Live Preview 모두 Obsidian에서 지정한 본문 글꼴로 나옵니다.
- 색은 Obsidian의 강조 색이고, `???`는 Obsidian의 오류 색입니다. 설정의 Equation Citations에서 각각 바꿀 수 있습니다. 색 팔레트의 이름(8.3)이나 CSS 색을 적거나, 옆의 색상 선택기로 고릅니다. 칸을 비우면 Obsidian의 색으로 돌아갑니다.
- 앞뒤에 여백이 없습니다. `($\ref{eq:1.1}$).`은 `(Eq. 1.1).`로 보입니다.
- `Eq. 1.1`과 `1.1-1.3` 안에서는 줄이 바뀌지 않습니다. 여러 번호를 나열하면 쉼표 뒤에서만 줄이 바뀝니다.

### 10.4 보이는 곳

Obsidian이 인라인 수식을 그리는 곳이면 어디서나 보입니다.

| 곳 | 동작 |
|---|---|
| 읽기 모드 | 본문, 인용문, callout, 목록, 표, 각주에서 보입니다. |
| Live Preview | 같은 곳에서 보입니다. 커서가 인용 안에 있으면 인라인 수식처럼 `$\ref{eq:1.1}$` 원문이 보입니다. |
| 소스 모드 | 원문 그대로입니다. |

- 치는 방법은 6장의 `Eq. `입니다. `(Eq.` Space `1.1` Tab을 누르면 `($\ref{eq:1.1}$)`이 되고 커서는 닫는 괄호 뒤로 가며, 화면에는 `(Eq. 1.1)`로 보입니다.
- Live Preview에서는 좁은 폭에서 `(`나 `.`이 인용과 다른 줄에 놓일 수 있습니다. 인라인 수식도 같습니다. 읽기 모드에서는 떨어지지 않습니다.
- 플러그인을 끄면 Obsidian이 그리던 대로 `???`로 돌아갑니다.
- 번호는 목록에서 고를 수 있습니다(11장).
- 인용 위에 마우스를 올리면 인용한 수식이 보입니다(12장).

## 11. 번호 자동 완성

인용 `$\ref{eq:…}$` 안에서 번호를 치면 노트의 수식이 목록으로 나오고, 그중 하나를 골라 넣습니다. Live Preview와 소스 모드에서 모두 동작합니다.

### 11.1 목록

커서가 인용(10.1)의 중괄호 안에 있을 때 글자를 치면 목록이 열립니다. 본문에서 `Eq. `(6장)을 쳐서 틀이 들어간 직후에도 열립니다. 커서만 옮겨서는 열리지 않습니다.

- 항목마다 위 오른쪽에 `Eq. 1.1`이 수식의 글꼴로 조금 작게 나오고, 그 아래에 수식이 그려집니다. 번호는 위에 있으므로 수식은 `\tag` 없이 그립니다.
- 순서는 노트의 순서입니다. 친 글자로 시작하는 번호만 남습니다.
- 인용에 이미 적은 번호는 나오지 않습니다.
- 같은 번호가 두 수식에 있으면 앞의 수식만 나옵니다. 인용이 가리키는 것도 앞의 수식입니다(9.5).
- 주석과 코드 블록 안의 수식은 나오지 않습니다(9.4). 다른 노트의 수식은 각주의 이름을 치면 나옵니다(13.4).
- 인용이 아닌 수식에서는 목록이 열리지 않습니다. 닫는 중괄호를 지운 `$\ref{eq:1.1$`과 다른 것이 섞인 `$x = \ref{eq:1.1}$`이 그렇습니다. 어디까지가 번호인지 알 수 없는 곳에서 고르면 그 뒤의 글이 번호로 읽혀 지워질 수 있기 때문입니다.
- 고른 번호는 커서가 있는 번호의 자리에만 들어갑니다. 번호는 쉼표와 쉼표 사이이고, 인용의 중괄호 밖의 글은 바뀌지 않습니다.

아래 표는 노트에 1.1, 1.2, 1.3, 1.1.1, 2가 있을 때입니다.

| 치는 것 | 노트 | 목록 | 설명 |
|---|---|---|---|
| `Eq.` Space | `$\ref{eq:‸}$` | Eq. 1.1, Eq. 1.2, Eq. 1.3, Eq. 1.1.1, Eq. 2 |  |
| `Eq.` Space `1.` | `$\ref{eq:1.‸}$` | Eq. 1.1, Eq. 1.2, Eq. 1.3, Eq. 1.1.1 |  |
| `Eq.` Space `1.1` | `$\ref{eq:1.1‸}$` | Eq. 1.1, Eq. 1.1.1 |  |
| `Eq.` Space `2` | `$\ref{eq:2‸}$` | Eq. 2 |  |
| `Eq.` Space `9` | `$\ref{eq:9‸}$` | *(닫힘)* | 맞는 번호가 없으면 목록이 없습니다. |
| `Eq.` Space `1.1` → Backspace `1` | `$\ref{eq:1.11‸$` | *(닫힘)* | 닫는 중괄호를 지우면 인용이 아니므로, 글자를 쳐도 목록이 없습니다. |

**번호가 여러 개인 수식.** 한 수식에 `\tag`가 둘 이상이면 항목마다 수식 전체를 그리되, 그 번호가 가리키는 행만 또렷하고 나머지 행은 흐립니다. 번호가 하나뿐인 수식은 전체가 또렷합니다. `\end{align*}` 뒤에 적은 `\tag`는 수식 전체를 가리키므로, 그 항목에서는 흐린 행이 없습니다.

### 11.2 키

| 키 | 동작 |
|---|---|
| ↑ ↓ | 선택을 옮깁니다. 처음에는 맨 위 항목이 선택되어 있습니다. |
| Enter | 선택된 번호를 넣고 목록을 닫습니다. 항목을 눌러도 같습니다. |
| Esc | 목록만 닫습니다. 노트와 커서는 그대로입니다. |
| Tab | 목록이 열려 있어도 고르지 않고, 평소처럼 인용 밖으로 나갑니다(6장). |

| 치는 것 | 노트 | 목록 | 설명 |
|---|---|---|---|
| `Eq.` Space Enter | `$\ref{eq:1.1‸}$` | *(닫힘)* |  |
| `Eq.` Space ↓ ↓ Enter | `$\ref{eq:1.3‸}$` | *(닫힘)* |  |
| `Eq.` Space ↑ Enter | `$\ref{eq:2‸}$` | *(닫힘)* | 맨 위에서 ↑는 맨 아래로 갑니다. |
| `Eq.` Space `1.` ↓ Enter Tab | `$\ref{eq:1.2}$‸` | *(닫힘)* |  |
| `(Eq.` Space Enter Tab | `($\ref{eq:1.1}$)‸` | *(닫힘)* |  |
| `Eq.` Space `1.` Tab | `$\ref{eq:1.}$‸` | *(닫힘)* | Tab은 고르지 않습니다. |
| `Eq.` Space `1.` Esc | `$\ref{eq:1.‸}$` | *(닫힘)* |  |
| `Eq.` Space `1.2` ← Enter | `$\ref{eq:1.1‸}$` | *(닫힘)* | 번호 가운데에서 고르면 번호 전체가 바뀝니다. 목록은 커서 앞의 `1.`으로 거릅니다. |

- 고른 뒤에는 목록이 닫혀 있습니다. 글자를 다시 치면 열립니다.

### 11.3 여러 번호

`\ref{eq:…}` 안의 공백은 쉼표 뒤의 한 칸뿐입니다. 화면에 `Eq. 1.1, 1.3`으로 보이는 그대로 적는 것이고([editing-rules.md](editing-rules.md) 3.10), 공백을 치는 방법에 따라 같은 인용이 다르게 적히지 않게 합니다.

- `,`를 치면 `, `가 되고, 목록이 다시 열립니다.
- Space는 인용 안 어디에서도 아무것도 넣지 않습니다.
- `, ` 뒤의 Backspace는 쉼표와 공백을 함께 지웁니다.

| 치는 것 | 노트 | 목록 | 설명 |
|---|---|---|---|
| `Eq.` Space Enter `,` | `$\ref{eq:1.1, ‸}$` | Eq. 1.2, Eq. 1.3, Eq. 1.1.1, Eq. 2 |  |
| `Eq.` Space Enter `,` Space | `$\ref{eq:1.1, ‸}$` | Eq. 1.2, Eq. 1.3, Eq. 1.1.1, Eq. 2 | Space는 넣지 않습니다. |
| `Eq.` Space `1.1` Space | `$\ref{eq:1.1‸}$` | Eq. 1.1, Eq. 1.1.1 | 번호 뒤에서도 같습니다. |
| `Eq.` Space Enter `,` Enter `,` Enter Tab `.` | `$\ref{eq:1.1, 1.2, 1.3}$.‸` | *(닫힘)* |  |
| `Eq.` Space `1.1,1.3` Tab | `$\ref{eq:1.1, 1.3}$‸` | *(닫힘)* | 번호를 손으로 쳐도 같습니다. |
| `Eq.` Space Enter `,` Backspace | `$\ref{eq:1.1‸}$` | Eq. 1.1, Eq. 1.1.1 | 쉼표와 공백을 함께 지웁니다. |

- 이 동작은 인용(10.1) 안에서만 있습니다. 다른 수식과 본문의 쉼표와 공백은 그대로입니다. 닫는 중괄호가 빠졌거나 다른 것이 섞여 인용이 아닌 수식에서도 그대로입니다.
- 붙여 넣은 인용의 공백은 `Autonumber equations in current file`이 바로잡습니다(9.5).

### 11.4 목록의 크기

설정의 Equation Citations에서 정합니다. 값은 픽셀 수이고, 단위 없이 숫자만 적습니다.

| 설정 | 기본값 | 동작 |
|---|---|---|
| List Width | 비어 있음 | 비워 두면 목록은 가장 넓은 수식에 맞는 너비가 되어, 가로 스크롤바가 생기지 않습니다. 숫자를 적으면 그 너비가 되고, 넘치는 수식에는 항목마다 가로 스크롤바가 생깁니다. |
| List Height | 400 | 목록은 이 높이를 넘지 않습니다. 넘치면 세로 스크롤바가 생깁니다. 비워 두면 Obsidian이 정하는 높이입니다. |

- 숫자가 아닌 값을 적으면 칸 아래에 알림이 나오고, 그 값은 쓰이지 않습니다.

## 12. 인용 미리보기와 이동

`Eq. 1.1, 1.3`처럼 그려진 인용(10장) 위에 마우스를 올리면 인용한 수식을 작은 창으로 보여 줍니다. 그 창에서 수식을 클릭하면 노트가 그 수식으로 이동하고, 돌아가는 버튼이 생깁니다. Live Preview와 읽기 모드에서 모두 동작합니다.

### 12.1 미리보기

| 동작 | 결과 |
|---|---|
| 인용 위에 마우스를 올리고 약 0.3초 머무름 | 인용 바로 아래에 창이 뜹니다. Ctrl은 필요 없습니다. |
| 0.3초가 되기 전에 마우스가 인용을 벗어남 | 아무것도 뜨지 않습니다. |
| 마우스를 창 안으로 옮김 | 창이 유지됩니다. |
| 마우스가 인용과 창을 모두 벗어남 | 창이 닫힙니다. |
| 키를 누름, 다른 곳을 클릭함, 노트를 스크롤함 | 창이 닫힙니다. 창 안에서의 스크롤은 닫지 않습니다. Ctrl, Shift, Alt만 누른 것도 닫지 않습니다. |

- 창에는 인용이 적은 순서대로 수식이 하나씩 나옵니다. 범위 `1.1~3`은 그 안의 번호 모두입니다.
- 항목의 모양은 번호를 고르는 목록(11.1)과 같습니다. 오른쪽 위에 `Eq. 1.1`이 있고 그 아래에 수식이 `\tag` 없이 그려집니다. 번호가 여러 개인 수식은 그 번호가 가리키는 행만 또렷합니다.
- 수식이 없는 번호(`???`)는 항목이 없습니다. 인용의 번호가 모두 그런 번호이면 창이 뜨지 않습니다.
- 창의 너비는 수식에 맞고, 프로그램 창보다 넓어지지 않습니다. 높이는 400px까지이고, 넘치면 창 안에서 스크롤됩니다. 설정은 없습니다.
- 창은 인용의 아래에 뜹니다. 아래에 자리가 모자라고 위가 더 넓으면 위에 뜹니다. 인용을 덮지는 않습니다.
- 처음 뜨는 미리보기는 MathJax가 글꼴의 일부를 읽는 동안 조금 더 걸릴 수 있습니다.

### 12.2 이동

| 동작 | 결과 |
|---|---|
| 창 안의 수식을 한 번 클릭 | 창이 닫히고, 그 수식이 화면의 세로 가운데에 오도록 노트가 스크롤됩니다. 수식은 잠깐 강조되었다가 원래대로 돌아옵니다. |

- 커서는 옮기지 않습니다. 커서가 수식에 들어가면 Live Preview에서 수식이 소스로 바뀌기 때문입니다. 편집기의 포커스도 그대로입니다.
- 강조는 수식이 있는 줄 전체에 색이 켜졌다가 약 1.6초에 걸쳐 사라지는 것입니다. 색은 설정의 Highlight Color입니다. 팔레트의 이름이나 CSS 색을 적으면 그 색의 40%만 보이게 반투명으로 그립니다. 비워 두면 `khaki`(흐린 노랑)입니다. Obsidian의 형광펜 색(`--text-highlight-bg`)을 따르지 않는 것은, 테마에 따라 그 변수가 화면 전체에는 정의되지 않아 설정 화면이 읽을 수 없기 때문입니다.
- 번호가 여러 개인 수식은 어느 번호를 클릭해도 그 수식 전체가 가운데에 오고 전체가 강조됩니다.
- 화면보다 높은 수식은 수식의 위에서 2/3 지점이 화면의 가운데에 옵니다. 수식의 뒤쪽이 보입니다. 노트의 처음이나 끝에 가까워 가운데까지 올 수 없는 수식은 갈 수 있는 데까지 갑니다.
- 다른 노트를 포함(embed)한 곳에 있는 인용은 그 노트의 수식을 보여 주지만, 클릭해도 이동하지 않습니다.

### 12.3 돌아가기 버튼

이동하면 노트의 오른쪽 아래 구석에 `Back` 버튼이 뜹니다.

| 동작 | 결과 |
|---|---|
| `Back`을 클릭 | 이동하기 전에 보던 자리로 돌아가고, 버튼이 사라집니다. |
| Esc를 누름 | 버튼이 사라집니다. 보던 자리는 그대로입니다. |
| 그 노트에 글을 침 | 버튼이 사라집니다. |
| 다른 노트의 탭으로 가거나, 그 탭에서 다른 노트를 엶 | 버튼이 사라집니다. |
| 다시 이동함 | 버튼은 새 이동을 시작한 자리로 돌아가는 것으로 바뀝니다. |

- 시간이 지나도 사라지지 않습니다.
- 옆 패널(파일 목록 등)을 눌러도 사라지지 않습니다.

## 13. 다른 노트의 수식

### 13.1 적는 법

다른 노트의 수식은 각주로 그 노트를 가리키고, 인용에는 각주의 이름을 적습니다.

```
이 결과는 ($\ref{eq:b^{2.1.3}}$)에서 나온다.

[^b]: [[노트 B]]
```

- `b^{2.1.3}`은 각주 `b`가 가리키는 노트의 2.1.3입니다. 중괄호 없이 `b^2.1.3`으로 적어도 같습니다.
- 각주의 이름은 직접 짓습니다. 숫자여도 됩니다. 각주는 직접 만들고, 플러그인은 만들지 않습니다.
- 내용이 노트 링크 하나뿐인 각주만 노트를 가리키는 각주로 읽습니다. `[[노트#제목|보이는 글]]`처럼 제목이나 별칭이 붙어도 됩니다. 링크의 앞이나 뒤에 글이 함께 있는 각주는 평범한 각주입니다.
- 노트의 이름을 바꾸면 Obsidian이 각주의 링크를 고치므로, 인용은 그대로 둡니다.
- 그 노트에서 번호가 바뀌면 `Autonumber equations in current file`이 이런 인용도 고칩니다(9.5).
- 한 인용 안에 이 노트의 번호와 다른 노트의 번호를 섞어 적을 수 있습니다. 범위는 중괄호 안에 적습니다: `b^{2.1.3~5}`.

### 13.2 표시

다른 노트의 번호에는 표시를 붙이지 않고, 색으로만 구분합니다. 각주의 이름은 보이지 않습니다.

| 원문 | 화면 | 색 |
|---|---|---|
| `$\ref{eq:1.1}$` | Eq. 1.1 | 전체가 Color |
| `$\ref{eq:b^{2.1.3}}$` | Eq. 2.1.3 | 전체가 Color of Other Notes |
| `$\ref{eq:1.1, b^{2.1.3}}$` | Eq. 1.1, 2.1.3 | `Eq. 1.1,`은 Color, `2.1.3`은 Color of Other Notes |
| `$\ref{eq:b^{2.1.3}, b^{2.1.4}, b^{2.1.5}}$` | Eq. 2.1.3-2.1.5 | 전체가 Color of Other Notes |
| `$\ref{eq:b^{9}}$` (그 노트에 9가 없음) | Eq. ??? | `Eq.`는 Color of Other Notes, `???`는 Color of Missing Numbers |

- 번호마다 제 색입니다. `Eq.`는 첫 번호의 색이고, 쉼표는 앞 번호의 색입니다.
- 범위로 묶는 것은 같은 노트의 번호가 셋 이상 이어질 때입니다. 이 노트의 번호와 다른 노트의 번호는 이어져도 묶지 않습니다.
- Color of Other Notes에는 팔레트의 이름이나 CSS 색을 적습니다. 비워 두면 `green`입니다.
- 색은 다른 노트의 번호라는 것만 알려 줍니다. 어느 노트인지는 원문이나 미리보기(13.5)에서 봅니다.

### 13.3 `???`가 되는 경우

| 경우 | 예 |
|---|---|
| 그 이름의 각주가 없음 | `zz^{2.1.3}`인데 `[^zz]`가 없음 |
| 각주의 내용이 노트 링크 하나가 아님 | `[^txt]: 참고 [[노트]]`, `[^txt]: [[노트]] 3쪽` |
| 링크가 가리키는 노트가 없음 | `[^dead]: [[없는 노트]]` |
| 그 노트에 그 번호가 없음 | `b^{9}` |

- 가리키는 노트가 바뀌면(수식의 번호가 바뀜, 노트가 생김, 이름이 바뀜, 지워짐) 열려 있는 노트의 인용이 다시 그려집니다.
- 다른 노트를 처음 읽는 동안에는 그 번호를 있는 것으로 보이고, 읽은 뒤에 `???`로 바꿉니다.
- `Autonumber equations in current file`의 알림(없는 번호를 인용한 줄)은 이 노트의 번호만 봅니다.

### 13.4 번호 자동 완성

인용 안에서 각주의 이름을 치면 그 각주가 가리키는 노트의 수식이 목록에 나옵니다. 아래는 각주 `[^b]: [[노트 B]]`와 `[^bias]: [[노트 C]]`가 있는 노트입니다.

| 친 것 | 목록 |
|---|---|
| (없음), `1`, `1.` | 이 노트의 수식만 (11장과 같음) |
| `b` | 이름이 `b`로 시작하는 각주의 노트: 노트 B의 수식 전부, 이어서 노트 C의 수식 전부 |
| `bi` | 노트 C의 수식 전부 |
| `b^` | 노트 B의 수식 전부 |
| `b^2.1` | 노트 B에서 번호가 2.1로 시작하는 수식 |
| `zz`, `b^9` | 닫힘 (그런 각주나 번호가 없음) |

- 숫자로 시작하면 이 노트의 번호이고, 글자로 시작하면 각주의 이름입니다. 이름이 숫자인 각주는 `1^`까지 쳐야 그 노트의 수식이 나옵니다.
- `^` 앞에는 각주의 이름 전체가 있어야 합니다. `^` 없이 친 글자는 이름의 앞부분이면 됩니다. 대소문자를 구분합니다.
- 다른 노트의 항목은 번호의 줄 왼쪽 끝에 그 노트의 제목이 Obsidian의 글꼴로 붙습니다. 번호는 오른쪽 끝에 그대로 있습니다.
- Enter는 `b^{2.1.3}`을 적고, 커서는 `}` 바로 뒤, 인용 안에 남습니다. `b`만 치고 골라도, `b^2.1`까지 치고 골라도 결과는 같습니다.
- `,`를 치면 `, `가 되고 목록은 다시 이 노트의 수식으로 열립니다. 같은 노트의 번호를 이어 적으려면 각주의 이름을 다시 칩니다. 이미 적은 번호는 목록에서 빠집니다.
- 다른 노트는 각주의 이름을 처음 쳤을 때 읽고, 그 노트가 바뀌기 전까지 다시 읽지 않습니다.
- 내용이 노트 링크 하나가 아닌 각주, 가리키는 노트가 없는 각주의 이름을 치면 목록이 열리지 않습니다.
- 플러그인은 각주를 만들지 않습니다. 각주는 직접 적습니다.

### 13.5 미리보기와 이동

인용 위에 마우스를 올리면 뜨는 창(12.1)에 다른 노트의 수식도 인용의 순서대로 나옵니다.

- 다른 노트의 항목은 번호의 줄 왼쪽 끝에 그 노트의 제목이 붙습니다. 번호 목록(13.4)의 항목과 같은 모양입니다.
- `???`가 되는 번호(13.3)는 항목이 없습니다.

| 동작 | 결과 |
|---|---|
| 다른 노트의 수식을 클릭 | 같은 탭에서 그 노트가 읽기 모드로 열리고, 수식이 화면의 세로 가운데에 와서 잠깐 강조됩니다(12.2). `Back` 버튼이 뜹니다. |
| 그 `Back`을 클릭 | 같은 탭에서 인용하던 노트가 다시 열리고, 이동하기 전의 모드와 보던 자리로 돌아갑니다. 버튼이 사라집니다. |
| 다른 노트의 수식을 Ctrl+클릭 | 새 탭에서 그 노트가 읽기 모드로 열리고 수식이 가운데에 와서 강조됩니다. 새 탭에 `Back` 버튼이 뜹니다. |
| 새 탭의 `Back`을 클릭 | 인용하던 노트의 탭으로 돌아갑니다. 그 탭은 떠날 때 그대로입니다. 새 탭은 열린 채로 남고, 버튼이 사라집니다. |

- 다른 노트는 어느 모드에서 이동하든 읽기 모드로 열립니다. Live Preview에서 같은 탭으로 이동했다면 `Back`이 Live Preview로 되돌립니다.
- 인용하던 노트의 탭을 그사이에 닫았다면 새 탭의 `Back`은 버튼만 없앱니다.
- `Back` 버튼이 사라지는 경우는 12.3과 같습니다: 클릭, Esc, 그 노트에 글을 침, 다른 노트의 탭으로 감, 그 탭에서 또 다른 노트를 엶, 다시 이동함.
- 옮겨 간 노트에서 다시 이동하면 버튼은 그 이동을 시작한 자리로 돌아가는 것으로 바뀝니다. 처음의 노트까지 거슬러 가지는 않습니다.
- 각주가 그 노트 자신을 가리키면 노트를 다시 열지 않고 그 안에서 이동합니다.
- 다른 노트를 포함(embed)한 곳에 있는 인용에서도 다른 노트의 수식은 클릭하면 열립니다.

## 14. caption

caption은 `snippets.js`의 `exceptions`에 class를 적어 둔 `<span>`입니다: `BR`(`caption`)과 `ITEM`(`math-caption`). 칠 때는 Enter가 줄을 바꾸는 대신 `<br>`이나 다음 번호를 넣습니다(14.1). 이미 적힌 caption은 명령 `Format captions in current file`이 칠 때 나오는 모양으로 맞춥니다(14.2부터 14.7까지).

### 14.1 Enter

**`BR`의 class(`caption`)에서는 `<br>`을 넣습니다.** caption의 글은 줄을 강제로 바꿀 때 `<br>`을 쓰기 때문입니다. `<br>` 앞뒤의 공백은 화면에 그려지지 않으므로 함께 지웁니다.

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `<span class="caption">첫 줄, ‸둘째 줄` | Enter | `<span class="caption">첫 줄,<br>‸둘째 줄` |  |
| `<span class="caption">첫 줄, ‸둘째 줄` | Enter Backspace | `<span class="caption">첫 줄, ‸둘째 줄` | 직후의 Backspace는 Enter를 누르기 전으로 돌아갑니다. |
| `<span class="caption">a $x‸$ b` | Enter | `<span class="caption">a $x`<br>`‸$ b` | 수식과 코드 안에서는 줄을 바꿉니다. |
| `<span class="caption">a</span> ‸b` | Enter | `<span class="caption">a</span> `<br>`‸b` | caption 밖 |
| `` `<span class="caption">` a ‸b `` | Enter | `` `<span class="caption">` a  ``<br>`‸b` | 코드나 수식 안에 적힌 `<span>`은 caption을 열지 않습니다. |
| `<span class="caption">a ‸b` | Shift+Enter | `<span class="caption">a `<br>`‸b` | Shift+Enter는 줄을 바꿉니다. |

**`ITEM`의 class(`math-caption`)에서는 새 줄을 다음 번호로 시작합니다.** `(a).`, `(b).`처럼 번호를 붙여 한 줄에 하나씩 적는 설명입니다. 다음 번호는 커서 앞에서 마지막으로 나온 번호의 다음 글자나 숫자입니다. 무엇이 번호인지는 명령 `Format captions in current file`과 같은 방법으로 읽습니다(14.5).

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `‸` | `css-math-caption` Tab `x.` Enter `y.` Tab | `<span class="math-caption">(a). x.`<br>`(b). y.`<br>`</span>‸` |  |
| `<span class="math-caption">(a). x. (b). y.‸` | Enter | `<span class="math-caption">(a). x. (b). y.`<br>`(c). ‸` | 한 줄에 번호가 여럿이면 마지막 번호를 잇습니다. |
| `<span class="math-caption">(1). x.‸` | Enter | `<span class="math-caption">(1). x.`<br>`(2). ‸` | 숫자 |
| `<span class="math-caption">(a). the same as (b).‸` | Enter | `<span class="math-caption">(a). the same as (b).`<br>`(b). ‸` | 문장을 끝내는 `(b).`는 번호가 아니므로 세지 않습니다. |
| `<span class="math-caption">(a). x ‸y.` | Enter | `<span class="math-caption">(a). x`<br>`(b). ‸y.` | 커서 뒤의 글은 새 줄로 갑니다. |
| `> <span class="math-caption">(a). x.‸` | Enter | `> <span class="math-caption">(a). x.`<br>`> (b). ‸` | callout 안 |
| `<span class="math-caption">(a). x.‸` | Enter Backspace | `<span class="math-caption">(a). x.‸` | 직후의 Backspace는 Enter를 누르기 전으로 돌아갑니다. |
| `<span class="math-caption">x.‸` | Enter | `<span class="math-caption">x.`<br>`‸` | 번호가 없으면 줄만 바꿉니다. |

- 두 경우 모두 커서가 있는 문단에서 그 class의 `<span>`이 열려 있고 아직 닫히지 않았을 때 동작합니다. 문단은 빈 줄에서 끝납니다.
- caption을 읽는 방법은 명령 `Format captions in current file`(14.2)과 같습니다. 수식, 인라인 코드, 노트 링크 안에 적힌 `<span>`과 번호는 세지 않습니다(14.6). `BR`과 `ITEM`의 class를 함께 가진 `<span>`은 번호가 있는 caption으로 봅니다.
- 글을 선택한 채로 누르면 선택한 글이 지워지고 같은 일을 합니다.
- 커서 앞에 번호가 없거나 `(z).` 다음이면 줄만 바꿉니다.
- 한글을 조합하는 중에는 동작하지 않습니다.

### 14.2 명령 `Format captions in current file`

명령 `Format captions in current file`은 노트의 caption을 칠 때 나오는 모양으로 맞춥니다. 수식 안은 칠 때의 규칙이 모두 맡으므로, 이 명령은 수식 밖만 다룹니다. caption은 틀(6장)과 Enter(14.1)를 거치지 않고 적거나 붙여 넣은 것이 있을 수 있고, 항목 끝의 마침표는 칠 때 넣지 않기 때문에 따로 맞춥니다.

명령이 바꾸는 것은 공백과 줄바꿈, 항목 끝의 마침표, 항목의 번호뿐입니다. 한 번 맞춘 노트에서 다시 실행하면 바뀌는 것이 없습니다.

### 14.3 모양

여는 `<span …>` 바로 뒤에 내용이 오고, 닫는 `</span>`은 새 줄에 혼자 옵니다. 틀 `css-caption`과 `css-math-caption`이 넣는 모양입니다. 닫는 자리가 한 가지여야 caption이 어디서 끝나는지 소스에서 바로 보입니다.

| 실행 전 | 실행 후 | 설명 |
|---|---|---|
| `<span class="caption">`<br>`첫 줄`<br>`</span>` | `<span class="caption">첫 줄`<br>`</span>` | 내용을 여는 `<span>`의 줄로 올립니다. |
| `<span class="caption">첫 줄</span>` | `<span class="caption">첫 줄`<br>`</span>` | 닫는 `</span>`을 새 줄로 내립니다. |
| `<span class="math-caption">`<br>`(a). x.`<br>`(b). y.</span>` | `<span class="math-caption">(a). x.`<br>`(b). y.`<br>`</span>` |  |
| `> <span class="caption">첫 줄</span>` | `> <span class="caption">첫 줄`<br>`> </span>` | callout 안에서는 새 줄이 callout 표시를 이어받습니다. |
| `- <span class="caption">첫 줄</span>` | `- <span class="caption">첫 줄`<br>`  </span>` | 목록 안에서는 새 줄이 들여쓰기를 이어받습니다. |
| `<span class="caption">첫 줄</span> 뒤의 글` | `<span class="caption">첫 줄`<br>`</span> 뒤의 글` | `</span>` 뒤에 있는 글은 그대로 둡니다. |
| `> <span class="caption">a</span> <span class="caption">b</span>` | `> <span class="caption">a`<br>`> </span> <span class="caption">b`<br>`> </span>` | 앞 caption이 닫히는 줄에서 열린 caption도 같은 표시를 이어받습니다. |
| `<span class="caption">첫 줄`<br>`</span>` | *(그대로)* | 이미 맞는 것 |

### 14.4 `<br>`

`BR`의 caption에서는 `<br>` 앞뒤의 공백을 지웁니다. Enter가 `<br>`을 넣을 때와 같습니다(14.1).

| 실행 전 | 실행 후 | 설명 |
|---|---|---|
| `<span class="caption">첫 줄, <br> 둘째 줄`<br>`</span>` | `<span class="caption">첫 줄,<br>둘째 줄`<br>`</span>` |  |
| `- <span class="caption">첫 줄 <br>`<br>`  <br> 둘째 줄`<br>`  </span>` | `- <span class="caption">첫 줄<br>`<br>`  <br>둘째 줄`<br>`  </span>` | 줄 맨 앞의 공백은 그대로 둡니다. |

- 줄 맨 앞의 공백은 `<br>` 앞의 공백이 아니라 그 줄의 들여쓰기입니다. 지우면 목록 안의 줄이 목록 밖으로 나갑니다.

### 14.5 항목

`ITEM`의 caption에서는 항목마다 두 가지를 맞춥니다. 항목은 번호에서 다음 번호 앞까지입니다.

**번호는 항목을 여는 것입니다.** `(a).`처럼 괄호 안의 글자 하나나 숫자에 `.`이 붙고 앞뒤가 띄어진 것 가운데, 다음 둘 중 하나인 것을 번호로 읽습니다.

- 뒤에 그 항목의 글이 이어지는 것. 줄 끝, `<br>`, 공백은 글이 아닙니다.
- 줄 맨 앞에 있는 것. Enter가 다음 번호를 넣는 자리이므로(14.1), 아직 글이 없어도 번호입니다.

그래서 `the same as (b).`처럼 문장을 끝내는 `(b).`는 번호가 아닙니다. 뒤에 글이 없고 줄 맨 앞도 아니기 때문입니다. Enter도 같은 방법으로 번호를 읽습니다.

**마침표.** 항목은 문장이므로 마침표로 끝냅니다. 문장 부호(`.`, `?`, `!`, `:`, `,`, `;`)로 끝나지 않는 항목에 `.`을 넣습니다. 마침표는 항목의 글 바로 뒤에 옵니다.

| 실행 전 | 실행 후 | 설명 |
|---|---|---|
| `<span class="math-caption">(a). 첫 설명`<br>`(b). 둘째 설명.`<br>`</span>` | `<span class="math-caption">(a). 첫 설명.`<br>`(b). 둘째 설명.`<br>`</span>` |  |
| `<span class="math-caption">(a). x. (b). $y$ (c). z`<br>`</span>` | `<span class="math-caption">(a). x. (b). $y$. (c). z.`<br>`</span>` | 수식으로 끝나면 `$` 밖에 넣습니다. |
| `<span class="math-caption">(a). x ($y$)`<br>`</span>` | `<span class="math-caption">(a). x ($y$).`<br>`</span>` | 닫는 괄호 뒤에 넣습니다. |
| `<span class="math-caption">(a). x (y.)`<br>`</span>` | *(그대로)* | 괄호 안에서 문장이 끝났으면 넣지 않습니다. |
| `<span class="math-caption">(a). x <br>`<br>`(b). y`<br>`</span>` | `<span class="math-caption">(a). x. <br>`<br>`(b). y.`<br>`</span>` | 항목 끝의 `<br>` 앞에 넣습니다. |
| `<span class="math-caption">(a). x`<br>`<br>`<br>`(b). y`<br>`</span>` | `<span class="math-caption">(a). x.`<br>`<br>`<br>`(b). y.`<br>`</span>` | `<br>`이 다음 줄에 혼자 있어도 글 뒤에 넣습니다. |
| `<span class="math-caption">(a). x?`<br>`</span>` | *(그대로)* |  |
| `<span class="math-caption">(a). `<br>`(b). y`<br>`</span>` | `<span class="math-caption">(a). `<br>`(b). y.`<br>`</span>` | 빈 항목은 그대로 둡니다. |
| `<span class="math-caption">설명`<br>`</span>` | *(그대로)* | 번호가 없는 caption은 그대로 둡니다. |
| `<span class="math-caption">(a). x. (b). the same as (a)`<br>`</span>` | `<span class="math-caption">(a). x. (b). the same as (a).`<br>`</span>` | 다른 항목을 가리키는 말로 끝나도 넣습니다. 그 `(a).`는 번호가 되지 않습니다. |
| `<span class="math-caption">(a). as in`<br>`(b)`<br>`(b). y.`<br>`</span>` | *(그대로)* | 줄에 혼자 있는 `(b)` 뒤에는 넣지 않습니다. 넣으면 줄 맨 앞의 번호가 됩니다. |
| `<span class="math-caption">(a). x:`<br>`$$`<br>`y`<br>`$$`<br>`(b). z`<br>`</span>` | `<span class="math-caption">(a). x:`<br>`$$`<br>`y`<br>`$$`<br>`(b). z.`<br>`</span>` | 별행 수식으로 끝나는 항목에는 넣지 않습니다. 마침표가 수식 아래에 따로 놓이기 때문입니다. |

**번호의 순서.** 첫 번호에서 시작해 차례대로 다시 매깁니다. Enter가 다음 번호를 넣을 때와 같은 순서입니다(14.1).

| 실행 전 | 실행 후 | 설명 |
|---|---|---|
| `<span class="math-caption">(a). x. (c). y.`<br>`</span>` | `<span class="math-caption">(a). x. (b). y.`<br>`</span>` |  |
| `<span class="math-caption">(a). x.`<br>`(a). y.`<br>`(a). z.`<br>`</span>` | `<span class="math-caption">(a). x.`<br>`(b). y.`<br>`(c). z.`<br>`</span>` |  |
| `<span class="math-caption">(b). x. (d). y.`<br>`</span>` | `<span class="math-caption">(b). x. (c). y.`<br>`</span>` | 첫 번호는 바꾸지 않습니다. |
| `<span class="math-caption">(1). x. (3). y.`<br>`</span>` | `<span class="math-caption">(1). x. (2). y.`<br>`</span>` | 숫자 |
| `<span class="math-caption">(a). x. (1). y.`<br>`</span>` | *(그대로)* | 글자와 숫자가 섞여 있으면 번호를 바꾸지 않습니다. |
| `<span class="math-caption">(a). x. (b). the same as (a). (d). z.`<br>`</span>` | `<span class="math-caption">(a). x. (b). the same as (a). (c). z.`<br>`</span>` | 문장을 끝내는 `(a).`는 번호가 아니므로 그대로 둡니다. |

- 문장 안에 적은 `(b).` 뒤에 같은 줄에서 글이 이어지면(`see (b). Then …`) 번호로 읽습니다. 글만으로는 번호와 구별할 수 없기 때문입니다.
- `z` 다음 번호가 필요해지면 번호를 바꾸지 않습니다.

### 14.6 읽지 않는 곳

다음 안에 적힌 것은 읽지 않습니다. 그 안의 `<span>`, `<br>`, 번호는 caption의 것으로 세지 않고, 그 안은 바뀌지 않습니다.

- 수식(`$…$`, `$$…$$`)과 인라인 코드. 적힌 그대로가 내용입니다.
- 노트 링크(`[[…]]`). 링크의 이름은 노트의 이름이라, 바꾸면 링크가 끊어집니다.
- 코드 블록과 properties.

| 실행 전 | 실행 후 | 설명 |
|---|---|---|
| `` <span class="caption">a $x <br> y$ b `c <br> d` ``<br>`</span>` | *(그대로)* | 수식과 코드 안의 `<br>` |
| `<span class="math-caption">(a). see [[Proof (c). First part]]. (c). y.`<br>`</span>` | `<span class="math-caption">(a). see [[Proof (c). First part]]. (b). y.`<br>`</span>` | 링크 이름 안의 `(c).`는 번호가 아닙니다. |
| `<span class="math-caption">(a). x:`<br>`$$`<br>`f (c). g`<br>`$$`<br>`(c). z.`<br>`</span>` | `<span class="math-caption">(a). x:`<br>`$$`<br>`f (c). g`<br>`$$`<br>`(b). z.`<br>`</span>` | 별행 수식 안의 `(c).`도 번호가 아닙니다. |

다음 caption은 그대로 둡니다.

- 표의 행, 제목 줄, callout의 제목 줄에 있는 caption. 한 줄이어야 하는 곳이라 `</span>`을 새 줄로 내릴 수 없습니다.
- 같은 문단 안에서 닫히지 않은 caption. 문단은 빈 줄에서 끝나고, 코드 블록이 시작하는 줄에서도 끝납니다.
- 내용이 없는 caption.

### 14.7 알림과 되돌리기

| 실행 전 | 실행 후 | 알림 |
|---|---|---|
| `<span class="caption">a <br> b</span>`<br>*(빈 줄)*<br>`<span class="math-caption">(a). x`<br>`</span>` | `<span class="caption">a<br>b`<br>`</span>`<br>*(빈 줄)*<br>`<span class="math-caption">(a). x.`<br>`</span>` | `Fixed 2 captions.` |
| `<span class="math-caption">(a). x</span>` | `<span class="math-caption">(a). x.`<br>`</span>` | `Fixed 1 caption.` |
| `<span class="caption">a`<br>`</span>` | *(그대로)* | `No captions to fix.` |

- 알림은 고친 caption의 수를 알려 줍니다.
- 편집 모드에서는 노트가 한 번에 바뀌므로 Ctrl+Z 한 번으로 돌아갑니다. 읽기 모드에서는 파일을 고치므로 되돌릴 수 없습니다.
- 노트가 Windows 방식의 줄바꿈(CRLF)을 쓰면 새 줄도 그 방식으로 넣습니다.

## 15. 설정

Obsidian 설정의 LaTeX Toolkit 항목에 있습니다. 바꾸면 바로 저장하고 적용합니다. 값은 플러그인 폴더의 `data.json`에 들어갑니다.

| 묶음 | 설정 | 기본값 | 하는 일 |
|---|---|---|---|
| LaTeX Conventions | Comma in Cases | 켜짐 | `cases`에서 Shift+Enter가 쉼표를 넣습니다(5.1). |
| | Words for Notes | `where`, `if`, `s.t.`, `i.e.,` | `\text{...}`가 되는 단어입니다(5.2). 목록에서 고릅니다. |
| | Column for Notes | 켜짐 | 조건과 설명에 앞부분을 붙입니다(5.2). |
| | Leading Symbols | `\Leftrightarrow`, `\Rightarrow`, `\because`, `\therefore` | 새 행의 맨 앞에서 뒤에 `\;&`가 붙는 기호입니다(5.3). 목록에서 고릅니다. |
| Row Gap | Show a Gap Between Rows | 켜짐 | 줄 간격을 넓혀 보여 줍니다(8.1). |
| | Gap | `0.5em` | 간격입니다. 위 설정을 끄면 숨습니다. |
| | Environments | `align`, `gather`, `cases` | 적용할 환경입니다(8.1). 목록에서 고릅니다. 위 설정을 끄면 숨습니다. |
| Label Size of Braces and Arrows | 명령어와 크기의 목록 | 8.2의 표 | 설명의 크기입니다. 목록 아래의 칸 `Add a command`에 명령어를 적어 줄을 더하고, 줄 끝의 버튼으로 지웁니다. |
| Color Palette | 이름과 색의 목록 | 8.3의 표 | 색 팔레트입니다. 목록 아래의 칸 `Add a color`에 이름을 적어 줄을 더하고, 줄 끝의 버튼으로 지웁니다. |
| Block Formulas | Size | `1.1` | 별행 수식의 크기입니다. `1`은 본문 글자와 같은 크기입니다(8.5). |
| | Scroll Wide Formulas | 켜짐 | 본문보다 넓은 별행 수식을 수식 안에서 스크롤합니다(8.5). |
| Custom Names and Styles | Use Custom Names and Styles | 켜짐 | `snippets.js`의 `custom`에 있는 이름과 `custom.css`를 씁니다(16.5). |
| | `custom`에 있는 이름마다 하나씩 | 켜짐 | 그 이름만 끕니다. `####`와 `h4`처럼 결과가 같은 이름은 함께 끕니다. 위 설정을 끄면 숨습니다. |
| Equation Citations | Number by Headings | `3 levels` | 수식의 번호가 제목을 몇 단계까지 따르는지 고릅니다: `Off`, `1 level`, `2 levels`, `3 levels`. `Off`이면 노트의 처음부터 끝까지 1, 2, 3으로 셉니다(9.1). |
| | Start From the First Heading's Number | 켜짐 | 노트의 첫 제목이 `# 0. Basics`처럼 숫자와 마침표로 시작하면 제목을 그 숫자부터 셉니다(9.1). 위 설정이 `Off`이면 숨습니다. |
| | Color | 비어 있음 | 인용 `Eq. 1.1`의 색입니다. 비워 두면 Obsidian의 강조 색입니다(10.3). |
| | Color of Other Notes | 비어 있음 | 인용 안에서 다른 노트의 수식을 가리키는 번호의 색입니다. 비워 두면 `green`입니다(13.2). |
| | Color of Missing Numbers | 비어 있음 | 수식이 없는 번호를 나타내는 `???`의 색입니다. 비워 두면 Obsidian의 오류 색입니다(10.3). |
| | Highlight Color | 비어 있음 | 인용에서 이동한 수식이 잠깐 켜지는 색입니다. 반투명으로 그립니다. 비워 두면 `khaki`입니다(12.2). |
| | List Width | 비어 있음 | 번호를 고르는 목록의 너비(px)입니다. 비워 두면 수식에 맞는 너비가 됩니다(11.4). |
| | List Height | 400 | 목록의 가장 큰 높이(px)입니다. 비워 두면 Obsidian이 정하는 높이입니다(11.4). |
| Editor | Show the Result in Quotes While Editing | 켜짐 | 인용문에서 편집 중인 수식의 결과를 보여 줍니다(8.4). |
| | Show the Place of the Cursor in the Status Bar | 꺼짐 | 커서가 있는 곳을 플러그인이 어떻게 읽는지 보여 줍니다(17장). |
| Snippets | View Snippets | 꺼짐 | 켜면 바로 아래에 `snippets.js`의 내용을 보여 줍니다. 켤 때마다 파일을 다시 읽으므로 지금의 파일과 같습니다. 파일이 없거나 읽을 수 없으면 그 이유를 보여 줍니다. 여기서는 고칠 수 없습니다. 저장되는 설정이 아니어서, Obsidian을 다시 열면 꺼져 있습니다. Reset to Defaults로 모든 설정을 되돌려도 꺼집니다. |
| All Settings | Fold or Unfold All | | 화살표가 있는 묶음을 모두 접습니다. 모두 접혀 있으면 모두 폅니다. 버튼의 글자가 `Fold All`과 `Unfold All`로 바뀝니다. |
| | Reset to Defaults | | `Reset`을 누르면 확인 창을 띄운 뒤, 위의 모든 설정을 기본값으로 되돌립니다. 직접 적은 색과 명령어, 고른 환경과 단어도 사라지고 되살릴 수 없습니다. 펼친 목록은 접히고 View Snippets는 꺼집니다. 접어 둔 묶음은 그대로입니다. `snippets.js`는 바꾸지 않습니다. |

비워 둔 칸의 흐린 글자는 비웠을 때의 뜻입니다. Color는 `Accent`(Obsidian의 강조 색), Color of Missing Numbers는 `Error`(오류 색), List Width는 `Fit`(수식에 맞는 너비), List Height는 `Auto`(Obsidian이 정하는 높이)입니다. Color Palette에서는 기본 여섯 이름(`red`, `orange`, `green`, `blue`, `purple`, `gray`)의 색 칸을 비우면 그 이름의 기본 색이 흐리게 보이고, 그 색이 쓰입니다. 다른 이름의 줄에는 흐린 글자가 없고, 색 칸이 빈 줄은 쓰이지 않습니다. Highlight Color의 흐린 글자 `khaki`와 Color of Other Notes의 흐린 글자 `green`도 뜻이 아니라 기본 색이고, 비워 두면 그 색이 쓰입니다. `green`은 Color Palette에 그 이름이 있으면 팔레트의 색입니다. 흐린 기본 색이 보이는 빈 색 칸(Color Palette의 색 칸, Highlight Color, Color of Other Notes)에서 Tab을 누르면 그 색이 칸에 채워지고 커서는 그 칸에 남습니다. 한 번 더 누르면 평소처럼 다음 칸으로 넘어갑니다. 설명에는 기본값을 적지 않습니다. 기본값은 아래의 묶음 버튼으로 되돌립니다.

**목록에서 고르는 설정.** Words for Notes, Leading Symbols, Environments는 적지 않고 목록에서 고릅니다. 설정의 줄은 오른쪽에 고른 개수를 `4 chosen`처럼 보이고, 고른 것이 없으면 `None`을 보입니다. 개수만 두므로 줄의 높이가 다른 설정과 같습니다. 줄을 누르면 바로 아래에 목록이 펼쳐지고, 다시 누르면 접힙니다. 목록의 항목을 누를 때마다 체크가 켜지고 꺼지며, 누르는 즉시 저장하고 적용합니다. 펼친 목록의 맨 아래에는 지금 고른 항목이 작은 상자에 하나씩 담겨 이어서 보이고, 많으면 여러 줄이 됩니다. 목록 여기저기에 체크된 항목이 한곳에 모여, 체크박스와 같은 순서로 보입니다. 고른 것이 없으면 이 자리는 비어 있습니다.

| 설정 | 목록에 있는 것 |
|---|---|
| Words for Notes | `where`, `if`, `otherwise`, `when`, `for`, `with`, `s.t.`, `and`, `or`, `i.e.,`, `e.g.,`. 다른 단어는 목록 아래의 칸 `Add a word`에 적고 Enter나 `Add`를 눌러 더합니다. |
| Leading Symbols | `snippets.js`의 이름이 만드는 명령 가운데 관계 기호인 것. 지금의 파일로는 `\Leftrightarrow`부터 `\mapsto`까지 30개입니다. |
| Environments | 8.1의 표에 있는 19개. |

목록은 왼쪽에서 오른쪽으로, 위에서 아래로 읽습니다. 같은 종류가 이웃하도록 놓아서, 찾는 항목이 그 종류의 자리에 모여 있습니다.

| 설정 | 체크박스의 순서 |
|---|---|
| Words for Notes | 조건과 범위를 다는 말(`where`, `if`, `otherwise`, `when`, `for`, `with`, `s.t.`), 잇는 말(`and`, `or`), 풀어 말하는 말(`i.e.,`, `e.g.,`). |
| Leading Symbols | 추론의 단계를 잇는 기호(`\Leftrightarrow`, `\Rightarrow`, `\Leftarrow`, `\because`, `\therefore`), 같음과 비슷함(`\coloneqq`, `\equiv`, `\neq`, `\sim`, `\simeq`, `\approx`, `\approxeq`, `\propto`), 크기와 순서(`\leq`, `\geq`, `\ll`, `\prec`, `\preceq`, `\succ`, `\succeq`), 집합과 그 밖의 관계(`\in`, `\notin`, `\subset`, `\subseteq`, `\mid`, `\perp`), 화살표(`\to`, `\rightarrow`, `\leftarrow`, `\mapsto`). |
| Environments | 여러 행을 정렬하는 환경(`align`, `aligned`, `alignat`, `alignedat`, `flalign`, `gather`, `gathered`, `multline`, `split`, `eqnarray`), `cases`, 행렬(`matrix`, `pmatrix`, `bmatrix`, `Bmatrix`, `vmatrix`, `Vmatrix`, `smallmatrix`), `array`. |

- **Leading Symbols의 목록이 관계 기호인 이유.** 새 행을 이끌 수 있는 것은 이름이 만든 명령뿐이고(5.3), 기호 뒤에 넣는 `\;`는 TeX가 관계 기호 옆에 두는 간격을 되돌리는 것이기 때문입니다([editing-rules.md](editing-rules.md) 3.11). `math.names`의 `REL`에 적은 이름과, `inn`(`\in`)이나 `->`(`\rightarrow`)처럼 결과가 관계 기호 하나인 이름이 여기에 듭니다. `snippets.js`에 그런 이름을 더하면 목록에도 나타납니다. 위의 순서에 자리가 없는 기호는 다른 기호들 뒤에, 파일에 적힌 차례로 옵니다. `REL`에 있는 `not`은 들지 않습니다. `\not`은 뒤따르는 기호에 빗금을 긋는 명령이어서(`\not=`은 `≠`) 혼자서는 기호가 아닙니다.
- **Words for Notes에 더하는 단어.** 띄어쓰기로 구분해 여러 개를 한 번에 더할 수 있습니다. 받지 않는 단어는 칸 아래에 이유를 알리고 칸에 그대로 둡니다(아래의 표). 목록의 단어 가운데 `snippets.js`에 같은 이름이 있는 것은 목록에 나오지 않습니다. 이름이 먼저 동작하므로 골라도 쓰이지 않기 때문입니다.
- 목록에 없는 항목이 설정에 들어 있으면(더한 단어, `snippets.js`에서 이름이 없어진 기호) 목록의 끝에 체크된 채로 보입니다. 더한 단어끼리는 더한 차례로 놓입니다. 체크를 끄면 설정에서 빠지고, 설정 화면을 다시 열면 목록에서도 사라집니다.
- 고른 단어가 나중에 `snippets.js`의 이름이 되면, Words for Notes의 줄에 `… is a name in snippets.js already.`로 알립니다. 그 단어의 체크를 끄면 알림이 사라집니다.
- **고른 항목의 순서.** 목록 아래에 보이는 순서와 저장하는 순서는 체크박스의 순서입니다. 언제 골랐는지는 남지 않습니다. 나중에 고른 항목은 끝에 붙지 않고 제 체크박스의 자리에 들어가고, 껐다가 다시 켜도 같은 자리로 돌아옵니다. 같은 것을 골랐으면 고른 차례가 달라도 보이는 것이 같습니다.
- 칸에 적어 더한 단어에 이미 체크박스가 있으면(목록의 단어, 더했다가 끈 단어) 새 체크박스를 만들지 않고 그 체크박스를 켭니다.
- 순서는 동작을 바꾸지 않습니다. 세 설정 모두 무엇을 골랐는지만 씁니다. `data.json`에 다른 순서로 적혀 있어도 화면에는 체크박스의 순서로 보이고, 그 목록에서 항목을 하나 누를 때 체크박스의 순서로 다시 저장합니다.
- 목록의 이름과 그 아래의 고른 항목은 코드 글꼴로 보입니다. `\ll`과 `\II`, `bmatrix`와 `Bmatrix`가 구별됩니다. 고른 항목은 목록의 이름보다 작은 글자입니다.
- 펼친 목록은 설정 화면을 닫았다 열어도 펼쳐져 있고, Obsidian을 다시 열면 접혀 있습니다. Reset to Defaults로 모든 설정을 되돌려도 접힙니다.

**목록에 더하기.** Label Size of Braces and Arrows와 Color Palette는 줄을 더하고 지우는 목록입니다. 목록의 맨 아래 줄에 칸과 `Add` 버튼이 있습니다. Words for Notes의 목록 아래에 있는 칸과 같은 모양이고, 쓰는 방법도 같습니다. 칸에 명령어나 색의 이름을 적고 Enter나 `Add`를 누르면 그 이름의 줄이 목록 끝에 생깁니다. 더하는 자리가 목록 안에 있으므로, 목록이 길어도 새 줄이 칸 바로 위에 보입니다.

- 더한 뒤에는 칸이 비고 커서가 칸에 남습니다. 이어서 다음 것을 적을 수 있습니다.
- 더할 수 없는 것은 더하지 않습니다. 칸 아래에 이유를 알리고, 적은 글은 칸에 그대로 둡니다. 이미 목록에 있는 이름, 8.2의 명령어가 아닌 것, 쓸 수 없는 글자가 든 색 이름이 그렇습니다(아래의 표). 다시 적기 시작하면 알림이 사라집니다.
- 빈 칸은 아무것도 더하지 않습니다. 한글처럼 조합하는 글자를 확정하는 Enter도 더하지 않습니다.
- 명령어는 `\xrightarrow`처럼 `\`를 붙여 적어도 됩니다. `\`는 빼고 받습니다.
- 새 명령어의 크기는 `large`이고, 생긴 줄에서 바꿉니다. 새 색은 이름만 있고 색 칸이 비어 있습니다. 색은 생긴 줄에서 적거나 고릅니다.
- 줄 끝의 휴지통 버튼은 그 줄을 묻지 않고 바로 지웁니다. 목록을 모두 지워도 칸이 있는 줄은 남습니다.

설명과 그 뒤의 스위치나 입력칸 사이에는 모든 묶음에서 같은 간격이 있고, 긴 설명은 그 간격 앞에서 줄이 바뀝니다.

**묶음 접기.** 설정이 있는 묶음 여덟 개는 제목 옆의 화살표로 접습니다. 접은 묶음은 제목만 보이고, 화살표를 다시 누르면 설정이 접기 전의 모습으로 나타납니다. 설정이 많아 화면이 길므로, 자주 보지 않는 묶음은 접어 두고 쓰는 묶음만 펼쳐 둘 수 있습니다. 되돌릴 설정이 없는 Snippets와 All Settings에는 화살표가 없습니다.

- 접는 것은 설정을 바꾸지 않습니다. 접은 묶음의 설정도 그대로 동작합니다.
- 어느 묶음을 접었는지는 기억합니다. 설정 화면을 닫았다 열어도, Obsidian을 다시 열어도 그대로입니다. 이것은 설정이 아니라 화면을 어떻게 두고 쓰는지이므로 `data.json`에 넣지 않고, Obsidian이 vault마다 그 기기에 두는 저장소에 적습니다. 그래서 다른 기기와 다른 vault는 따로 기억합니다.
- 되돌리기는 접은 상태를 바꾸지 않습니다. 묶음의 버튼도 Reset to Defaults도 접힌 묶음은 접힌 채로, 펼친 묶음은 펼친 채로 둡니다. 접은 묶음의 버튼도 제목 옆에 남아 있어서, 접은 채로 그 묶음의 설정을 되돌릴 수 있습니다.
- 접은 묶음 안의 모습은 펼치면 그대로입니다. 펼쳐 둔 목록(목록에서 고르는 설정)은 펼쳐져 있고, 스위치가 숨긴 줄은 숨어 있고, 칸에 적다 만 글도 남아 있습니다.
- 접은 묶음의 제목 아래에는 아무것도 남지 않습니다. 다음 묶음의 제목이 바로 이어집니다.
- **한 번에 접고 펴기.** 맨 아래 묶음 All Settings의 Fold or Unfold All은 화살표가 있는 묶음 여덟 개를 한 번에 접거나 폅니다. 버튼은 하나이고, 글자가 지금 누르면 일어날 일을 말합니다. 접을 묶음이 하나라도 남아 있으면 `Fold All`이고, 누르면 남은 묶음을 모두 접습니다. 모든 묶음이 접혀 있을 때만 `Unfold All`이고, 누르면 모두 폅니다. 화살표로 하나씩 접어도 마지막 묶음을 접는 순간 `Unfold All`로 바뀝니다. 이 버튼으로 접고 편 것도 화살표로 한 것과 똑같이 기억합니다.
- 접은 묶음의 설정은 Obsidian 설정 창의 검색에 나오지 않습니다(18장).

설정이 있는 묶음마다 제목 옆에 그 묶음의 설정만 기본값으로 되돌리는 버튼이 있습니다. 접는 화살표와 나란히 있습니다. 누르면 묻지 않고 바로 되돌립니다. 맨 아래의 Reset to Defaults는 모든 묶음을 한 번에 되돌리고, 먼저 묻습니다. 어느 쪽이든 되돌린 뒤에 무엇을 되돌렸는지 알립니다(17장). 이미 기본값인 설정은 되돌려도 화면에 달라지는 것이 없어서, 알림이 눌린 것을 알려 줍니다.

두 되돌리기는 화면을 다르게 둡니다. 묶음의 버튼은 그 묶음의 설정만 되돌리고 화면은 건드리지 않습니다. Reset to Defaults는 펼친 목록과 View Snippets도 Obsidian을 처음 열었을 때의 모습으로 되돌립니다. 이 둘은 기억하지 않는 것이어서 Obsidian을 다시 열어도 그 모습입니다. 어느 묶음을 접었는지는 기억해 두는 것이어서 어느 되돌리기도 바꾸지 않습니다.

| 되돌리기 | 설정 | 목록 | View Snippets | 접은 묶음 |
|---|---|---|---|---|
| 묶음의 버튼 | 그 묶음의 설정만 기본값으로 | 펼친 것은 펼쳐진 채로, 접힌 것은 접힌 채로 | 켜져 있으면 켜진 채로, `snippets.js`의 글도 그대로 | 그대로 |
| Reset to Defaults | 모든 설정을 기본값으로 | 모두 접힘 | 꺼짐 | 그대로 |

묶음의 버튼으로 되돌린 설정의 목록이 펼쳐져 있으면, 목록은 펼쳐진 채로 체크만 기본값으로 돌아갑니다. Reset to Defaults로 접힌 목록은 다시 펼치면 기본값이 체크되어 있습니다. 확인 창에서 `Cancel`을 누르면 설정도 화면도 바뀌지 않습니다.

노트에 들어가는 글자를 바꾸는 LaTeX Conventions가 맨 위에 있고, 수식의 모양만 바꾸는 묶음, `custom`의 이름과 모양에 관한 묶음, 수식 번호와 인용에 관한 묶음, 편집 화면에 관한 묶음이 차례로 이어집니다.

잘못 적으면 그 칸 아래에 알립니다.

| 설정 | 알림 | 뜻 |
|---|---|---|
| Words for Notes에 더하는 단어 | `Write spaces between the words, not commas.` | 쉼표로 구분했습니다. `i.e.,`처럼 마침표 뒤에 오는 쉼표는 단어의 일부로 받습니다. |
| | `… cannot be used. A word has two letters or more, and no LaTeX.` | 한 글자이거나 `\`, `{`, `}`, `$`, `&`가 들어 있습니다. |
| | `… is a name in snippets.js already.` | `snippets.js`의 수식 이름과 겹칩니다. |
| Gap | `Not a length. Write a number and a unit, such as 0.5em or 6pt.` | MathJax가 읽지 못하는 값입니다. |
| Size | `Write a number such as 1.1.` | 숫자가 아니거나 0입니다(8.5). |
| List Width, List Height | `Write a number of pixels, such as 600.` | 단위 없이 적은 숫자가 아닙니다(11.4). |
| Label Size | `… is not supported. Write underbrace, overbrace, or an arrow such as xrightarrow.` | 8.2의 명령어가 아닙니다. |
| Color Palette | `A name has only letters, digits and hyphens, and starts with a letter.` | 이름에 쓸 수 없는 글자가 있습니다. |
| | `Write the name of a CSS color, or a hex value such as #1e90ff.` | 색을 다른 표기로 적었습니다. |
| | `… is not a CSS color.` | 브라우저가 모르는 색 이름입니다. |
| Color, Color of Other Notes, Color of Missing Numbers, Highlight Color | `… is not a CSS color.` | 팔레트의 이름도 아니고 브라우저가 아는 색도 아닙니다. `rgb(255, 0`처럼 괄호를 닫지 않은 값과, 색을 적는 데 쓰지 않는 기호가 든 값도 색이 아닙니다. |
| Label Size, Color Palette | `… is in the list already. Only the first one counts.` | 같은 명령어나 이름을 두 번 적었습니다. |

- 글로 적는 설정(Gap, Size, List Width, List Height)과 목록 아래의 칸(Words for Notes에 더하는 단어, Label Size에 더하는 명령어, Color Palette에 더하는 이름)은 잘못된 값을 저장하지 않습니다.
- 목록의 줄에 있는 칸과 색 칸(Color, Color of Other Notes, Color of Missing Numbers, Highlight Color)은 잘못 적어도 저장하지만 쓰지 않습니다. 이미 있는 줄을 고치는 중에는 잠깐 틀린 값을 지나가기 때문입니다.
- 잘못 적은 색은 비워 둔 것으로 칩니다. 그 칸을 비웠을 때의 색이 쓰이고, 색 선택기도 그 색을 보여 줍니다. `rgb(`까지만 친 순간도 잘못 적은 색입니다.
- 색 칸에는 영문자, 숫자, 공백과 `#`, `%`, `.`, `,`, `(`, `)`, `/`, `+`, `-`, `_`만 쓸 수 있고, 괄호는 짝이 맞아야 합니다. 색은 플러그인이 만드는 CSS 규칙에 적은 그대로 들어가므로, 닫지 않은 괄호나 따옴표, 주석 기호가 있으면 뒤따르는 규칙(다른 칸의 색, 목록의 크기)까지 동작하지 않게 되기 때문입니다. 그래서 `calc(255 * 0.5)`처럼 `*`가 든 값은 받지 않습니다.
- `data.json`을 직접 고쳐도 같은 검사를 거칩니다. 설정 화면이 받지 않는 값은 그 설정의 기본값으로 읽습니다. 목록에서 고르는 설정은 `data.json`에 띄어쓰기로 구분한 글로 들어 있고, Environments에 8.1의 표에 없는 이름이 있거나 Leading Symbols에 명령이 아닌 것이 있으면 기본값으로 읽습니다.

## 16. snippets.js

플러그인 폴더(`.obsidian/plugins/latex-toolkit/`)에 있는 파일 하나로 이름과 결과를 관리합니다.

- 파일을 고치고 Obsidian 창으로 돌아오면 다시 읽습니다. 내용이 그대로면 아무 일도 하지 않습니다. build는 필요 없습니다. 명령 `Reload snippets.js`는 내용이 그대로여도 다시 읽습니다.
- 읽으면 `Loaded 300 names from snippets.js.`처럼 알립니다.
- 잘못된 곳이 있으면 몇 행의 어느 항목인지 알리고(다섯 개까지), 마지막으로 읽은 정상 내용을 계속 씁니다. 처음부터 잘못되어 있으면 고칠 때까지 이름이 동작하지 않습니다.
- 파일을 읽지 못하면(다른 프로그램이 쓰고 있는 중이거나 권한이 없을 때) 이유를 알리고, 마지막으로 읽은 정상 내용을 계속 씁니다. 창으로 돌아올 때마다 다시 읽어 봅니다. 플러그인의 나머지 기능은 그대로 동작합니다.

### 16.1 플러그인과 파일의 분담

규칙은 플러그인에, 목록은 파일에 둡니다.

| 하는 일 | 플러그인 | `snippets.js` |
|---|---|---|
| 이름을 명령어로 | 끊어 읽는 규칙 | 이름, 약어, 끊는 위치의 예외 |
| 글꼴, 악센트, 첨자 | "기호 하나"를 찾는 규칙, 숫자 첨자 | `bf`, `hat`, `ii`, `star` 등의 목록 |
| 틀 | 칸 이동, Tab으로 펼치기 | 틀의 내용 |
| 공백 | 전부 | 없음 |
| 괄호 | 자동 확대, `\mid` 확대, brace 크기 | 괄호의 틀 |
| 환경 | 키 동작, `\begin`과 `\end` 붙이기, 줄 간격 | 환경의 이름과 틀 |
| 조건과 설명, 명제를 잇는 기호 | 앞부분 붙이기, `cases` 쉼표, 윗줄의 `&`, 단어와 기호의 목록(설정) | 결과가 따로 있는 `cause`, `desc`, 기호를 만드는 이름 |
| 색 | 팔레트, `color-이름` | 수식의 `color`, 본문의 `css-color`와 `C` |
| 본문 | 이름을 찾는 규칙, `Eq. `의 닫는 괄호 넘기, caption 안의 Enter(14.1) | 이름과 결과, caption의 class |

### 16.2 구성

먼저 **어디서 동작하는지**로 크게 묶고, 그 안을 **어떻게 동작하는지**로 나눕니다. 안쪽 이름이 같으면 동작도 같습니다.

| 묶음 | 동작하는 곳 | 안의 그룹 |
|---|---|---|
| `math` | 모든 수식 | `names`, `aliases`, `wrappers`, `scripts`, `templates`, `expand`, `visual` |
| `env` | 별행 수식(`$$`) | `aliases`, `templates`, `annotations` |
| `text` | 본문 | `aliases`, `templates`, `visual`, `custom` |
| `exceptions` | 이름을 읽는 방법과 키의 예외 | 분류만 있습니다. |

| 그룹 | 동작 | 예 |
|---|---|---|
| `names` | 이름을 치면 같은 이름의 명령어가 됩니다. | `alpha` → `\alpha` |
| `aliases` | 치면 정해진 글자가 됩니다. | `ceq` → `\coloneqq`, `teq` → `&=` |
| `wrappers` | 뒤에 오는 기호 하나에 붙습니다. | `bfx` → `\mathbf{x}`, `ddx` → `\,dx` |
| `scripts` | 앞에 있는 기호 하나에 첨자를 붙입니다. | `xii` → `x_{i}` |
| `templates` | 치면 칸이 있는 틀이 됩니다. | `frac` → `\frac{‸}{}`, `mk` → `$‸$` |
| `expand` | 이름 뒤에서 Tab을 누르면 틀로 펼쳐집니다. | `sum` Tab → `\sum_{i=1}^{N}` |
| `visual` | 선택하고 키를 누르면 감쌉니다. | `U` → `\underbrace{...}_{‸}` |
| `annotations` | 상황에 맞는 앞부분이 붙습니다(5.2). `where`처럼 글자만 넣는 단어는 설정에 적습니다. | `cause` → `&&\because` |
| `custom` | `templates`와 같지만, 모양을 정하는 CSS가 `custom.css`에 있습니다(16.5). | `h4` → `<span class="h4">‸</span>` |

대문자로 쓴 이름은 그룹 안의 분류입니다. 분류는 아래가 전부이고, 그 밖의 대문자 이름(`PP` 등)은 보통 항목입니다.

| 그룹 | 분류 | 뜻 |
|---|---|---|
| `names` | `LETTER`, `ORD`, `FUNC`, `OPR`, `BIN`, `REL` | TeX의 기호 분류입니다(글자, 보통 기호, 함수, 큰 연산자, 이항 연산자, 관계 기호). 동작은 모두 같습니다. |
| `wrappers` | `FONT` | 글꼴 명령어로 감쌉니다. `bfx` → `\mathbf{x}` |
| | `ACC` | 같은 이름의 악센트로 감쌉니다. `hatx` → `\hat{x}` |
| | `PREFIX` | 앞에 붙입니다. `ddx` → `\,dx` |
| `scripts` | `OPEN` | 첨자 칸을 엽니다. `x_` → `x_{‸}` |
| | `DOUBLE` | 두 번 치면 아래 첨자가 됩니다. `xii` → `x_{i}` |
| | `SUP` | 위 첨자로 붙입니다. `Ainv` → `A^{-1}` |
| `env`의 `templates` | `ENV` | 환경의 이름입니다. `\begin`, `\end`와 줄바꿈은 플러그인이 붙입니다. |
| | `MAT` | 행렬 환경의 이름입니다. 인라인에서도 동작하고, 그때는 한 줄로 넣습니다. |
| `exceptions` | `SPLIT` | 이어서 친 글자를 끊을 위치입니다. `x\|inn`은 `xinn`을 `x`와 `inn`으로 끊습니다. `x\|if`처럼 설정에 적은 단어도 쓸 수 있습니다. |
| | `WORD` | 앞뒤가 공백, 문장 부호, 줄의 처음이나 끝일 때만 동작하는 본문의 이름입니다. `admin`의 `dm`은 그대로 둡니다. |
| | `BR` | 안에서 Enter가 `<br>`을 넣는 `<span>`의 class입니다(14.1). |
| | `ITEM` | 안에서 Enter가 새 줄을 다음 번호로 시작하는 `<span>`의 class입니다(14.1). |

- `env`는 환경 없이 `$$`만 있는 수식에서도 동작합니다. 행렬(`MAT`)만은 인라인에서도 동작합니다.
- 플러그인이 자기 글자를 붙여서 쓰는 분류는 적는 모양이 정해져 있고, 다르게 적으면 알립니다. 이름을 한 줄에 모아 적는 분류(`names`의 분류와 `ACC`)에는 영문자로 된 이름만 적습니다. 앞에 `\`를 붙여 명령어로 쓰기 때문에, `'\\alpha'`나 `'alpha, beta'`처럼 적으면 그 이름이 동작하지 않습니다. `DOUBLE`에는 영문자를 한 글자씩 적습니다. `ENV`와 `MAT`의 결과는 `align*`처럼 환경의 이름만 적습니다. `OPEN`의 결과는 `_{$0}`나 `^{$0}`입니다.
- 같은 이름은 치는 곳마다 하나만 둘 수 있습니다. 수식의 이름끼리, 본문의 이름끼리 겹치면 알립니다.
- 글을 적는 자리(`\text{…}` 등, 2.1)에서는 이름을 읽지 않습니다. `'%': '\\%'`처럼 TeX의 특수 문자(`#`, `$`, `%`, `&`, `_`, `{`, `}`) 하나에 `\`만 붙이는 약어만은 거기서도 동작합니다. MathJax가 글 안에서도 이 문자들을 특수 문자로 읽고, `\`를 붙여야 그 문자로 그리기 때문입니다(4.7).

### 16.3 적는 방식

- 묶음과 그룹의 이름은 JS 관례대로 소문자로 씁니다. 들여쓰기는 tab, 따옴표는 `'`입니다.
- 분류는 한 줄에 모아 적습니다. 나머지는 항목마다 한 줄씩 적고, 관련 있는 것끼리 이웃하게 둡니다.
- 결과가 같은 이름은 띄어쓰기로 구분해 함께 적습니다. 예: `'argmax amax'`
- 공백으로 끝나는 이름은 나누지 않고 통째로 이름 하나로 읽습니다. 예: `'Eq. '`, `',  '`
- 별행과 인라인의 결과가 다르면 `{ block: ..., inline: ... }`으로 나눠 적습니다. `math` 묶음에서만 쓸 수 있습니다.
- `$0`, `$1`은 Tab으로 옮겨 가는 칸이고, `${1:x}`는 `x`가 미리 들어 있는 칸입니다. 번호는 `$0`부터 빠짐없이 매깁니다. 미리 넣는 글자에는 `{`와 `}`를 쓸 수 없고, 글자 없이 `${1}`로 적은 것은 칸이 아닙니다. 이렇게 적으면 칸으로 읽히지 않고 `$`가 노트에 그대로 들어가므로 알립니다.
- `${VISUAL}`은 선택한 부분이고, `${EACH_LINE}`은 선택한 줄마다 하나씩 적용하라는 뜻입니다. `visual`에서만 씁니다.
- 백슬래시는 두 번 적습니다. 예: `'\\alpha'`. 한 번만 적으면 알립니다.
- 줄바꿈은 `\n`입니다. 다만 바로 뒤에 `e`, `i`, `u`, `ot`, `eq`처럼 `n`과 합치면 명령어 이름(`\ne`, `\ni`, `\nu`, `\not`, `\neq`)이 되는 단어가 오면, 그 명령어의 백슬래시를 한 번만 적은 것으로 읽고 알립니다. 줄바꿈 뒤에 그런 단어를 두려면 `\n` 뒤에 한 칸을 띄웁니다.
- `visual`의 키는 한 글자입니다.
- 주석은 달지 않습니다. 이름으로 드러나지 않는 것은 이 문서에 적습니다.

### 16.4 Latex Suite의 옵션과의 대응

Latex Suite는 snippet마다 `options: "rmA"`처럼 옵션을 적습니다. 이 파일에서는 묶음과 그룹이 그 일을 대신하므로 옵션을 적지 않습니다.

| 옵션 | 뜻 | 이 파일에서 |
|---|---|---|
| `m` | 모든 수식 | `math` |
| `M` | 별행 수식만 | `env`. 결과만 다르면 `block:` |
| `n` | 인라인 수식만 | 결과만 다르면 `inline:` |
| `t` | 본문 | `text` |
| `A` | 치는 즉시 | `expand`와 `visual`을 뺀 모든 그룹 |
| `A` 없음 | Tab을 눌러야 | `expand` |
| `v` | 선택한 뒤 키를 누름 | `visual` |
| `w` | 단어 단위 | `exceptions`의 `WORD` |
| `r` | 정규식 | 없음. 규칙은 플러그인이 가집니다. |
| `priority` | 겹칠 때의 순서 | 없음. 끊어 읽는 규칙(2.1)이 정합니다. |

항목 하나만 동작을 바꾸려면 옵션을 고치는 대신 그 항목을 맞는 그룹으로 옮깁니다.

### 16.5 custom.css

`custom`의 이름이 쓰는 CSS입니다. `snippets.js`와 같은 폴더에 있고, 파일을 고친 뒤 Obsidian 창으로 돌아오면 다시 읽습니다. 읽지 못하면 이유를 알리고, 적용하고 있던 규칙을 그대로 둡니다.

| 이름 | selector | 모양 |
|---|---|---|
| `h4`, `#### ` | `.h4` | 굵은 글씨. 뒤에 마침표와 공백이 붙어 보입니다. |
| `callout` | `.callout[data-callout="callout"]` | 배경과 아이콘 없이 직각 테두리만 있는 상자 |
| `call-center` | `.callout[data-callout="center"]` | 상자와 제목 없이 내용만 가운데 정렬. 목록은 왼쪽 정렬 |
| `css-caption` | `.caption` | 작은 회색 글씨, 가운데 정렬 |
| `css-math-caption` | `.math-caption` | 작은 회색 글씨, 왼쪽 들여쓰기 |

- 설정의 Use Custom Names and Styles를 끄면 `custom`의 이름이 동작하지 않고, `custom.css`도 적용하지 않습니다. 이미 쓴 제목과 캡션은 일반 글자로 보입니다. 노트의 내용은 바뀌지 않습니다.
- 그 아래에서 이름을 하나씩 끄면 그 이름만 동작하지 않습니다. CSS는 그대로라서 이미 쓴 노트의 모양은 바뀌지 않습니다.
- `.h4`의 마침표와 공백은 CSS가 붙이므로 노트에는 적지 않습니다. `?`로 끝나는 제목은 `**Why?**`처럼 굵은 글씨로 씁니다.
- `.caption`은 새 줄에서 시작해야 가운데에 옵니다.
- 캡션의 회색은 Color Palette의 `gray`입니다. 팔레트에 있는 색은 모두 `var(--latex-toolkit-이름)`으로 쓸 수 있습니다. 팔레트에서 지웠을 때 쓸 색은 `var(--latex-toolkit-gray, gray)`처럼 뒤에 적습니다.
- `[!callout]`과 `[!center]`의 규칙은 그 callout에만 적용되고, 안에 넣은 다른 callout에는 적용되지 않습니다.
- 같은 CSS가 Obsidian의 CSS snippets에도 있으면 한쪽은 지웁니다. 둘 다 있으면 어느 쪽이 적용되는지 헷갈립니다.

## 17. 명령, 알림, 상태 표시줄

플러그인이 화면에 띄우는 글은 모두 영어입니다.

| 명령 | 하는 일 |
|---|---|
| `Reload snippets.js` | `snippets.js`를 다시 읽습니다. |
| `Copy diagnostics` | Obsidian과 MathJax의 버전, 커서 주변의 구조를 복사합니다. 노트의 글은 들어가지 않습니다. Obsidian을 올린 뒤 동작이 이상할 때 씁니다. |
| `Autonumber equations in current file` | 노트의 수식에 번호를 매기고(9장), 수식이 없는 번호를 인용한 줄을 알려 줍니다(10.2). 노트가 열려 있으면 편집 모드와 읽기 모드 모두에서 나옵니다. |
| `Format captions in current file` | 노트의 caption을 칠 때 나오는 모양으로 맞춥니다(14.2). 노트가 열려 있고 `snippets.js`를 읽었으면 편집 모드와 읽기 모드 모두에서 나옵니다. |

| 알림 | 뜻 |
|---|---|
| `Loaded … names from snippets.js.` | 파일을 읽었습니다. |
| `snippets.js has errors. Still using the last valid version.` | 잘못된 곳이 있어서 이전 내용을 씁니다. 아래에 행과 이유가 이어집니다. |
| `snippets.js has errors. Snippets are off until it is fixed.` | 처음부터 잘못되어 이름이 동작하지 않습니다. |
| `snippets.js not found.` | 플러그인 폴더에 파일이 없습니다. 아래에 찾아본 경로가 이어집니다. |
| `snippets.js could not be read.` | 파일은 있지만 읽지 못했습니다. 아래에 이유가 이어집니다. 이전 내용을 쓰고, 창으로 돌아오면 다시 읽어 봅니다. |
| `Loaded custom.css.` | 고친 파일을 다시 읽었습니다. 시작할 때는 알리지 않습니다. |
| `custom.css not found.` | 플러그인 폴더에 파일이 없습니다. 아래에 찾아본 경로가 이어집니다. 시작할 때만 알립니다. |
| `custom.css could not be read.` | 파일은 있지만 읽지 못했습니다. 아래에 이유가 이어집니다. 적용하고 있던 규칙은 그대로입니다. |
| `LaTeX Toolkit: could not connect to MathJax. Run "Copy diagnostics" and report it.` | 표시 기능(8장)을 연결하지 못했습니다. |
| `Diagnostics copied. They contain no text of the note.` | `Copy diagnostics`가 끝났습니다. |
| `Reset … to defaults.` | 설정 화면에서 묶음의 설정을 기본값으로 되돌렸습니다(15장). `…`은 `Row Gap` 같은 묶음의 이름입니다. |
| `Reset all settings to defaults.` | Reset to Defaults로 모든 설정을 되돌렸습니다. |
| `Numbered … equations.` | 번호를 매겼습니다. 번호가 있는 수식의 수를 알려 줍니다. |
| `All … equations have their numbers already.` | 바꿀 것이 없었습니다. |
| `This note has no equations to number.` | 번호를 받을 수식이 없습니다. |
| `Updated … citations in this note and … in … other notes.` | 번호가 바뀐 수식의 인용을 고쳤습니다. |
| `More than one equation had the number …. Its citations now point to the first one.` | 같은 번호가 두 수식에 있었습니다(9.5). |
| `Skipped the equation on line …: it shares a line with text.` | 글과 같은 줄에 있는 수식은 건너뜁니다(9.4). 여러 개이면 `Skipped … equations that share a line with text: lines …, ….`입니다. |
| `The $$ on line … is never closed. No equation was numbered.` | 닫히지 않은 `$$`가 있어서 아무것도 바꾸지 않았습니다. |
| `Could not update the citations in ….` | 그 노트의 파일을 고치지 못했습니다. |
| `A citation on line … names a number that no equation has.` | 수식이 없는 번호를 인용한 줄입니다(10.2). 여러 줄이면 `Citations on lines …, … name numbers that no equation has.`입니다. |
| `A citation on line … named a number that no equation had. An equation has it now.` | 수식이 없던 번호를 가리키던 인용이 이제 수식을 가리킵니다(9.5). 여러 줄이면 `Citations on lines …, … named numbers that no equation had. Equations have them now.`이고, 다른 노트의 인용이면 줄 대신 그 노트의 경로를 알려 줍니다. |
| `Fixed … captions.` | `Format captions in current file`이 caption을 고쳤습니다. 고친 caption의 수를 알려 줍니다. |
| `No captions to fix.` | 고칠 것이 없었습니다. |

상태 표시줄은 설정에서 켰을 때만 보입니다. 커서가 있는 곳을 플러그인이 어떻게 읽는지 보여 주므로, 이름이 바뀌지 않을 때 이유를 찾는 데 씁니다.

| 표시 | 뜻 |
|---|---|
| `Text` | 본문 |
| `Inline math` | 인라인 수식 |
| `Block math › align* › column 2` | 별행 수식의 `align*` 안, 둘째 칸 |
| `Block math › {} depth 1` | 중괄호 한 겹 안 |
| `Block math › in \text (words)` | `\text{}` 안. 이름을 읽지 않고, `%`만 `\%`로 바꿉니다(4.7). |
| `Block math › in \tag (kept as typed)` | 이름을 적는 자리. 이름을 읽지 않습니다. |
| `Block math › in % (kept as typed)` | 주석 안. `\verb`의 글자 안이면 `in \verb`입니다(4.7). |

## 18. 알려진 한계

| 치는 것 | 결과 | 설명 |
|---|---|---|
| `grad_` | `\nabla_{}_{‸}()` | `grad` 바로 뒤에 `_`를 치면 첨자가 둘이 됩니다. `grad`의 첨자 칸은 Tab으로 갑니다. |
| `dint0` Tab `1` Tab `f` Tab `(` | `\int_{0}^{1}f\,d(«x»)` | Tab이 선택해 둔 기본값 위에서 `(`나 `{`를 치면, 바꿔 쓰지 않고 괄호로 감쌉니다. |

| 처음 | 누르는 키 | 결과 | 설명 |
|---|---|---|---|
| `\begin{cases}`<br>`x‸, \\`<br>`\end{cases}` | Shift+Enter | `\begin{cases}`<br>`x, \\`<br>`‸, \\`<br>`\end{cases}` | 이미 있는 쉼표 앞에서 Shift+Enter를 누르면 쉼표가 다음 줄로 넘어갑니다. |
| `x‸_{i}` | `2` | `x_{2}‸_{i}` | 기호와 이미 있는 아래 첨자 사이에서 숫자를 치면 첨자가 둘이 됩니다. |

- 구간 `[0,1)`의 괄호는 짝이 없는 것으로 보고 빨간색으로 칠합니다.
- 커서 여러 개 가운데 일부에서만 이름이 바뀌었으면(수식 안의 커서와 본문의 커서), Backspace와 Ctrl+Z는 그 변환을 되돌리지 않습니다. Backspace는 커서마다 글자 하나를 지웁니다. 예: `$x‸$ and ab‸`에서 `alpha`를 치고 Backspace를 누르면 `$x\alph‸$ and abalph‸`
- 환경 안의 Tab과 Shift+Enter는 기호에 딸린 인자와 첨자를 바로 뒤의 `{`, `_`, `^`로 알아봅니다(4.3, 4.4). 커서를 다음 자리에 직접 두고 누르면 그 자리에 `&`나 `\\`가 들어갑니다: `\sqrt‸[3]{x}`, `x‸'`, `x_‸i`, `\left(a\right‸)`, 사이를 띄어 쓴 `x‸ _{i}`.
- 주석이 끝나는 자리(4.7)는 `{` 앞의 글자만 보고 정하므로, 다음 `{…}` 안의 주석은 MathJax와 다르게 읽습니다: 인자를 받지 않는 명령 바로 뒤(`\alpha{x % …}`), 인자의 수보다 많은 `{…}`(`\frac{a}{b}{c % …}`), 중괄호 없이 쓴 인자 뒤(`\frac1{b % …}`), 본문을 수식으로 읽는 `\substack{…}`. 그 `{…}`를 닫는 `}`가 주석과 같은 줄에 있을 때만 차이가 납니다.
- 이름을 적는 자리(`\tag{…}`, `\operatorname{…}` 등, 2.1)에서는 `%`를 친 대로 둡니다. MathJax는 거기서도 `%`를 주석으로 읽으므로, 퍼센트 기호는 `\%`를 직접 칩니다.
- 설정 화면에서 접은 묶음의 설정은 Obsidian 설정 창의 검색에 나오지 않습니다(15장). 접은 묶음의 줄은 Obsidian에게 숨긴 줄이고, Obsidian은 숨긴 줄을 검색에서 뺍니다. 묶음을 펼치면 다시 나옵니다.
- 설명(8.2) 안에 `\over`, `\atop`, `\choose`를 쓰면 설정한 크기가 그 앞부분에만 적용됩니다. MathJax가 크기 명령의 범위를 이 명령에서 끝내기 때문입니다. `\frac`, `\binom`으로 적으면 전체에 적용됩니다.
- callout 밖의 별행 수식에서 첫 줄을 뺀 모든 줄이 `>`로 시작하면, 편집 모드에서 그 `>`를 callout 표시로 읽어 떼고 그립니다(8.4). 수식의 글자만으로는 callout 안의 수식과 구별할 수 없기 때문입니다. 닫는 `$$`를 따로 한 줄에 두면 마지막 줄이 `>`로 시작하지 않으므로 생기지 않습니다.

노트를 읽어서 고치는 명령(`Autonumber equations in current file`, `Format captions in current file`)은 Markdown을 다음만큼만 읽습니다.

- 코드 블록은 ```` ``` ````나 `~~~`로 감싼 것만 코드로 읽습니다. 네 칸 들여쓰기로 만든 코드 블록 안의 수식과 caption은 본문의 것으로 읽습니다.
- 표의 행은 `|`로 시작하는 줄만 표로 읽습니다. `|` 없이 시작하는 행에 있는 caption은 본문의 caption으로 읽으므로, `</span>`이 새 줄로 내려가 그 표가 끊어집니다.
- caption 안에서 줄 맨 앞의 `>`는 callout 표시로 읽습니다.
- 수식을 열지 않는 `$`(금액 등)가 caption의 `<br>` 옆에 있으면, 공백이 지워진 뒤 그 `$`가 뒤에 오는 `$`와 짝을 이뤄 수식으로 읽힐 수 있습니다. 글자로 쓰는 `$`는 `\$`로 적습니다.
