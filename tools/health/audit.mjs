// Site health: open each page in headless Chrome and record what's wrong with it.
// Used by tools/health/run.mjs; needs Node 22+ (built-in WebSocket) and Chrome.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function findChrome() {
  const tries = [process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  const found = tries.find((p) => p && fs.existsSync(p));
  if (!found) throw new Error('Chrome not found. Set CHROME_PATH.');
  return found;
}

/** Audit `pages` (paths under `base`) at one screen width. Returns one result per page. */
export async function auditPages({ base, pages, width, log = () => {} }) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), `health-${width}-`));
  // port 0: Chrome picks a free port and writes it to DevToolsActivePort, so a
  // Chrome still closing from an earlier run can never answer for this one
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--hide-scrollbars', '--no-first-run', '--no-default-browser-check'];
  if (process.platform === 'linux') args.push('--no-sandbox', '--disable-dev-shm-usage');
  const chrome = spawn(findChrome(), [...args, 'about:blank'], { stdio: 'ignore' });
  try {
    let tabs;
    for (let i = 0; i < 80; i++) {
      try {
        const port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim();
        tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
        if (tabs.find((t) => t.type === 'page')) break;
      } catch {}
      await sleep(250);
    }
    const page = tabs?.find((t) => t.type === 'page');
    if (!page) throw new Error('Chrome did not start');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });

    let id = 0, cur = null;
    const pending = new Map();
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) { pending.get(d.id)?.(d.result ?? d); pending.delete(d.id); return; }
      if (!cur) return;
      const P = d.params;
      if (d.method === 'Runtime.exceptionThrown') cur.errors.push('JS: ' + (P.exceptionDetails.exception?.description || P.exceptionDetails.text).split('\n')[0].slice(0, 160));
      if (d.method === 'Runtime.consoleAPICalled' && P.type === 'error') cur.errors.push('console.error: ' + P.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 160));
      if (d.method === 'Log.entryAdded' && P.entry.level === 'error' && !/status of 4\d\d|status of 5\d\d/.test(P.entry.text)) cur.errors.push('log: ' + P.entry.text.slice(0, 160));
      if (d.method === 'Network.responseReceived') cur.res[P.requestId] = { url: P.response.url, status: P.response.status };
      if (d.method === 'Network.loadingFailed' && !P.canceled && P.errorText !== 'net::ERR_ABORTED') cur.errors.push('failed: ' + P.errorText + ' ' + (cur.res[P.requestId]?.url || ''));
    };
    const send = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const evaluate = async (expression) => (await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression })).result?.value;

    for (const m of ['Page.enable', 'Runtime.enable', 'Network.enable', 'Log.enable']) await send(m);
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    const mobile = width < 600;
    await send('Emulation.setDeviceMetricsOverride', { width, height: mobile ? 844 : 900, deviceScaleFactor: mobile ? 3 : 1, mobile });
    await send('Page.addScriptToEvaluateOnNewDocument', { source:
      "new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});" +
      "window.__cls=0;window.__shifts=[];new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput){window.__cls+=e.value;" +
      "window.__shifts.push(e.value.toFixed(3)+' at '+Math.round(e.startTime)+'ms: '+e.sources.map(x=>{const n=x.node&&(x.node.nodeType===1?x.node:x.node.parentElement);" +
      "return n?n.tagName.toLowerCase()+(n.id?'#'+n.id:'')+(typeof n.className==='string'&&n.className.trim()?'.'+n.className.trim().split(/\\s+/)[0]:''):'?'}).join(', '))}})" +
      ".observe({type:'layout-shift',buffered:true});" });
    const probe = fs.readFileSync(path.join(HERE, 'probe.js'), 'utf8');

    const results = [];
    for (const pg of pages) {
      cur = { page: pg, width, errors: [], res: {} };
      await send('Page.navigate', { url: base + pg });
      await sleep(3500);
      // scroll through to trigger lazy content and reveal animations, then back to the top
      await evaluate('(async()=>{for(let y=0;y<document.body.scrollHeight;y+=400){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}scrollTo(0,0)})()');
      await sleep(1200);
      const nav = await evaluate("(()=>({lcp:Math.round(window.__lcp||0),cls:+(window.__cls||0).toFixed(3),shifts:(window.__shifts||[]).slice(0,5)}))()");
      const dom = (await evaluate(probe)) || {};
      const responses = Object.values(cur.res);
      cur.bad = responses.filter((r) => r.status >= 400).map((r) => `${r.status} ${r.url.replace(base, '/')}`);
      delete cur.res;
      Object.assign(cur, nav, { dom });
      results.push(cur);
      log(`${pg} at ${width}px`);
    }
    ws.close();
    return results;
  } finally {
    chrome.kill();
    await sleep(300);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}

/** Check every same-site link the pages point to; adds `brokenLinks` to the page that has them. */
export async function checkLinks(results, base) {
  const status = new Map();
  for (const r of results) {
    r.brokenLinks = [];
    for (const href of r.dom?.links || []) {
      const url = href.split('#')[0];
      if (!url.startsWith(base)) continue;
      if (!status.has(url)) {
        try { status.set(url, (await fetch(url, { redirect: 'follow' })).status); } catch { status.set(url, 0); }
      }
      const s = status.get(url);
      if ((s === 0 || s >= 400) && !r.brokenLinks.includes(url.replace(base, '/'))) r.brokenLinks.push(url.replace(base, '/'));
    }
    if (r.dom) delete r.dom.links; // too long to keep in the weekly record
  }
  return results;
}
