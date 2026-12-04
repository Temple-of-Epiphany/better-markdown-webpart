/**
 * KaTeXLoader.ts
 *
 * Original work: Copyright (c) 2025 Nath Papadacis - MIT License (see LICENSE).
 * Modified by: Colin Bitterfield
 * Email: colin.bitterfield@templeofepiphany.com
 * Date Created: 2025 (upstream)
 * Date Updated: 2026-12-03
 * Version: 1.0.5
 *
 * Changelog:
 * 1.0.5 (2026-12-03): Stylesheet updated to KaTeX 0.16.47 to match the bundled katex
 *   package (0.16.9 had GHSA-3wc5-fcw2-2329, GHSA-f98w-7cxr-ff2h, GHSA-cvr6-37gx-v8wc).
 *   The Subresource Integrity hash was recomputed from the npm package's katex.min.css.
 */

// Keep KATEX_VERSION equal to the "katex" version in package.json; the hash belongs to that file.
const KATEX_VERSION: string = '0.16.47';
const KATEX_CSS_INTEGRITY: string = 'sha384-nH0MfJ44wi1dd7w6jinlyBgljjS8EJAh2JBoRad8a3VDw2K69vfaaqm4WnR+gXtA';

export class KaTeXLoader {
  private static isLoaded: boolean = false;

  public static loadKatexCss(): void {
    if (this.isLoaded) {
      return;
    }

    const head = document.getElementsByTagName('head')[0];
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://cdn.jsdelivr.net/npm/katex@${KATEX_VERSION}/dist/katex.min.css`;
    link.integrity = KATEX_CSS_INTEGRITY;
    link.crossOrigin = 'anonymous';
    head.appendChild(link);

    this.isLoaded = true;
  }

  public static get isKatexCssLoaded(): boolean {
    return this.isLoaded;
  }
}
