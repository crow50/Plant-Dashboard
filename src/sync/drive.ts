// The Google Drive part of sync (issue #84): one file, `plant-dashboard.json`, in the app's own app-data folder, which no
// other app and no other part of the person's Drive can see. The app talks to the Drive directly, with a Google access
// token the Worker hands out; the Worker never sees the file.

export const FILE_NAME = 'plant-dashboard.json';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

/** The token was turned down, even a fresh one: signing in again is the way on. */
export class DriveAuthError extends Error {}
/** A rate limit, an outage or no connection: nothing was changed, and a later try may work. */
export class DriveUnavailable extends Error {}
/** The Drive refused for another reason; `kind` is `missing` for a 404. */
export class DriveError extends Error {
  constructor(
    message: string,
    readonly kind: 'missing' | 'other' = 'other',
  ) {
    super(message);
  }
}

export interface DriveFile {
  id: string;
  /** Moves on with every change to the file: how a write made since a read is noticed. */
  version: string;
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
type GetToken = (options: { fresh: boolean }) => Promise<string>;

export function driveClient(getToken: GetToken, fetcher: Fetcher = (url, init) => fetch(url, init)) {
  async function request(url: string, init: RequestInit = {}): Promise<Response> {
    let fresh = false;
    for (;;) {
      // Outside the try: a token that needs a new sign-in, or a Worker that cannot be reached, says so itself.
      const token = await getToken({ fresh });
      let response: Response;
      try {
        response = await fetcher(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
      } catch {
        throw new DriveUnavailable();
      }
      if (response.status === 401) {
        // The access token may simply have ended early. A fresh one is asked for once.
        if (fresh) throw new DriveAuthError();
        fresh = true;
        continue;
      }
      if (response.status === 429 || response.status >= 500) throw new DriveUnavailable();
      if (response.status === 403) {
        const reason = JSON.stringify(await response.json().catch(() => ({})));
        if (/rateLimitExceeded|userRateLimitExceeded|quotaExceeded|backendError/i.test(reason)) throw new DriveUnavailable();
        throw new DriveError('The Drive refused the request');
      }
      if (response.status === 404) throw new DriveError('Not found in the Drive', 'missing');
      if (!response.ok && response.status !== 204) throw new DriveError(`The Drive answered ${response.status}`);
      return response;
    }
  }

  return {
    /** The file, or null when there is none yet. If two phones made one at the same moment, the oldest is the one. */
    async find(): Promise<DriveFile | null> {
      const query = new URLSearchParams({
        spaces: 'appDataFolder',
        q: `name = '${FILE_NAME}' and trashed = false`,
        fields: 'files(id,version,createdTime)',
        pageSize: '10',
      });
      const { files } = (await (await request(`${API}/files?${query}`)).json()) as { files: { id: string; version: string; createdTime: string }[] };
      const [oldest] = [...files].sort((a, b) => a.createdTime.localeCompare(b.createdTime));
      return oldest ? { id: oldest.id, version: oldest.version } : null;
    },

    async read(id: string): Promise<string> {
      return (await request(`${API}/files/${encodeURIComponent(id)}?alt=media`)).text();
    },

    /** The file's version now: compared with the one at the last read, to see whether another phone wrote in between. */
    async version(id: string): Promise<string> {
      const { version } = (await (await request(`${API}/files/${encodeURIComponent(id)}?fields=version`)).json()) as { version: string };
      return version;
    },

    async create(text: string): Promise<DriveFile> {
      const boundary = `boundary${Math.random().toString(36).slice(2)}`;
      const body = [
        `--${boundary}`,
        'Content-Type: application/json; charset=UTF-8',
        '',
        JSON.stringify({ name: FILE_NAME, parents: ['appDataFolder'] }),
        `--${boundary}`,
        'Content-Type: application/json',
        '',
        text,
        `--${boundary}--`,
        '',
      ].join('\r\n');
      const response = await request(`${UPLOAD}/files?uploadType=multipart&fields=id,version`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body,
      });
      return (await response.json()) as DriveFile;
    },

    async update(id: string, text: string): Promise<DriveFile> {
      const response = await request(`${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=media&fields=id,version`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: text,
      });
      return (await response.json()) as DriveFile;
    },

    async remove(id: string): Promise<void> {
      await request(`${API}/files/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  };
}

export type DriveClient = ReturnType<typeof driveClient>;
