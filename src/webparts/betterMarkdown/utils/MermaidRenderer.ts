/**
 * MermaidRenderer.ts
 *
 * Original work: Copyright (c) 2025 Nath Papadacis - MIT License (see LICENSE).
 * Modified by: Colin Bitterfield
 * Email: colin.bitterfield@templeofepiphany.com
 * Date Created: 2025 (upstream)
 * Date Updated: 2026-12-03
 * Version: 1.0.6
 *
 * Changelog:
 * 1.0.6 (2026-12-03): Fix "Cannot read properties of null (reading 'firstChild')" on every
 *   diagram (regression in 1.0.5). The web part requests two render passes at once, so each
 *   diagram was rendered twice with the same id. When the first render finished, its cleanup
 *   removed the temporary "d<id>" node, which by then belonged to the second render, so the
 *   second render failed and its error replaced the drawn diagram. Every render attempt now
 *   gets a unique id, render passes are queued, and each element is claimed ('pending')
 *   before it is rendered, so it is drawn once.
 * 1.0.5 (2026-12-03): Security. Mermaid is bundled from npm (mermaid 11.17.2) and loaded
 *   lazily as a webpack chunk from this package's own assets, instead of a script tag to
 *   cdn.jsdelivr.net with no integrity check. The web part no longer uses or reconfigures a
 *   page-global window.mermaid (SharePoint's own copy). securityLevel 'loose' -> 'strict':
 *   no click handlers and no raw HTML in diagram labels.
 * 1.0.4 (2026-12-03): Render each diagram from its stored source (data-mermaid-source) and
 *   mark it rendered, so a re-render or a page-wide mermaid.run() never feeds generated SVG
 *   back into Mermaid. Fixes "Syntax error in text" and "Maximum text size in diagram
 *   exceeded" after refresh (upstream issue #2).
 */

// Shared configuration; only the theme varies.
function buildMermaidConfig(theme: string): any {
  return {
    startOnLoad: false,
    theme: theme === 'dark' ? 'dark' : 'default',
    // 'strict': text in diagrams is encoded and click interactions are disabled. Diagram
    // source can come from an external URL (FileSourceManager), so it is untrusted input.
    securityLevel: 'strict',
    flowchart: {
      htmlLabels: true,
      curve: 'basis',
      padding: 15,
      nodeSpacing: 50,
      rankSpacing: 50,
      wrappingWidth: 200
    },
    wrap: true,
    fontSize: 16,
    fontFamily: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif',
    gantt: {
      fontSize: 14,
      fontFamily: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif'
    },
    sequence: {
      fontSize: 14,
      fontFamily: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif',
      wrap: true,
      width: 150
    }
  };
}

// Page-wide counter so every render attempt, from every web part instance, gets its own id.
let renderSequence: number = 0;

export class MermaidRenderer {
  private renderQueue: Promise<void> = Promise.resolve();
  private isInitialized: boolean = false;
  private theme: string = 'default';
  // This web part's own Mermaid instance, from the bundled npm package.
  private mermaidInstance: any = null;
  private loading: Promise<any> | null = null;

  public get initialized(): boolean {
    return this.isInitialized;
  }

  /**
   * Load the bundled Mermaid module once. webpack emits it as a separate chunk in the
   * package's ClientSideAssets, so pages without diagrams never download it.
   */
  private loadMermaid(): Promise<any> {
    if (this.mermaidInstance) {
      return Promise.resolve(this.mermaidInstance);
    }
    if (!this.loading) {
      this.loading = import(/* webpackChunkName: 'mermaid' */ 'mermaid')
        .then((mod: any) => {
          this.mermaidInstance = mod && mod.default ? mod.default : mod;
          return this.mermaidInstance;
        })
        .catch((e: Error) => {
          this.loading = null;
          throw e;
        });
    }
    return this.loading;
  }

  public async initialize(theme: string = 'default'): Promise<void> {
    this.theme = theme;
    try {
      const instance = await this.loadMermaid();
      instance.initialize(buildMermaidConfig(theme));
      this.isInitialized = true;
      console.log('✅ MermaidRenderer: bundled Mermaid initialized');
    } catch (e) {
      console.error('❌ MermaidRenderer: failed to load or initialize Mermaid:', e);
    }
  }

  /**
   * Render passes are queued: the web part can ask for two at once (for example an initial
   * render and a re-render). Overlapping passes would render the same diagram twice.
   */
  public renderDiagrams(containerElement: HTMLElement, errorStyleClass: string): Promise<void> {
    const run = (): Promise<void> => this.renderDiagramsNow(containerElement, errorStyleClass);
    this.renderQueue = this.renderQueue.then(run, run);
    return this.renderQueue;
  }

  private async renderDiagramsNow(containerElement: HTMLElement, errorStyleClass: string): Promise<void> {
    // ".bm-mermaid" is what MarkdownProcessor emits; "pre.mermaid" is kept so content
    // rendered by an older build of this web part still draws until it is re-saved.
    const mermaidElements = containerElement.querySelectorAll('pre.bm-mermaid, pre.mermaid');
    if (mermaidElements.length === 0) {
      return;
    }

    if (!this.isInitialized) {
      await this.initialize(this.theme);
    }
    const mermaidInstance = this.mermaidInstance;
    if (!mermaidInstance || !this.isInitialized) {
      mermaidElements.forEach(element => {
        element.innerHTML = `<div class="${errorStyleClass}">Mermaid library could not be loaded. Please check the browser console for details.</div>`;
      });
      return;
    }

    for (let i = 0; i < mermaidElements.length; i++) {
      const element = mermaidElements[i] as HTMLElement;

      // Already drawn, or being drawn, by this web part: never render an element twice.
      const state = element.getAttribute('data-bm-rendered');
      if (state === 'true' || state === 'pending') {
        continue;
      }
      element.setAttribute('data-bm-rendered', 'pending');

      // Capture the diagram text once, before anything replaces the element's content.
      // Everything after this reads the stored source, never the element's current HTML.
      if (!element.hasAttribute('data-mermaid-source')) {
        element.setAttribute('data-mermaid-source', element.textContent || '');
      }
      const code = element.getAttribute('data-mermaid-source') || '';

      // Take legacy elements out of reach of any page-wide mermaid.run() sweep.
      element.classList.remove('mermaid');
      element.classList.add('bm-mermaid');
      element.removeAttribute('data-processed');

      const id = element.id || `bm-mermaid-${i}`;
      // Unique per attempt: a repeated id lets one render's cleanup (below, or Mermaid's own
      // removeExistingElements) delete another render's temporary "d<id>" node mid-render.
      const svgId = `${id}-svg-${++renderSequence}`;

      try {
        const result = await mermaidInstance.render(svgId, code);
        element.innerHTML = result.svg;
        if (result.bindFunctions) {
          result.bindFunctions(element);
        }
        element.setAttribute('data-bm-rendered', 'true');
      } catch (e) {
        const errorMsg = (e as Error).message || 'Unknown error';
        console.error(`❌ Error rendering diagram ${i + 1}:`, e);
        element.setAttribute('data-bm-rendered', 'error');
        const errorDiv = document.createElement('div');
        errorDiv.className = errorStyleClass;
        // textContent, not innerHTML: the error message can echo diagram source.
        errorDiv.textContent = `Error rendering diagram: ${errorMsg}`;
        element.innerHTML = '';
        element.appendChild(errorDiv);
      } finally {
        // Mermaid leaves a temporary "d<id>" node in <body> when a render throws.
        const leftover = document.getElementById('d' + svgId);
        if (leftover && leftover.parentNode) {
          leftover.parentNode.removeChild(leftover);
        }
      }
    }
  }

  public updateTheme(newTheme: string): void {
    if (this.theme === newTheme) {
      return;
    }
    this.theme = newTheme;
    if (this.isInitialized && this.mermaidInstance) {
      try {
        this.mermaidInstance.initialize(buildMermaidConfig(newTheme));
      } catch (e) {
        console.error('❌ MermaidRenderer: error updating theme:', e);
      }
    }
  }
}
