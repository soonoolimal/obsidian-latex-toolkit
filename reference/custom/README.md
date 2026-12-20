# reference/custom

User-customized **bundled** builds of the upstream plugins (e.g. the edited `main.js`
from a vault's `.obsidian/plugins/<plugin>/`) live here, as read-only references for
diffing against the pinned upstream sources in `../latex-suite` and `../equation-citator`.

Suggested layout:

```
reference/custom/
  latex-suite/
    main.js            # customized bundle actually used in the vault
    main_original.js   # unmodified bundle of the same version, for diffing
    manifest.json      # records which upstream version the bundle came from
    data.json          # plugin settings (snippets, options) if useful
  equation-citator/
    ...
```

Notes:

- Nothing in `reference/` is compiled or bundled. `tsconfig.json` only includes `src/**`,
  and esbuild only follows imports from `src/main.ts`.
- `main.js` / `data.json` are git-ignored **only at the repo root** (`/main.js`), so the
  files here can be committed normally.
- Before committing `data.json`, check it contains nothing private.
