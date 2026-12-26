// Static files and the app's pages (issue #188). The platform answers any path that is not a file with the app
// (`not_found_handling: single-page-application`), so a deep link such as /garden works. That also answers
// /robots.txt, /assets/nope.js and /.env with the app and a 200. This puts the 404 back for those: a path
// that looks like a file (it has an extension, or a part that starts with a dot) and got the app instead.
import type { Env } from './envelope';

export const looksLikeFile = (pathname: string) => {
  const parts = pathname.split('/').filter(Boolean);
  return parts.some(part => part.startsWith('.')) || (parts.at(-1) ?? '').includes('.');
};

const notFound = (method: string) =>
  new Response(method === 'HEAD' ? null : 'Not found\n', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });

export async function serveAsset(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  // Nothing else lives under /telemetry: only the envelope route is the Worker's.
  if (pathname.startsWith('/telemetry/')) return notFound(request.method);
  const response = await env.ASSETS.fetch(request);
  const gotTheApp = response.status === 200 && (response.headers.get('Content-Type') ?? '').startsWith('text/html');
  return gotTheApp && looksLikeFile(pathname) ? notFound(request.method) : response;
}
