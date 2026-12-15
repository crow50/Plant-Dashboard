/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
declare module '*.css';

/** The built-in Plant Guides, checked and bundled by scripts/plantGuidesPlugin.ts. */
declare module 'virtual:plant-guides' {
  export const plantGuides: import('./guides/schema').BuiltInGuide[];
  export const retiredGuides: import('./guides/schema').RetiredGuide[];
  export const issues: Record<string, import('./guides/schema').Issue>;
}
