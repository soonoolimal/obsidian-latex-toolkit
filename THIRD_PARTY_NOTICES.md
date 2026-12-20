# Third-party notices

LaTeX Toolkit ports selected code from the following projects. Ported code keeps
its original license; files containing ported code carry a header comment naming
the upstream project and file they were derived from.

| Upstream | License | Copyright | Pinned reference |
|---|---|---|---|
| [artisticat1/obsidian-latex-suite](https://github.com/artisticat1/obsidian-latex-suite) | MIT | Copyright (c) 2022 artisticat1 | `1.14.7` (`897663a8ab5355180e1c69cb5c71265eb097ed27`) |
| [friedparrot/obsidian-equation-citator](https://github.com/friedparrot/obsidian-equation-citator) | Apache-2.0 | Copyright 2025 FriedParrot | `1.3.12` (`d9da5d033c93efdf9e923a03334028a8e9ab90d4`) |

Full license texts:

- [`licenses/latex-suite-MIT.txt`](licenses/latex-suite-MIT.txt)
- [`licenses/equation-citator-Apache-2.0.txt`](licenses/equation-citator-Apache-2.0.txt)

## Obligations to keep in mind when porting

- **MIT (Latex Suite)**: keep the copyright and permission notice (satisfied by this file and `licenses/`).
- **Apache-2.0 (Equation Citator)**: keep the license text and copyright notice, and
  mark modified files with a prominent notice that they were changed (Section 4(b)).
  Equation Citator ships no `NOTICE` file at the pinned version, so there is no
  NOTICE content to carry over. Re-check this when bumping the pin.

Suggested header for a ported file:

```ts
// Derived from friedparrot/obsidian-equation-citator@1.3.12 (src/path/to/file.ts),
// Apache-2.0, Copyright 2025 FriedParrot. Modified for LaTeX Toolkit.
```
