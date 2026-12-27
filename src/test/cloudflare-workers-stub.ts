// Stands in for the `cloudflare:workers` module that only exists inside Cloudflare's runtime, so the OAuth library
// can be loaded and run under Node in tests. The Worker's own entry points are not used there.
export class WorkerEntrypoint {
  constructor(
    readonly ctx: unknown,
    readonly env: unknown,
  ) {}
}
