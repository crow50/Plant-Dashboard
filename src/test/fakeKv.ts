// A Map-backed stand-in for a Workers KV namespace: what the OAuth library calls, and no more.
interface Entry {
  value: string;
  expiresAt?: number;
  metadata?: unknown;
}

export class FakeKv {
  readonly entries = new Map<string, Entry>();
  constructor(private now: () => number = Date.now) {}

  private live(key: string) {
    const entry = this.entries.get(key);
    if (entry?.expiresAt !== undefined && entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  async get(key: string, options?: string | { type?: string }) {
    const entry = this.live(key);
    if (!entry) return null;
    const type = typeof options === 'string' ? options : options?.type;
    return type === 'json' ? JSON.parse(entry.value) : entry.value;
  }

  async getWithMetadata(key: string, options?: string | { type?: string }) {
    const entry = this.live(key);
    if (!entry) return { value: null, metadata: null };
    return { value: await this.get(key, options), metadata: entry.metadata ?? null };
  }

  async put(key: string, value: string, options: { expiration?: number; expirationTtl?: number; metadata?: unknown } = {}) {
    const expiresAt = options.expiration !== undefined ? options.expiration * 1000 : options.expirationTtl !== undefined ? this.now() + options.expirationTtl * 1000 : undefined;
    this.entries.set(key, { value: String(value), expiresAt, metadata: options.metadata });
  }

  async delete(key: string) {
    this.entries.delete(key);
  }

  async list({ prefix = '', limit = 1000, cursor }: { prefix?: string; limit?: number; cursor?: string } = {}) {
    const names = [...this.entries.keys()].filter(name => name.startsWith(prefix) && this.live(name)).sort();
    const start = cursor ? Number(cursor) : 0;
    const page = names.slice(start, start + limit);
    const done = start + limit >= names.length;
    return {
      keys: page.map(name => ({ name, metadata: this.entries.get(name)?.metadata })),
      list_complete: done,
      cursor: done ? undefined : String(start + limit),
    };
  }

  /** Everything stored, as one string: for checking that a secret is nowhere in it. */
  dump() {
    return [...this.entries].map(([key, entry]) => `${key}=${entry.value}`).join('\n');
  }
}
