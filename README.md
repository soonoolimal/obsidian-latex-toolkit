# LaTeX Toolkit

A personal Obsidian plugin that merges the LaTeX features I actually use from
[Latex Suite](https://github.com/artisticat1/obsidian-latex-suite) and
[Equation Citator](https://github.com/friedparrot/obsidian-equation-citator) into a single,
smaller codebase.

- **Not a fork.** Features are ported selectively into a fresh TypeScript + CodeMirror 6 codebase.
- **Desktop only** (`isDesktopOnly: true`).
- Plugin id: `latex-toolkit`.

Status: in development. In formulas, the names, abbreviations and templates of `snippets.js` turn into
commands as you type (`alpha`, `xinnRR`, `frac`, `setminus`). Accents and fonts go around the next
symbol (`hatx`, `bfalpha`), subscripts and superscripts go to the one before (`x1`, `xii`, `Atop`), and
spaces are added only where they are needed. Tab moves through the holes of a template and adds the
limits of `sum` or `int`. In text, `mk` and `dm` open a formula, and names such as `->` turn into signs
and HTML. Keys such as `U` or `C` go around a selection. In block formulas, `ali`, `case` or `mat` open
an environment. There Shift+Enter starts a new row, Tab goes to the next cell of a matrix or leaves any
other environment, and notes such as `where` and `if` go to the right column. Brackets around `\frac`,
`\sum` and the like grow with `\left...\right`, and get a fixed size such as `\bigg` when a brace is put
in them. Tab also goes behind the next closing bracket and out of the formula, and Backspace in an empty
`$$` takes both dollars away. Brackets are coloured by pair, the pair around the cursor is marked, and
brackets or dollars without a partner are red. Block formulas in callouts are drawn without the `>` that
Live Preview adds. On the screen only, the rows of `align`, `gather` and `cases` get a gap of `0.5em`,
the labels of braces and long arrows are drawn larger, and colour names such as `green` are shown in the
colours of a palette, in formulas and in HTML. The settings change all three. They also switch the comma
in `cases`, the column for notes and the result below a formula that is edited in a quote on or off, and
show in the status bar how the plugin reads the place of the cursor.

## Repository layout

```
src/                     plugin source (the only thing that is built)
  main.ts                entry point, connects the parts below
  core/                  pure functions on strings, no Obsidian or CodeMirror
  editor/                code for CodeMirror (the editor of Obsidian)
  obsidian/              code for the Obsidian API: files, settings, status bar, MathJax
tests/                   automatic tests, same layout as src/
snippets.js              snippet definitions (names, abbreviations, templates)
manifest.json            Obsidian plugin manifest
versions.json            plugin version -> minAppVersion
esbuild.config.mjs       bundler config (outputs ./main.js)
styles.css               plugin CSS (loaded by Obsidian)
reference/               read-only references, never built
  latex-suite/           git submodule, pinned (see below)
  equation-citator/      git submodule, pinned (see below)
THIRD_PARTY_NOTICES.md   attribution and license texts for ported code
```

### Pinned upstream references

| Submodule | Upstream | Tag | Commit | Commit date |
|---|---|---|---|---|
| `reference/latex-suite` | artisticat1/obsidian-latex-suite | `1.14.7` | `897663a8ab5355180e1c69cb5c71265eb097ed27` | 2026-12-09 |
| `reference/equation-citator` | friedparrot/obsidian-equation-citator | `1.3.12` | `d9da5d033c93efdf9e923a03334028a8e9ab90d4` | 2026-09-13 |

Both are the latest release tags at the time the scaffold was created. Treat them as read-only.
To move a pin later:

```bat
cd reference\latex-suite
git fetch --tags
git checkout <new-tag>
cd ..\..
git add reference\latex-suite
git commit -m "Bump latex-suite reference to <new-tag>"
```

Then update the table above and `THIRD_PARTY_NOTICES.md`.

## Development setup (Windows)

Prerequisites: [Node.js](https://nodejs.org/) 20 LTS or newer, Git for Windows.

### 1. Clone (or update an existing clone) with submodules

Fresh clone:

```bat
git clone --recurse-submodules https://github.com/soonoolimal/obsidian-latex-toolkit.git
```

Existing clone (e.g. one made before the scaffold was merged):

```bat
git pull
git submodule update --init
```

Keep the clone **outside** your real vault.

### 2. Install and build

```bat
npm install
npm run dev
```

- `npm run dev` watches `src/` and rebuilds `main.js` (with inline sourcemap) on every save.
- `npm run build` type-checks with `tsc` and writes a minified production `main.js`.
- `npm run typecheck` runs `tsc` only.
- `npm test` runs the tests in `tests/`. They do not need Obsidian.

`main.js` is build output and is git-ignored.

### 3. Load it in a separate test vault

Create a dedicated test vault (e.g. `C:\Obsidian\TestVault`) and open it once in Obsidian so
that `.obsidian\` exists. Obsidian loads a plugin from
`<vault>\.obsidian\plugins\<plugin id>\`, reading `manifest.json`, `main.js` and `styles.css`.

**Option A: link the repo folder into the vault (recommended).**
A directory junction needs no admin rights and no Developer Mode. In `cmd`:

```bat
mkdir "C:\Obsidian\TestVault\.obsidian\plugins"
mklink /J "C:\Obsidian\TestVault\.obsidian\plugins\latex-toolkit" "C:\path\to\obsidian-latex-toolkit"
```

PowerShell equivalent:

```powershell
New-Item -ItemType Junction `
  -Path  "C:\Obsidian\TestVault\.obsidian\plugins\latex-toolkit" `
  -Target "C:\path\to\obsidian-latex-toolkit"
```

`mklink /D` (a symbolic link) also works, but requires an elevated prompt or Windows Developer Mode.
Because the whole repo is linked, the plugin's `data.json` (settings) will be written into the repo
root; it is git-ignored.

**Option B: copy the build output.** After `npm run build`:

```powershell
$dst = "C:\Obsidian\TestVault\.obsidian\plugins\latex-toolkit"
New-Item -ItemType Directory -Force $dst | Out-Null
Copy-Item main.js, manifest.json, styles.css $dst
```

Then in Obsidian: *Settings → Community plugins* → turn off Restricted mode → enable **LaTeX Toolkit**.

**Auto-reload while developing.** Install the [Hot Reload](https://github.com/pjeby/hot-reload)
plugin in the test vault. With Option A it detects the `.git` folder in the plugin directory and
reloads the plugin whenever `npm run dev` rewrites `main.js`. Without it, toggle the plugin off and
on, or run *Reload app without saving* from the command palette. The developer console is
`Ctrl+Shift+I`.

## License and attribution

This project's own code is released under the [MIT License](LICENSE).

It ports code from two upstream plugins, whose licenses were checked at the pinned versions:

- **Latex Suite** by artisticat1: MIT License, Copyright (c) 2022 artisticat1.
- **Equation Citator** by FriedParrot: **Apache License 2.0** (not MIT), Copyright 2025 FriedParrot.
  Apache-2.0 additionally requires that modified files carry a notice that they were changed.

Ported code keeps its original license. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
for details, the header convention for ported files, and the full license texts.
