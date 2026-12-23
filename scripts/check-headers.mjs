// Fails the build if a security header or CSP rule from issue #98 goes missing.
import { readFileSync } from 'node:fs';

const headers = readFileSync('dist/_headers', 'utf8');
const html = readFileSync('dist/index.html', 'utf8');

const required = [
  /^\s+Content-Security-Policy: .*default-src 'none'/m,
  /^\s+Content-Security-Policy: .*script-src 'self';/m,
  /^\s+Content-Security-Policy: .*frame-ancestors 'none'/m,
  /^\s+Content-Security-Policy: .*object-src 'none'/m,
  /^\s+Content-Security-Policy: .*base-uri 'none'/m,
  /^\s+X-Frame-Options: DENY$/m,
  /^\s+X-Content-Type-Options: nosniff$/m,
  /^\s+Referrer-Policy: no-referrer$/m,
  /^\s+Permissions-Policy: .*camera=\(\)/m,
  /^\s+Strict-Transport-Security: max-age=\d+/m,
  /^\s+Cross-Origin-Opener-Policy: /m,
  /^\s+Cache-Control: public,.*no-transform/m,
  // Scripts and styles must stay compressed.
  /^\/assets\/\*\n\s+! Cache-Control\n\s+Cache-Control: public, max-age=0, must-revalidate$/m,
];
const missing = required.filter(rule => !rule.test(headers)).map(String);
if (!/require-trusted-types-for 'script'; trusted-types default/.test(html))
  missing.push('Trusted Types meta tag in index.html');
if (/unsafe-inline|unsafe-eval/.test(headers)) missing.push('no unsafe-inline or unsafe-eval');

if (missing.length) {
  console.error(`Security headers missing (issue #98):\n  ${missing.join('\n  ')}`);
  process.exit(1);
}
