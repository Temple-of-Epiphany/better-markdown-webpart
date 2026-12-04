# Changelog

All notable changes to this fork of Better Markdown for SharePoint.
Upstream: https://github.com/npapadacis/better-markdown-webpart (MIT, Copyright (c) 2025 Nath Papadacis).

## 1.0.7 - 2026-12-03

### Fixed

- The web part's styles leaked onto the whole SharePoint page. Five partials (typography, code,
  blockquotes, tables, lists) were imported at the top level of the module stylesheet, so their
  bare element rules (`h1`-`h6`, `p`, `a`, `img`, `hr`, `code`, `blockquote`, `table`, `ul`, `ol`,
  `li`) applied to every page that hosts the web part. Visible symptom: `img { background-color:
  #fff }` painted a white box behind the site logo, hiding a white-on-transparent logo.
  - Those rules are now wrapped in `.betterMarkdown { }`. Class rules (including `.dark`, which sits
    on the same element as `.betterMarkdown`) are unchanged, and file order is unchanged.

## 1.0.6 - 2026-12-03

### Fixed

- Every diagram showed "Error rendering diagram: Cannot read properties of null (reading
  'firstChild')" (regression in 1.0.5). The web part requests two render passes at once, so each
  diagram was rendered twice with the same id; the first render's cleanup removed the temporary
  `d<id>` node that the second render was still using, and the second render's error replaced the
  drawn diagram.
  - Every render attempt gets a unique id.
  - Render passes are queued.
  - Each element is marked `data-bm-rendered="pending"` before rendering and is drawn once.
- Reproduced in a headless browser with Mermaid 11.17.2: two overlapping passes fail every diagram
  with the 1.0.5 logic and render every diagram with the 1.0.6 logic.

## 1.0.5 - 2026-12-03

### Security

- **Mermaid is bundled, not loaded from a CDN.** Mermaid 11.17.2 comes from npm and webpack emits
  it as a lazily loaded chunk in the package's own ClientSideAssets. Previously a script tag loaded
  `cdn.jsdelivr.net/npm/mermaid@11.12.0` with no Subresource Integrity check, so a compromised CDN
  path or package would have run arbitrary code on every page using the web part. The unused CDN
  entry in `config/config.json` "externals" is removed. The web part also stops using and
  reconfiguring a page-global `window.mermaid` (SharePoint's own copy).
- **Mermaid `securityLevel` is `strict`** (was `loose`): no click handlers and no raw HTML in
  diagram labels. Diagram source can come from an external URL, so it is treated as untrusted.
- **Diagram error messages are inserted as text**, not HTML, since they can echo diagram source.
- **markdown-it 13.0.2 -> 14.3.3**: GHSA-38c4-r59v-3vqw (ReDoS), GHSA-6v5v-wf23-fmfq and
  GHSA-r7fv-28h4-cvq7 (quadratic smartquotes). Pulls linkify-it 5.0.2: GHSA-22p9-wv53-3rq4 and
  GHSA-v245-v573-v5vm. 15.x was not used: it removes `md.utils.assign`, which markdown-it-emoji
  2.0.2 and markdown-it-multimd-table 4.2.3 (latest) still call.
- **KaTeX 0.16.9 -> 0.16.47**: GHSA-3wc5-fcw2-2329, GHSA-f98w-7cxr-ff2h, GHSA-cvr6-37gx-v8wc. The
  CDN stylesheet URL and its SRI hash are updated to match.
- **Monaco loader script** now carries an SRI hash and `crossOrigin`. The editor modules it fetches
  afterwards cannot carry SRI; Monaco loads only in edit mode.
- `@types/markdown-it` removed (unused; the code loads markdown-it with `require`).

### Known and accepted

- KaTeX GHSA-238p-pmpm-9mq7 (low): bypass of `trust` restrictions given a pre-existing prototype
  pollution. The web part leaves `trust` off. The fix (0.18.2+) is a breaking release that
  Mermaid 11 does not yet use.
- SPFx 1.21.1 framework advisories (ajv, validator via z-schema): those modules are provided by
  SharePoint at runtime and are not in this package. Clearing them needs an SPFx upgrade.
- Build-only toolchain advisories (gulp, webpack plugins): affect the build machine, not the package.

### Build

- `src/types/mermaid.d.ts` plus a tsconfig `paths` entry give the compiler an untyped stub for
  `mermaid`: its own declarations pull in `@types/d3-*`, newer syntax than the project's
  TypeScript 4.7 compiler. webpack still bundles the real package.

### Verified

- Production build and package succeed; solution and web part IDs unchanged.
- Runtime test of the compiled MarkdownProcessor: TOC, anchors, emoji, footnotes, abbreviations,
  tables, inline and block math, Mermaid blocks, highlighting, linkify, raw HTML escaped,
  `javascript:` links blocked, attrs, smart quotes - all pass with no plugin load errors.
- 21 production diagrams render under `securityLevel: 'strict'`.

## 1.0.4 - 2026-12-03

### Fixed

- Mermaid diagrams render, then break a moment later or after a page refresh, showing
  "Syntax error in text" or "Maximum text size in diagram exceeded" (upstream issue #2).
  Cause: diagrams were emitted as `<pre class="mermaid">`, the selector any other Mermaid
  instance on the page (SharePoint loads its own, 10.9.3) sweeps with `mermaid.run()`. That
  sweep re-rendered the web part's finished SVG as if it were diagram text. Small diagrams
  failed as a syntax error; diagrams whose SVG exceeds 50,000 characters failed the size limit.
  - Mermaid blocks are now emitted as `<pre class="bm-mermaid">`, out of reach of page-wide sweeps.
  - The diagram source is kept in `data-mermaid-source`; every render reads it, never the
    element's current HTML.
  - A rendered diagram is marked `data-bm-rendered="true"` and is never rendered twice.
  - Mermaid's temporary render node is removed when a render fails.

### Unchanged

- Solution ID and web part ID are unchanged, so this package replaces 1.0.3.0 in an app catalog
  and existing pages keep working without being edited.
