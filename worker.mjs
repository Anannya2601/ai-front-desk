// Workers entrypoint for the hosted demo. Mirrors server.mjs, but takes a
// Request and returns a Response so the same prototype runs on Freebuff Sites.
// State is in memory per isolate: this is a demo, not a production desk.
import { createStore, TODAY, dayLabel } from './lib/store.mjs';
import { createAssistant } from './lib/assistant.mjs';

let store = createStore();
let assistant = createAssistant(store);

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

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

async function readBody(request) {
  const text = await request.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    try {
      if (path === '/api/state' && method === 'GET') {
        return json(state(url.searchParams.get('date')));
      }

      if (path === '/api/chat' && method === 'POST') {
        const body = await readBody(request);
        let session = body.sessionId ? assistant.get(body.sessionId) : null;
        if (!session) session = assistant.newSession();
        return json(assistant.respond(session, body.message));
      }

      if (path === '/api/slot/cancel' && method === 'POST') {
        const body = await readBody(request);
        const result = store.cancelSlot(body.slotId);
        return json({ ok: result.ok, state: state(body.date) });
      }

      if (path === '/api/slot/restore' && method === 'POST') {
        const body = await readBody(request);
        store.restoreSlot(body.slotId);
        return json({ ok: true, state: state(body.date) });
      }

      if (path === '/api/slot/move' && method === 'POST') {
        const body = await readBody(request);
        const result = store.moveAfterCancellation(body.fromSlotId);
        return json({ ok: result.ok, moved: result.moved?.length || 0, state: state(body.date) });
      }

      if (path === '/api/questions/answer' && method === 'POST') {
        const body = await readBody(request);
        if (!body.answer || !body.answer.trim()) return json({ error: 'Answer required' }, 400);
        const result = store.answerQuestion(body.id, body.answer.trim());
        return json({ ok: result.ok, state: state(body.date) });
      }

      if (path === '/api/enquiry/followup' && method === 'POST') {
        const body = await readBody(request);
        store.markFollowedUp(body.id);
        return json({ ok: true, state: state(body.date) });
      }

      if (path === '/api/enquiry/takeover' && method === 'POST') {
        const body = await readBody(request);
        store.takeOver(body.id);
        return json({ ok: true, state: state(body.date) });
      }

      if (path === '/api/reset' && method === 'POST') {
        store = createStore();
        assistant = createAssistant(store);
        return json({ ok: true, state: state(TODAY) });
      }

      if (path.startsWith('/api/')) return json({ error: 'Not found' }, 404);

      return env.ASSETS.fetch(request);
    } catch (err) {
      console.error(err);
      return json({ error: 'Server error' }, 500);
    }
  },
};
