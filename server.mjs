import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore, TODAY, dayLabel } from './lib/store.mjs';
import { createAssistant } from './lib/assistant.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT) > 0 ? Number(process.env.PORT) : 4321;
const HOST = '127.0.0.1';

let store = createStore();
let assistant = createAssistant(store);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function send(res, code, payload, headers = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function state(dateISO) {
  const date = store.days.includes(dateISO) ? dateISO : TODAY;
  return {
    operator: store.operator,
    today: store.today,
    date,
    days: store.days,
    saturday: store.saturday,
    activities: store.activities.map((a) => ({
      id: a.id,
      name: a.name,
      short: a.short,
      price: a.price,
      weekendSurcharge: a.weekendSurcharge,
      minAge: a.minAge,
      maxAge: a.maxAge,
      maxWeight: a.maxWeight,
      rules: a.rules,
      capacity: a.capacity,
      duration: a.duration,
      slots: store.slotsFor(a.id, date).map((s) => ({
        id: s.id,
        time: s.time,
        capacity: s.capacity,
        taken: s.taken,
        left: store.seatsLeft(s),
        status: s.status,
      })),
    })),
    stats: store.stats(TODAY),
    enquiries: [...store.enquiries]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 14)
      .map((e) => ({ ...e, activityName: e.activityId ? store.activity(e.activityId)?.short : null })),
    unanswered: [...store.unanswered].reverse(),
    faqs: store.faqs.map((f) => ({ id: f.id, q: f.q, a: f.a, approvedBy: f.approvedBy })),
    customers: store.customers.map((c) => ({
      ...c,
      memoryLabel: c.memory?.activityId ? store.activity(c.memory.activityId)?.short : null,
      memoryDay: c.memory?.date ? dayLabel(c.memory.date) : null,
    })),
    followUps: store.followUps
      .filter((f) => !f.done)
      .map((f) => ({
        ...f,
        fromTime: store.slot(f.fromSlotId)?.time || '',
        toTime: store.slot(f.toSlotId)?.time || '',
        toDate: store.slot(f.toSlotId)?.date || '',
      })),
    outbox: store.outbox.slice(-6).reverse(),
  };
}

async function serveStatic(res, urlPath) {
  const rel = urlPath === '/' ? '/index.html' : urlPath;
  const safe = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
  const file = path.join(PUBLIC, safe);
  if (!file.startsWith(PUBLIC)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const data = await fs.readFile(file);
    res.writeHead(200, {
      'content-type': MIME[path.extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store',
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname === '/api/state' && req.method === 'GET') {
      return send(res, 200, state(url.searchParams.get('date')));
    }

    if (url.pathname === '/api/chat' && req.method === 'POST') {
      const body = await readBody(req);
      let session = body.sessionId ? assistant.get(body.sessionId) : null;
      if (!session) session = assistant.newSession();
      const result = assistant.respond(session, body.message);
      return send(res, 200, result);
    }

    if (url.pathname === '/api/slot/cancel' && req.method === 'POST') {
      const body = await readBody(req);
      const result = store.cancelSlot(body.slotId);
      return send(res, 200, { ok: result.ok, state: state(body.date) });
    }

    if (url.pathname === '/api/slot/restore' && req.method === 'POST') {
      const body = await readBody(req);
      store.restoreSlot(body.slotId);
      return send(res, 200, { ok: true, state: state(body.date) });
    }

    if (url.pathname === '/api/slot/move' && req.method === 'POST') {
      const body = await readBody(req);
      const result = store.moveAfterCancellation(body.fromSlotId);
      return send(res, 200, { ok: result.ok, moved: result.moved?.length || 0, state: state(body.date) });
    }

    if (url.pathname === '/api/questions/answer' && req.method === 'POST') {
      const body = await readBody(req);
      if (!body.answer || !body.answer.trim()) return send(res, 400, { error: 'Answer required' });
      const result = store.answerQuestion(body.id, body.answer.trim());
      return send(res, 200, { ok: result.ok, state: state(body.date) });
    }

    if (url.pathname === '/api/enquiry/followup' && req.method === 'POST') {
      const body = await readBody(req);
      store.markFollowedUp(body.id);
      return send(res, 200, { ok: true, state: state(body.date) });
    }

    if (url.pathname === '/api/enquiry/takeover' && req.method === 'POST') {
      const body = await readBody(req);
      store.takeOver(body.id);
      return send(res, 200, { ok: true, state: state(body.date) });
    }

    if (url.pathname === '/api/reset' && req.method === 'POST') {
      store = createStore();
      assistant = createAssistant(store);
      return send(res, 200, { ok: true, state: state(TODAY) });
    }

    if (url.pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found' });
    return serveStatic(res, url.pathname);
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: 'Server error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Ganga Rush AI front desk → http://${HOST}:${PORT}`);
});
