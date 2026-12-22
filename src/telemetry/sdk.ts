// The five things of the Sentry browser SDK this app uses, and nothing else. The SDK is imported
// through here, on demand, so the bundler can drop the rest (replay, feedback, tracing). The app
// precaches every chunk, so what ships here is what every device downloads.
export { captureException, close, dedupeIntegration, globalHandlersIntegration, init } from '@sentry/browser';
