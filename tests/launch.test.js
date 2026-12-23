const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const server = 'https://r4.smarthealthit.org';
const browser = 'https://patient-browser.smarthealthit.org';
const samples = [
  ['htt-specialty-ra-patient', 'specialty-ra.json', 'Rheumatoid arthritis, medication changes', 'Maya Reyes'],
  ['htt-onc-crc-patient', 'oncology-crc.json', 'Colon cancer, chemo dose changes', 'Victor Salinas'],
  ['eds-complex-care-patient', 'eleanor.json', 'Many conditions, complex care', 'Eleanor Smith']
];
const settle = () => new Promise(resolve => setImmediate(resolve));

function launch(t, respond) {
  const { window } = new JSDOM(read('launch.html'), {
    url: 'https://example.org/Health_Through_Time/launch.html', runScripts: 'outside-only'
  });
  t.after(() => window.close());
  const document = window.document;
  const requests = [], authorizations = [];
  window.fetch = async (url, options = {}) => {
    requests.push({ url, ...options });
    return respond(url, options);
  };
  window.FHIR = { oauth2: { authorize: async settings => { authorizations.push(settings); } } };
  window.eval(read('assets/remember-answers.js'));
  window.eval(read('assets/authorize.js'));
  window.eval(document.querySelector('script:not([src])').textContent);
  const buttons = [...document.querySelectorAll('button')];
  return {
    window, buttons, requests, authorizations,
    status: document.getElementById('status'),
    error: document.getElementById('error'),
    checkDisabled(disabled) {
      for (const button of buttons) assert.equal(button.disabled, disabled);
    },
    checkLaunch(id) {
      assert.equal(authorizations.length, 1);
      const settings = authorizations[0];
      assert.equal(settings.clientId, 'my_web_app');
      assert.equal(settings.redirectUri, 'index.html');
      assert.match(settings.scope, /^launch\/patient openid fhirUser patient\/Patient.read /);
      const match = settings.iss.match(/^https:\/\/launch\.smarthealthit\.org\/v\/r4\/sim\/([^/]+)\/fhir$/);
      const options = JSON.parse(Buffer.from(match[1], 'base64url').toString());
      assert.equal(options[0], 3);
      assert.equal(options[1], id);
      assert.equal(options[4], 1);
    }
  };
}

test('story buttons are ordered and an existing patient goes straight to SMART without a name lookup', async t => {
  const page = launch(t, () => ({ ok: true, status: 200 }));
  assert.equal(page.buttons.length, 5);
  assert.equal(page.buttons[4].textContent,'Reset demo');
  assert.equal(page.status.getAttribute('aria-live'), 'polite');
  samples.forEach(([, , story, name], i) => {
    assert.equal(page.buttons[i].querySelector('span').textContent, story);
    assert.equal(page.buttons[i].querySelector('small').textContent, name);
  });
  assert.equal(page.buttons[3].textContent, 'Choose a different sandbox patient');
  page.buttons[0].click();
  page.checkDisabled(true);
  page.buttons[1].click();
  await settle();
  assert.deepEqual(page.requests, [{ url: server + '/Patient/' + samples[0][0], cache: 'no-store' }]);
  page.checkLaunch(samples[0][0]);
  assert.equal(page.status.textContent, 'Signing in as ' + samples[0][2] + '…');
});

for (const [index, [id, file, story]] of samples.entries()) {
  test('restore only the chosen transaction before authorizing ' + file, async t => {
    let finishUpload;
    const page = launch(t, url => {
      if (url === server + '/Patient/' + id) return { ok: false, status: index === 1 ? 410 : 404 };
      if (url === './assets/cases/' + file) return { ok: true, text: async () => read(url) };
      if (url === server) return new Promise(resolve => { finishUpload = resolve; });
      throw Error('Unexpected request');
    });
    page.buttons[index].click();
    await settle();
    page.checkDisabled(true);
    assert.equal(page.status.textContent, 'Getting this sample patient ready. After the sandbox resets each night, this can take about a minute.');
    assert.equal(page.authorizations.length, 0);
    assert.equal(page.requests.length, 3);
    const [check, local, upload] = page.requests;
    assert.equal(check.url, server + '/Patient/' + id);
    assert.deepEqual(local, { url: './assets/cases/' + file, cache: 'no-store' });
    assert.equal(upload.url, server);
    assert.equal(upload.method, 'POST');
    assert.equal(upload.headers['Content-Type'], 'application/fhir+json');
    assert.equal(upload.body, read('assets/cases/' + file));
    finishUpload({ ok: true, status: 200 });
    await settle();
    page.checkLaunch(id);
    assert.equal(page.status.textContent, 'Signing in as ' + story + '…');
    assert.equal(page.requests.length, 3);
  });
}

test('a failed upload restores all choices and points to the backup without signing in', async t => {
  const page = launch(t, url => {
    if (url === server) return { ok: false, status: 500 };
    if (url.startsWith('./')) return { ok: true, text: async () => read(url) };
    return { ok: false, status: 404 };
  });
  page.buttons[2].click();
  await settle();
  assert.equal(page.requests.length, 3);
  assert.equal(page.authorizations.length, 0);
  page.checkDisabled(false);
  assert.equal(page.status.textContent, '');
  assert.match(page.error.textContent, /Choose a different sandbox patient/);
});

test('a failed patient check never triggers a restore or sign-in', async t => {
  const page = launch(t, () => ({ ok: false, status: 503 }));
  page.buttons[0].click();
  await settle();
  assert.equal(page.requests.length, 1);
  page.checkDisabled(false);
  assert.match(page.error.textContent, /Choose a different sandbox patient/);
  assert.equal(page.authorizations.length, 0);
});

test('the backup popup uses the submitted ID without any open-server requests', t => {
  const page = launch(t);
  const popup = { close() {}, postMessage(config, origin) {
    assert.equal(origin, browser);
    assert.equal(config.data.outputMode, 'id-list');
  }};
  page.window.open = url => {
    assert.equal(url, browser + '/index.html?config=r4');
    return popup;
  };
  page.buttons[3].click();
  page.checkDisabled(true);
  for (const data of [{ type: 'ready' }, { type: 'result', data: 'other-patient' }]) {
    page.window.dispatchEvent(new page.window.MessageEvent('message', { origin: browser, source: popup, data }));
  }
  page.checkLaunch('other-patient');
  assert.equal(page.status.textContent, 'Signing in…');
  assert.equal(page.requests.length, 0);
});

test('Reset demo requires confirmation and keeps unrelated browser data', t=>{
  const {window:w,status,requests}=launch(t);
  const reset=w.document.getElementById('reset-demo');
  const key='htt-remember:'+'a'.repeat(64),other='htt-remember:'+'b'.repeat(64);
  const saved={remember:true,visited:Date.now(),meds:[],added:[],allergies:[]};
  w.localStorage.setItem(key,JSON.stringify({...saved,demo:true}));
  w.localStorage.setItem(other,JSON.stringify({...saved,demo:false}));
  w.localStorage.setItem('unrelated','keep');
  w.sessionStorage.setItem('htt-views:'+encodeURIComponent(server+'|sample')+':visit:dol','draft');
  w.confirm=()=>false;
  reset.click();
  assert(w.localStorage.getItem(key));
  assert.equal(w.sessionStorage.length,1);
  w.confirm=()=>true;
  reset.click();
  assert.equal(w.localStorage.getItem(key),null);
  assert(w.localStorage.getItem(other));
  assert.equal(w.localStorage.getItem('unrelated'),'keep');
  assert.equal(w.sessionStorage.length,0);
  assert.match(status.textContent,/Demo reset/);
  assert.equal(requests.length,0);
});
