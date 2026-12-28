// Shared Real Headless Chromium CDP Helper for Visual Inspection & Real Canvas Tests.
// Zero external dependencies (uses Node.js built-in http, fs, child_process, WebSocket).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

export function findChromiumBinary() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [];

  // Prefer installed Playwright Chromium builds
  const pwDir = path.join(localAppData, 'ms-playwright');
  if (fs.existsSync(pwDir)) {
    for (const entry of fs.readdirSync(pwDir)) {
      if (entry.startsWith('chromium-')) {
        const exe = path.join(pwDir, entry, 'chrome-win64', 'chrome.exe');
        if (fs.existsSync(exe)) candidates.push(exe);
      }
    }
  }

  candidates.push(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  );

  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  throw new Error('No Chromium/Chrome/Edge binary found for real browser rendering.');
}

function startStaticServer(rootDir, overrides) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      if(overrides?.has(rel)){
        res.writeHead(200,{'Content-Type':MIME[path.extname(rel)] || 'application/octet-stream'});
        res.end(overrides.get(rel));return;
      }
      const fullPath = path.resolve(rootDir, rel);
      if (!fullPath.startsWith(path.resolve(rootDir))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      fs.readFile(fullPath, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end('Not found: ' + rel);
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

class SimpleCDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        const list = this.listeners.get(msg.method) || [];
        for (const fn of list) fn(msg.params);
      }
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
  send(method, params = {}, sessionId = undefined) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve, reject });
      const payload = { id, method, params };
      if (sessionId) payload.sessionId = sessionId;
      this.ws.send(JSON.stringify(payload));
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

export async function withComparatorPage(fn, opts = {}) {
  const rootDir = opts.rootDir || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const chromePath = findChromiumBinary();
  const { server, port } = await startStaticServer(rootDir,opts.overrides);

  let proc = null;
  let cdp = null;
  const pageErrors = [];

  try {
    const wsUrl = await new Promise((resolve, reject) => {
      proc = spawn(
        chromePath,
        [
          '--headless=new',
          '--no-sandbox',
          ...(opts.webgl ? ['--enable-unsafe-swiftshader','--disable-accelerated-2d-canvas'] : ['--disable-gpu']),
          '--disable-dev-shm-usage',
          '--remote-debugging-port=0',
          '--window-size=1500,820',
          'about:blank'
        ],
        { stdio: ['ignore', 'pipe', 'pipe'] }
      );
      let stderr = '';
      const timer = setTimeout(() => reject(new Error('Chromium CDP timeout: ' + stderr.slice(0, 300))), 12000);
      proc.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
        const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) {
          clearTimeout(timer);
          resolve(m[1]);
        }
      });
      proc.on('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`Chromium exited early (${code}): ${stderr.slice(0, 300)}`));
      });
    });

    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });
    cdp = new SimpleCDP(ws);

    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });

    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);

    cdp.on('Runtime.exceptionThrown', (params) => {
      pageErrors.push(params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'Runtime exception');
    });

    const url = `http://127.0.0.1:${port}/${opts.page || (opts.lab ? 'animation-lab' : 'performance-comparator')}.html`;
    await cdp.send('Page.navigate', { url }, sessionId);

    const evalJS = async (expression) => {
      const res = await cdp.send(
        'Runtime.evaluate',
        { expression, awaitPromise: true, returnByValue: true },
        sessionId
      );
      if (res.exceptionDetails) {
        throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
      }
      return res.result?.value;
    };

    // Wait for comparator page to finish loading fonts & first render
    const probe = opts.probe || (opts.lab ? 'Boolean(window.lab)' : 'Boolean(window.M2_PERF_COMPARATOR?.ready)');
    const deadline = Date.now() + (opts.timeout || 15000);
    while (Date.now() < deadline) {
      const ready = await evalJS(probe);
      if (ready) break;
      await new Promise((r) => setTimeout(r, 80));
    }
    const ready = await evalJS(probe);
    if (!ready) throw new Error('Comparator page did not become ready. Errors: ' + pageErrors.join('; '));

    return await fn({ evalJS, pageErrors });
  } finally {
    if (cdp) cdp.close();
    if (proc) {
      try { proc.kill(); } catch {}
    }
    server.close();
  }
}
