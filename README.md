# LaTeX Toolkit

A personal Obsidian plugin that merges the LaTeX features I actually use from
[Latex Suite](https://github.com/artisticat1/obsidian-latex-suite) and
[Equation Citator](https://github.com/friedparrot/obsidian-equation-citator) into a single,
smaller codebase.

- **Not a fork.** Features are ported selectively into a fresh TypeScript + CodeMirror 6 codebase.
- **Desktop only** (`isDesktopOnly: true`).
- Plugin id: `latex-toolkit`.
- Needs Obsidian 1.14.0 or newer.

## Features

- **Typing formulas** (from Latex Suite): names that turn into commands without a backslash,
  templates with holes, brackets, environments and their keys, LaTeX conventions, and display
  features that change only what the screen shows.
- **Equation numbers** (from Equation Citator): one command numbers the equations of a note. A
  citation `$\ref{eq:1.1}$` is shown as `Eq. 1.1`, a list completes its number, and a preview
  shows the cited equation and jumps to it. Equations of other notes can be cited too.
- **Captions**: Enter inside a caption writes its line break or its next number, and one command
  puts the captions of a note into that shape.

## Documentation

The documents are on the [`docs`](https://github.com/soonoolimal/obsidian-latex-toolkit/tree/docs)
branch, in Korean.

| Document | Content |
|---|---|
| [features.md](https://github.com/soonoolimal/obsidian-latex-toolkit/blob/docs/features.md) | What the plugin does: keys and their results, the settings, the layout of `snippets.js` |
| [editing-rules.md](https://github.com/soonoolimal/obsidian-latex-toolkit/blob/docs/editing-rules.md) | How formulas are written, and why |
| [plugin-design.md](https://github.com/soonoolimal/obsidian-latex-toolkit/blob/docs/plugin-design.md) | How the code is built, and where it depends on Obsidian's internals |
| [handover-guide.md](https://github.com/soonoolimal/obsidian-latex-toolkit/blob/docs/handover-guide.md) | Where to start when you continue this plugin with a coding agent |

## Repository layout

```
src/                     plugin source (the only thing that is built)
  main.ts                entry point, connects the parts below
  core/                  pure functions on strings, no Obsidian or CodeMirror
  editor/                code for CodeMirror (the editor of Obsidian)
  obsidian/              code for the Obsidian API: files, settings, status bar, MathJax
tests/                   automatic tests, same layout as src/
snippets.js              snippet definitions (names, abbreviations, templates)
custom.css               CSS for the `custom` names in snippets.js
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

Prerequisites: [Node.js](https://nodejs.org/) 22 LTS or newer, Git for Windows.

### 1. Clone (or update an existing clone) with submodules

Fresh clone:

```bat
git clone --recurse-submodules https://github.com/soonoolimal/obsidian-latex-toolkit.git
```

Existing clone:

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

### 3. Installation

Open the vault once in Obsidian so that `.obsidian\` exists. In the commands below, replace
`C:\path\to\VaultName` with the folder of the vault. Obsidian loads a plugin from
`<vault>\.obsidian\plugins\<plugin id>\`, reading `manifest.json`, `main.js` and `styles.css`.
The plugin itself reads `snippets.js` and `custom.css` from the same folder.

**Option A: link the repo folder into the vault (recommended).**
A directory junction needs no admin rights and no Developer Mode. In `cmd`:

```bat
mkdir "C:\path\to\VaultName\.obsidian\plugins"
mklink /J "C:\path\to\VaultName\.obsidian\plugins\latex-toolkit" "C:\path\to\obsidian-latex-toolkit"
```

PowerShell equivalent:

```powershell
New-Item -ItemType Junction `
  -Path  "C:\path\to\VaultName\.obsidian\plugins\latex-toolkit" `
  -Target "C:\path\to\obsidian-latex-toolkit"
```

`mklink /D` (a symbolic link) also works, but requires an elevated prompt or Windows Developer Mode.
Because the whole repo is linked, the plugin's `data.json` (settings) will be written into the repo
root; it is git-ignored.

**Option B: copy the build output.** After `npm run build`:

```powershell
$dst = "C:\path\to\VaultName\.obsidian\plugins\latex-toolkit"
New-Item -ItemType Directory -Force $dst | Out-Null
Copy-Item main.js, manifest.json, styles.css, snippets.js, custom.css $dst
```

Then in Obsidian: Settings → Community plugins → turn off Restricted mode → enable **LaTeX Toolkit**.

**Auto-reload while developing.** Install the [Hot Reload](https://github.com/pjeby/hot-reload)
plugin in that vault. With Option A it detects the `.git` folder in the plugin directory and
reloads the plugin whenever `npm run dev` rewrites `main.js`. Without it, toggle the plugin off and
on, or run "Reload app without saving" from the command palette. The developer console is
`Ctrl+Shift+I`.

## License and attribution

This project's own code is released under the [MIT License](LICENSE).

It ports code from two upstream plugins, whose licenses were checked at the pinned versions:

- **Latex Suite** by artisticat1: MIT License, Copyright (c) 2022 artisticat1.
- **Equation Citator** by FriedParrot: **Apache License 2.0** (not MIT), Copyright 2025 FriedParrot.
  Apache-2.0 additionally requires that modified files carry a notice that they were changed.

Ported code keeps its original license. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
for details, the header convention for ported files, and the full license texts.
