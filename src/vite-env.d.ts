/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
declare module '*.css';

/** The commit this build was made from (scripts/appVersion.ts). */
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** The error tracker project's DSN. Without it the build has no error reporting at all. */
  readonly VITE_SENTRY_DSN?: string;
  /** Names the build in a report (for example the commit). Optional. */
  readonly VITE_RELEASE?: string;
}

/** What truth finding wants a reviewer to look at, per guide (scripts/truthPlugin.ts). */
declare module 'virtual:guide-checks' {
  export const guideChecks: Record<string, import('./guides/truth/review').GuideReview>;
}

/** The built-in Plant Guides, checked and bundled by scripts/plantGuidesPlugin.ts. */
declare module 'virtual:plant-guides' {
  export const plantGuides: import('./guides/schema').BuiltInGuide[];
  export const retiredGuides: import('./guides/schema').RetiredGuide[];
  export const issues: Record<string, import('./guides/schema').Issue>;
}
