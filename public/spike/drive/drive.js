// Temporary test page for issue #83: can a browser-only app use the Drive app-data folder, and how does the
// token behave? It writes a log of what happened, with times, to paste on the ticket. No token is ever
// printed, stored on disk or sent anywhere but Google. Delete this folder after the test.
(function () {
  'use strict';
  var SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  var FILE = 'plant-dashboard-spike.json';
  var $ = function (id) { return document.getElementById(id); };
  var logEl = $('log');
  var token = null;      // { value, expiresAt, issuedAt }
  var fileId = null;
  var client = null;
  var asked = null;      // what the last request was, for the log

  function now() { return new Date().toISOString().slice(11, 19); }
  function log(line) { logEl.textContent += now() + '  ' + line + '\n'; }
  function status() {
    var s = $('status');
    if (!token) { s.textContent = 'Not signed in.'; return; }
    var left = Math.round((token.expiresAt - Date.now()) / 1000);
    s.textContent = left > 0 ? 'Signed in. The token has ' + Math.floor(left / 60) + ' min ' + (left % 60) + ' s left.' : 'The token ran out ' + Math.abs(Math.round(left / 60)) + ' min ago.';
  }
  setInterval(status, 5000);

  $('client-id').value = localStorage.getItem('spike:clientId') || '';
  $('client-id').addEventListener('change', function () { localStorage.setItem('spike:clientId', $('client-id').value.trim()); client = null; });

  log('Page opened. Standalone window: ' + (matchMedia('(display-mode: standalone)').matches ? 'yes (installed app)' : 'no (browser tab)') + '. Online: ' + navigator.onLine + '.');
  document.addEventListener('visibilitychange', function () { log('The page is now ' + document.visibilityState + '.'); });
  window.addEventListener('online', function () { log('Back online.'); });
  window.addEventListener('offline', function () { log('Offline.'); });

  function loadGis() {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.onload = resolve;
      s.onerror = function () { reject(new Error('could not load Google sign-in')); };
      document.head.appendChild(s);
    });
  }

  function tokenClient() {
    var id = $('client-id').value.trim();
    if (!id) throw new Error('Paste the OAuth client ID first');
    localStorage.setItem('spike:clientId', id);
    if (client) return client;
    client = window.google.accounts.oauth2.initTokenClient({
      client_id: id,
      scope: SCOPE,
      callback: function (response) {
        if (response.error) { log('Sign-in answered with an error: ' + response.error + (response.error_description ? ' (' + response.error_description + ')' : '')); return; }
        var issued = Date.now();
        token = { value: response.access_token, issuedAt: issued, expiresAt: issued + Number(response.expires_in) * 1000 };
        log('Got a token (' + asked + '). Expires in ' + response.expires_in + ' s. Scope granted: ' + response.scope + '.');
        status();
      },
      error_callback: function (error) { log('The sign-in window did not finish (' + asked + '): ' + error.type + (error.message ? ' - ' + error.message : '')); },
    });
    return client;
  }

  function request(label, options) {
    asked = label;
    var started = Date.now();
    log('Asking: ' + label + '.');
    loadGis().then(function () { tokenClient().requestAccessToken(options); }).catch(function (e) { log('Failed: ' + e.message); });
    return started;
  }

  $('sign-in').addEventListener('click', function () { request('sign in with consent', { prompt: 'consent' }); });
  // An empty prompt means "only ask if you must": the question is whether a renewal ever happens with no screen.
  $('renew-quiet').addEventListener('click', function () { request('renew with no prompt', { prompt: '' }); });
  $('renew-hint').addEventListener('click', function () { request('renew with prompt "none"', { prompt: 'none' }); });

  function drive(path, init, label) {
    if (!token) { log(label + ': sign in first.'); return Promise.resolve(null); }
    init = init || {};
    init.headers = Object.assign({ Authorization: 'Bearer ' + token.value }, init.headers || {});
    return fetch(path, init).then(function (r) {
      return r.text().then(function (text) {
        log(label + ': HTTP ' + r.status + (r.ok ? '' : ' ' + text.slice(0, 200)));
        return r.ok ? { text: text, json: (function () { try { return JSON.parse(text); } catch (e) { return null; } })() } : null;
      });
    }).catch(function (e) { log(label + ': ' + e.message); return null; });
  }

  function multipart(metadata, body) {
    var boundary = 'spike' + Math.random().toString(36).slice(2);
    return {
      headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
      body: '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(metadata) + '\r\n--' + boundary + '\r\nContent-Type: application/json\r\n\r\n' + body + '\r\n--' + boundary + '--',
    };
  }

  function findFile() {
    return drive('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,name,modifiedTime,size)&q=' + encodeURIComponent("name='" + FILE + "'"), null, 'Look for the file').then(function (r) {
      var f = r && r.json && r.json.files && r.json.files[0];
      fileId = f ? f.id : null;
      return f || null;
    });
  }

  $('create').addEventListener('click', function () {
    var m = multipart({ name: FILE, parents: ['appDataFolder'] }, JSON.stringify({ spike: true, savedAt: new Date().toISOString(), n: 1 }));
    drive('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime', { method: 'POST', headers: m.headers, body: m.body }, 'Create').then(function (r) {
      if (r && r.json) { fileId = r.json.id; log('Created ' + r.json.name + '.'); }
    });
  });
  $('list').addEventListener('click', function () {
    drive('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,name,modifiedTime,size)', null, 'List app-data').then(function (r) {
      if (r && r.json) { log('Files in the app-data folder: ' + JSON.stringify(r.json.files)); if (r.json.files[0]) fileId = r.json.files[0].id; }
    });
  });
  $('read').addEventListener('click', function () {
    (fileId ? Promise.resolve({ id: fileId }) : findFile()).then(function (f) {
      if (!f) { log('Read: no file. Create one first.'); return; }
      drive('https://www.googleapis.com/drive/v3/files/' + f.id + '?alt=media', null, 'Read').then(function (r) { if (r) log('Contents: ' + r.text); });
    });
  });
  $('update').addEventListener('click', function () {
    (fileId ? Promise.resolve({ id: fileId }) : findFile()).then(function (f) {
      if (!f) { log('Update: no file. Create one first.'); return; }
      drive('https://www.googleapis.com/upload/drive/v3/files/' + f.id + '?uploadType=media&fields=id,modifiedTime', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spike: true, savedAt: new Date().toISOString(), n: 2 }) }, 'Update').then(function (r) { if (r && r.json) log('Updated at ' + r.json.modifiedTime + '.'); });
    });
  });
  $('remove').addEventListener('click', function () {
    (fileId ? Promise.resolve({ id: fileId }) : findFile()).then(function (f) {
      if (!f) { log('Delete: no file.'); return; }
      drive('https://www.googleapis.com/drive/v3/files/' + f.id, { method: 'DELETE' }, 'Delete').then(function (r) { if (r !== null) { fileId = null; log('Deleted.'); } });
    });
  });

  // The test of "foreground only": does the token still work after the page was closed, hidden or left for an hour?
  $('check').addEventListener('click', function () {
    if (!token) { log('Try it now: no token in this page (a fresh open loses it).'); return; }
    var age = Math.round((Date.now() - token.issuedAt) / 60000);
    log('Trying the token, ' + age + ' min after it was issued (it said ' + Math.round((token.expiresAt - token.issuedAt) / 1000) + ' s).');
    drive('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)&', null, 'Token check');
    drive('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&pageSize=1&fields=files(id)', null, 'Token check on app-data');
  });

  $('copy').addEventListener('click', function () {
    var text = 'Drive spike log (' + navigator.userAgent + ')\n\n' + logEl.textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error('no clipboard'))).then(function () { log('Log copied.'); }, function () { log('Could not copy: select the log text and copy it.'); });
  });
  $('clear').addEventListener('click', function () { logEl.textContent = ''; });
})();
