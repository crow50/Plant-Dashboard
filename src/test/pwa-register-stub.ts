// Stands in for the virtual module vite-plugin-pwa makes at build time, so the update code can be tested.
export const registerSW = () => () => Promise.resolve();
