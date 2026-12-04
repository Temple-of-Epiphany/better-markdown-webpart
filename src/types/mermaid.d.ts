/**
 * mermaid.d.ts
 *
 * Author: Colin Bitterfield
 * Email: colin.bitterfield@templeofepiphany.com
 * Date Created: 2026-12-03
 * Date Updated: 2026-12-03
 * Version: 1.0.5
 *
 * Changelog:
 * 1.0.5 (2026-12-03): Type stub for 'mermaid', mapped in tsconfig.json "paths". Mermaid's own
 *   declarations pull in @types/d3-*, which use syntax newer than this project's TypeScript 4.7
 *   compiler (rush-stack-compiler-4.7). Only the compiler reads this stub; webpack still bundles
 *   the real npm package. MermaidRenderer treats the module as 'any'.
 */
declare const mermaid: any;
export default mermaid;
