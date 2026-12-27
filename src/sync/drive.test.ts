import { beforeEach, describe, expect, it } from 'vitest';
import { DriveAuthError, DriveError, DriveUnavailable, FILE_NAME, driveClient } from './drive';

// A stand-in for the part of the Google Drive v3 API that the app uses: files in the app-data folder.
interface Stored {
  id: string;
  name: string;
  text: string;
  version: number;
  createdTime: string;
  parents: string[];
}
let files: Stored[];
let log: { method: string; url: string; auth: string | null; body?: string }[];
let next: 'ok' | '401-once' | '403-rate' | '500' | '404-read';
let tokensAsked: boolean[];
let counter: number;

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function fakeDrive(url: string, init: RequestInit = {}): Promise<Response> {
  const method = init.method ?? 'GET';
  const parsed = new URL(url);
  log.push({ method, url, auth: new Headers(init.headers).get('Authorization'), body: typeof init.body === 'string' ? init.body : undefined });
  if (next === '401-once') {
    next = 'ok';
    return json(401, { error: { code: 401 } });
  }
  if (next === '403-rate') return json(403, { error: { errors: [{ reason: 'userRateLimitExceeded' }] } });
  if (next === '500') return json(503, {});
  const fileId = parsed.pathname.match(/\/files\/([^/]+)$/)?.[1];
  if (method === 'GET' && parsed.pathname === '/drive/v3/files') {
    expect(parsed.searchParams.get('spaces')).toBe('appDataFolder');
    return json(200, { files: files.filter(f => parsed.searchParams.get('q')!.includes(`name = '${f.name}'`)).map(({ id, version, createdTime }) => ({ id, version: String(version), createdTime })) });
  }
  if (method === 'GET' && fileId) {
    const file = files.find(f => f.id === fileId);
    if (!file || next === '404-read') return json(404, {});
    return parsed.searchParams.get('alt') === 'media' ? new Response(file.text) : json(200, { id: file.id, version: String(file.version) });
  }
  if (method === 'POST' && parsed.pathname === '/upload/drive/v3/files') {
    const text = String(init.body);
    const [, metadata, media] = text.split(/--boundary\S*/).map(part => part.split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, ''));
    const meta = JSON.parse(metadata);
    const file: Stored = { id: `file-${++counter}`, name: meta.name, text: media, version: 1, createdTime: `2026-12-27T10:00:0${counter}Z`, parents: meta.parents };
    files.push(file);
    return json(200, { id: file.id, version: String(file.version) });
  }
  if (method === 'PATCH' && fileId) {
    const file = files.find(f => f.id === fileId);
    if (!file) return json(404, {});
    file.text = String(init.body);
    file.version += 1;
    return json(200, { id: file.id, version: String(file.version) });
  }
  if (method === 'DELETE' && fileId) {
    files = files.filter(f => f.id !== fileId);
    return new Response(null, { status: 204 });
  }
  return json(400, {});
}

const drive = () =>
  driveClient(async ({ fresh }) => {
    tokensAsked.push(fresh);
    return fresh ? 'token-fresh' : 'token-1';
  }, fakeDrive);

beforeEach(() => {
  files = [];
  log = [];
  next = 'ok';
  tokensAsked = [];
  counter = 0;
});

describe('finding the file', () => {
  it('looks in the app-data folder only, by name, and is told nothing when there is none', async () => {
    expect(await drive().find()).toBeNull();
    const request = new URL(log[0].url);
    expect(request.searchParams.get('spaces')).toBe('appDataFolder');
    expect(request.searchParams.get('q')).toBe(`name = '${FILE_NAME}' and trashed = false`);
    expect(log[0].auth).toBe('Bearer token-1');
  });

  it('gives the file\'s id and version', async () => {
    files.push({ id: 'f1', name: FILE_NAME, text: '{}', version: 7, createdTime: '2026-12-01T00:00:00Z', parents: ['appDataFolder'] });
    expect(await drive().find()).toEqual({ id: 'f1', version: '7' });
  });

  it('takes the oldest when two phones each made one at the same time, so all end up in the same file', async () => {
    files.push({ id: 'late', name: FILE_NAME, text: '', version: 1, createdTime: '2026-12-05T00:00:00Z', parents: [] }, { id: 'early', name: FILE_NAME, text: '', version: 1, createdTime: '2026-12-01T00:00:00Z', parents: [] });
    expect((await drive().find())?.id).toBe('early');
  });
});

describe('reading and writing', () => {
  it('creates the file in the app-data folder, and reads back what it wrote', async () => {
    const created = await drive().create('{"hello":"world"}');
    expect(files[0]).toMatchObject({ name: FILE_NAME, parents: ['appDataFolder'], text: '{"hello":"world"}' });
    expect(created).toEqual({ id: 'file-1', version: '1' });
    expect(await drive().read(created.id)).toBe('{"hello":"world"}');
  });

  it('updates in place, and the version moves on', async () => {
    const { id } = await drive().create('one');
    expect(await drive().update(id, 'two')).toEqual({ id, version: '2' });
    expect(await drive().read(id)).toBe('two');
    expect(await drive().version(id)).toBe('2');
  });

  it('sends the text as JSON, not as a form or a download', async () => {
    const { id } = await drive().create('x');
    await drive().update(id, 'y');
    const patch = log.find(call => call.method === 'PATCH')!;
    expect(new URL(patch.url).searchParams.get('uploadType')).toBe('media');
    expect(new URL(patch.url).origin).toBe('https://www.googleapis.com');
  });

  it('can delete the file', async () => {
    const { id } = await drive().create('x');
    await drive().remove(id);
    expect(files).toHaveLength(0);
  });

  it('says the file is gone when the Drive says 404', async () => {
    const { id } = await drive().create('x');
    next = '404-read';
    await expect(drive().read(id)).rejects.toMatchObject({ kind: 'missing' });
  });
});

describe('when the Drive says no', () => {
  it('asks for a fresh token and tries once more on a 401', async () => {
    files.push({ id: 'f1', name: FILE_NAME, text: 'x', version: 1, createdTime: '2026-12-01T00:00:00Z', parents: [] });
    next = '401-once';
    expect(await drive().find()).toEqual({ id: 'f1', version: '1' });
    expect(tokensAsked).toEqual([false, true]);
    expect(log.map(call => call.auth)).toEqual(['Bearer token-1', 'Bearer token-fresh']);
  });

  it('gives up with an auth error if a fresh token is turned down too', async () => {
    const stubborn = driveClient(async () => 't', async () => json(401, {}));
    await expect(stubborn.find()).rejects.toBeInstanceOf(DriveAuthError);
  });

  it('says unavailable for rate limits, outages and a lost connection, so nothing is changed and it is tried again later', async () => {
    next = '403-rate';
    await expect(drive().find()).rejects.toBeInstanceOf(DriveUnavailable);
    next = '500';
    await expect(drive().find()).rejects.toBeInstanceOf(DriveUnavailable);
    const offline = driveClient(async () => 't', async () => Promise.reject(new TypeError('offline')));
    await expect(offline.find()).rejects.toBeInstanceOf(DriveUnavailable);
  });

  it('lets a refused token request pass through as it is: "sign in again" is not "try later"', async () => {
    class SignInAgain extends Error {}
    const client = driveClient(async () => Promise.reject(new SignInAgain()), fakeDrive);
    await expect(client.find()).rejects.toBeInstanceOf(SignInAgain);
  });

  it('says error for anything else', async () => {
    const odd = driveClient(async () => 't', async () => json(400, {}));
    await expect(odd.find()).rejects.toBeInstanceOf(DriveError);
  });
});
