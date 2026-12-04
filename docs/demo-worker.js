// lib/store.mjs
var pad = (n) => String(n).padStart(2, "0");
var isoLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
var addDaysISO = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return isoLocal(d);
};
var isWeekend = (iso) => [0, 6].includes(new Date(`${iso}T12:00:00`).getDay());
var TODAY = isoLocal(new Date);
var money = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
var dayLabel = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
var t12 = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  const ap = h >= 12 ? "pm" : "am";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}${m ? ":" + pad(m) : ""}${ap}`;
};
var ACTIVITIES = [
  {
    id: "rafting-16",
    name: "White Water Rafting · 16 km",
    short: "Rafting 16 km",
    price: 1499,
    weekendSurcharge: 150,
    minAge: 12,
    maxAge: null,
    minWeight: null,
    maxWeight: 120,
    capacity: 24,
    times: ["07:00", "10:00", "13:00", "16:00"],
    duration: "3.5 hrs",
    grade: "Grade III",
    includes: ["Certified guide + safety kayak", "Helmet, life jacket, paddle", "Changing room and hot chai"],
    rules: "Ages 12+. Max weight 120 kg. Not for pregnant guests or anyone with a heart condition."
  },
  {
    id: "rafting-family",
    name: "Family Float · 9 km",
    short: "Family Float 9 km",
    price: 999,
    weekendSurcharge: 0,
    minAge: 6,
    maxAge: 65,
    minWeight: null,
    maxWeight: 110,
    capacity: 20,
    times: ["09:30", "12:30"],
    duration: "2 hrs",
    grade: "Grade I–II",
    includes: ["Guide + safety kayak", "Kids life jackets", "Flat water, no big rapids"],
    rules: "Ages 6 to 65. Max weight 110 kg. Children under 12 must sit with an adult."
  },
  {
    id: "bungee",
    name: "Bungee Jump · 83 m",
    short: "Bungee 83 m",
    price: 3500,
    weekendSurcharge: 250,
    minAge: 12,
    maxAge: null,
    minWeight: 40,
    maxWeight: 110,
    capacity: 12,
    times: ["09:00", "11:00", "14:00"],
    duration: "45 min",
    grade: "India’s highest fixed-platform jump",
    includes: ["Harness + double safety check", "Jump certificate", "Locker for phone and wallet"],
    rules: "Ages 12+. Weight 40–110 kg. Under 18 needs a guardian present to sign the waiver."
  },
  {
    id: "paragliding",
    name: "Paragliding · 20 min flight",
    short: "Paragliding",
    price: 2800,
    weekendSurcharge: 200,
    minAge: 10,
    maxAge: 70,
    minWeight: null,
    maxWeight: 100,
    capacity: 10,
    times: ["08:00", "12:00", "15:30"],
    duration: "1.5 hrs incl. briefing",
    grade: "Tandem, 20 minute flight",
    includes: ["Tandem pilot", "Harness + helmet", "GoPro footage optional"],
    rules: "Ages 10 to 70. Max weight 100 kg. Under 18 needs a guardian present."
  }
];
function quoteFor(activity, seats, date) {
  const weekend = isWeekend(date);
  const base = activity.price * seats;
  const surcharge = weekend ? activity.weekendSurcharge * seats : 0;
  const pct = seats >= 10 ? 0.15 : seats >= 6 ? 0.1 : 0;
  const discount = Math.round((base + surcharge) * pct);
  const total = base + surcharge - discount;
  return {
    seats,
    base,
    surcharge,
    weekend,
    discountPct: pct,
    discount,
    total,
    perSeat: Math.round(total / seats)
  };
}
function rnd(seed) {
  let h = 2166136261;
  for (let i = 0;i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1e4 / 1e4;
}
function createStore() {
  const days = Array.from({ length: 10 }, (_, i) => addDaysISO(TODAY, i));
  const saturday = days.find((d) => new Date(`${d}T12:00:00`).getDay() === 6) || days[1];
  const operator = {
    id: "ganga-rush",
    name: "Ganga Rush Adventures",
    city: "Rishikesh",
    concept: true,
    tagline: "Rafting, bungee and paragliding · Brahmapuri, Rishikesh",
    deskHours: "7:00 am – 7:00 pm",
    whatsapp: "+91 96500 00000 (demo number)",
    staffOnDesk: 2
  };
  const slots = [];
  for (const date of days) {
    for (const a of ACTIVITIES) {
      for (const time of a.times) {
        const weekend = isWeekend(date);
        const load = weekend ? 0.28 + rnd(`${a.id}${date}${time}`) * 0.55 : 0.03 + rnd(`${a.id}${date}${time}`) * 0.3;
        slots.push({
          id: `${a.id}|${date}|${time}`,
          activityId: a.id,
          date,
          time,
          capacity: a.capacity,
          taken: Math.min(a.capacity, Math.floor(a.capacity * load)),
          status: "open"
        });
      }
    }
  }
  const customers = [];
  const bookings = [];
  const enquiries = [];
  const unanswered = [];
  const followUps = [];
  const outbox = [];
  let enquirySeq = 0;
  let questionSeq = 0;
  let followUpSeq = 0;
  const faqs = [
    {
      id: "f1",
      q: "Do you provide life jackets and helmets?",
      tags: ["life", "jacket", "jackets", "helmet", "helmets", "equipment", "gear", "safety"],
      a: "Yes. Life jacket, helmet and paddle are included in every rafting seat, and the size is checked at the briefing. Bungee and paragliding harnesses are checked twice before every jump.",
      approvedBy: "Desk"
    },
    {
      id: "f2",
      q: "Is parking available?",
      tags: ["parking", "park", "car", "cars", "bike", "scooter", "scooters"],
      a: "Free parking for cars and bikes at the Brahmapuri office. On Saturdays it fills by 9:30 am, so come 20 minutes before your slot.",
      approvedBy: "Desk"
    },
    {
      id: "f3",
      q: "What happens if it rains?",
      tags: ["rain", "rains", "weather", "monsoon", "storm", "cloud"],
      a: "Light rain does not stop rafting. If the river level is unsafe we cancel the slot, and you get a free move to the next slot or a full refund — your choice, no deduction.",
      approvedBy: "Desk"
    },
    {
      id: "f4",
      q: "Can we pay at the counter?",
      tags: ["pay", "payment", "cash", "upi", "counter", "online", "advance"],
      a: "Cash or UPI at the counter, no card surcharge. I hold your seats for 30 minutes without payment; after that they go back to the shelf.",
      approvedBy: "Desk"
    }
  ];
  const activity = (id) => ACTIVITIES.find((a) => a.id === id);
  const slot = (id) => slots.find((s) => s.id === id);
  const seatsLeft = (s) => Math.max(0, s.capacity - s.taken);
  const slotsFor = (activityId, date) => slots.filter((s) => s.activityId === activityId && s.date === date).sort((a, b) => a.time.localeCompare(b.time));
  const availableSeats = (activityId, date) => slotsFor(activityId, date).filter((s) => s.status === "open").reduce((n, s) => n + seatsLeft(s), 0);
  const quote = (activityId, seats, date) => quoteFor(activity(activityId), seats, date);
  function createEnquiry(data) {
    const e = {
      id: `e${++enquirySeq}`,
      createdAt: Date.now(),
      createdOn: data.createdOn || TODAY,
      customerId: null,
      name: "Guest",
      phone: "",
      channel: "WhatsApp",
      activityId: null,
      slotId: null,
      date: null,
      time: null,
      seats: 0,
      amount: 0,
      status: "open",
      owner: "ai",
      promised: "",
      open: "",
      transcript: [],
      ...data
    };
    enquiries.push(e);
    return e;
  }
  function ensureCustomer(name, phone) {
    const clean = String(phone || "").replace(/\D/g, "").slice(-10);
    let c = customers.find((x) => x.phone === clean);
    if (!c) {
      c = {
        id: `c${customers.length + 1}`,
        name: name || "Guest",
        phone: clean,
        firstSeen: TODAY,
        lastSeen: TODAY,
        memory: null,
        prefs: [],
        open: [],
        channel: "WhatsApp"
      };
      customers.push(c);
    } else if (name && c.name === "Guest") {
      c.name = name;
    }
    return c;
  }
  function seedCustomer({ name, phone, memory, prefs = [], open = [] }) {
    const c = {
      id: `c${customers.length + 1}`,
      name,
      phone,
      firstSeen: addDaysISO(TODAY, -6),
      lastSeen: TODAY,
      memory,
      prefs,
      open,
      channel: "WhatsApp"
    };
    customers.push(c);
    return c;
  }
  function seedBooking(customer, activityId, date, time, seats, status = "confirmed") {
    const s = slots.find((x) => x.activityId === activityId && x.date === date && x.time === time);
    if (!s)
      return null;
    s.taken = Math.min(s.capacity, s.taken + seats);
    const q = quoteFor(activity(activityId), seats, date);
    const b = {
      id: `b${bookings.length + 1}`,
      ref: `GR-${1041 + bookings.length}`,
      customerId: customer.id,
      name: customer.name,
      phone: customer.phone,
      activityId,
      slotId: s.id,
      date,
      time,
      seats,
      amount: q.total,
      status,
      channel: "WhatsApp",
      createdAt: Date.now() - 3 * 3600 * 1000
    };
    bookings.push(b);
    return b;
  }
  const rhea = seedCustomer({
    name: "Rhea Kapoor",
    phone: "9811022114",
    memory: { activityId: "rafting-16", date: saturday, seats: 6, note: "Group of 6 friends from Delhi" },
    prefs: ["Prefers morning slots", "Asked about GoPro rental"],
    open: ["Is the GoPro camera rental included in the rafting price?"]
  });
  const rheaBooking = seedBooking(rhea, "rafting-16", saturday, "13:00", 6);
  createEnquiry({
    customerId: rhea.id,
    name: rhea.name,
    phone: rhea.phone,
    activityId: "rafting-16",
    slotId: rheaBooking?.slotId || null,
    date: saturday,
    time: "13:00",
    seats: 6,
    amount: rheaBooking?.amount || 0,
    status: "booked",
    promised: `6 seats · ${dayLabel(saturday)} ${t12("13:00")} · ${money(rheaBooking?.amount || 0)}`,
    open: "GoPro rental question — desk to confirm",
    transcript: [
      { role: "customer", text: "6 of us for rafting this Saturday, 1 pm" },
      {
        role: "assistant",
        text: "Booked — 6 seats at 1 pm. Total ₹8,905 with the 10% group discount. Pay at the counter."
      }
    ]
  });
  const vikram = seedCustomer({
    name: "Vikram Nair",
    phone: "9873044112",
    memory: { activityId: "bungee", date: saturday, seats: 2, note: "Booked 2 jumps, coming from Haridwar" },
    prefs: ["Wants the jump video"]
  });
  const vikramBooking = seedBooking(vikram, "bungee", saturday, "11:00", 2);
  createEnquiry({
    customerId: vikram.id,
    name: vikram.name,
    phone: vikram.phone,
    activityId: "bungee",
    slotId: vikramBooking?.slotId || null,
    date: saturday,
    time: "11:00",
    seats: 2,
    amount: vikramBooking?.amount || 0,
    status: "booked",
    promised: `2 seats · ${dayLabel(saturday)} ${t12("11:00")} · ${money(vikramBooking?.amount || 0)}`,
    open: "",
    transcript: [
      { role: "customer", text: "bungee for 2 on saturday, 11 am" },
      { role: "assistant", text: "Booked — 2 bungee seats at 11:00. Carry a photo ID." }
    ]
  });
  const kunal = seedCustomer({
    name: "Kunal Shah",
    phone: "9920117845",
    memory: { activityId: "paragliding", date: saturday, seats: 3, note: "Asked about pickup from Tapovan" },
    prefs: ["Wants pickup from Tapovan"]
  });
  const kunalBooking = seedBooking(kunal, "paragliding", saturday, "08:00", 3);
  createEnquiry({
    customerId: kunal.id,
    name: kunal.name,
    phone: kunal.phone,
    activityId: "paragliding",
    slotId: kunalBooking?.slotId || null,
    date: saturday,
    time: "08:00",
    seats: 3,
    amount: kunalBooking?.amount || 0,
    status: "booked",
    promised: `3 seats · ${dayLabel(saturday)} ${t12("08:00")} · ${money(kunalBooking?.amount || 0)}`,
    open: "Wants pickup from Tapovan — desk to confirm ₹300 cab",
    transcript: [{ role: "customer", text: "paragliding for 3, saturday morning" }]
  });
  const aditya = seedCustomer({
    name: "Aditya Rao",
    phone: "9765540091",
    memory: { activityId: "rafting-16", date: TODAY, seats: 4, note: "Group of 4, one guest over the weight limit" },
    prefs: [],
    open: ["Wants to know if the 130 kg guest can raft"]
  });
  createEnquiry({
    customerId: aditya.id,
    name: aditya.name,
    phone: aditya.phone,
    activityId: "rafting-16",
    date: TODAY,
    time: "13:00",
    seats: 4,
    amount: 0,
    status: "open",
    promised: "",
    open: "One guest ~130 kg — over the 120 kg limit. Offered Family Float, awaiting reply.",
    transcript: [
      { role: "customer", text: "we are 4, rafting today 1 pm. one of us is 130 kg" },
      {
        role: "assistant",
        text: "I can’t confirm 130 kg on the 16 km raft — the limit is 120 kg. The Family Float has a 110 kg limit too, so the desk lead needs to look at options. Flagged for a callback."
      }
    ]
  });
  const nehaQ = {
    id: `q${++questionSeq}`,
    question: "Can a 5-year-old come along on the raft while the rest of us paddle?",
    customerId: "c5",
    name: "Neha Bhatt",
    phone: "9810778866",
    context: "Family Float · 9 km",
    askedAt: Date.now() - 40 * 60 * 1000,
    answered: false,
    answer: ""
  };
  unanswered.push(nehaQ);
  const neha = seedCustomer({
    name: "Neha Bhatt",
    phone: "9810778866",
    memory: { activityId: "rafting-family", date: saturday, seats: 4, note: "Family with a 5-year-old" },
    prefs: [],
    open: [nehaQ.question]
  });
  nehaQ.customerId = neha.id;
  createEnquiry({
    customerId: neha.id,
    name: neha.name,
    phone: neha.phone,
    activityId: "rafting-family",
    date: saturday,
    time: "09:30",
    seats: 4,
    amount: 0,
    status: "needs_answer",
    promised: "",
    open: "Asked whether a 5-year-old can ride along — waiting on desk policy.",
    transcript: [
      { role: "customer", text: "can a 5 year old come along on the raft while we paddle?" },
      {
        role: "assistant",
        text: "I don’t want to guess on a child’s safety. I’ve put this in front of the desk — they’ll confirm within the hour."
      }
    ]
  });
  const fatima = seedCustomer({
    name: "Fatima Sheikh",
    phone: "9898001234",
    memory: { activityId: "rafting-16", date: saturday, seats: 14, note: "Corporate offsite, needs GST invoice" },
    prefs: ["Needs GST invoice", "Prefers 12:30 slot"]
  });
  createEnquiry({
    customerId: fatima.id,
    name: fatima.name,
    phone: fatima.phone,
    activityId: "rafting-16",
    date: saturday,
    time: "12:30",
    seats: 14,
    amount: 0,
    status: "escalated",
    owner: "human",
    promised: "",
    open: "Corporate group of 14 — wants 12:30 slot, GST invoice and one consolidated bill.",
    transcript: [
      { role: "customer", text: "14 of us from office, need GST invoice and a 12:30 slot" },
      {
        role: "assistant",
        text: "Group bookings of 10+ and GST invoices go to our group desk. I’ve flagged it — someone will call you within the hour."
      }
    ]
  });
  const fullRafting = slots.find((s) => s.activityId === "rafting-16" && s.date === saturday && s.time === "10:00");
  if (fullRafting)
    fullRafting.taken = fullRafting.capacity;
  const fullBungee = slots.find((s) => s.activityId === "bungee" && s.date === saturday && s.time === "11:00");
  if (fullBungee)
    fullBungee.taken = fullBungee.capacity;
  const tuning = { "07:00": 16, "13:00": 12, "16:00": 21 };
  for (const [time, taken] of Object.entries(tuning)) {
    const s = slots.find((x) => x.activityId === "rafting-16" && x.date === saturday && x.time === time);
    if (s)
      s.taken = Math.min(s.capacity, taken);
  }
  function remember(customerId, patch = {}) {
    const c = customers.find((x) => x.id === customerId);
    if (!c)
      return null;
    c.lastSeen = TODAY;
    if (patch.memory)
      c.memory = { ...c.memory || {}, ...patch.memory };
    for (const p of patch.prefs || [])
      if (!c.prefs.includes(p))
        c.prefs.push(p);
    for (const p of patch.open || [])
      if (!c.open.includes(p))
        c.open.push(p);
    if (patch.closeOpen)
      c.open = c.open.filter((q) => q !== patch.closeOpen);
    return c;
  }
  function findByPhone(phone) {
    const clean = String(phone || "").replace(/\D/g, "").slice(-10);
    return customers.find((c) => c.phone === clean) || null;
  }
  function findByName(name) {
    const n = String(name || "").trim().toLowerCase();
    if (n.length < 3)
      return null;
    return customers.find((c) => c.name.toLowerCase() === n) || null;
  }
  const customer = (id) => customers.find((c) => c.id === id) || null;
  const booking = (id) => bookings.find((b) => b.id === id) || null;
  function book({ customerId, name, phone, activityId, slotId, seats, transcript = [], safety = {}, channel = "WhatsApp" }) {
    const a = activity(activityId);
    const s = slot(slotId);
    if (!a || !s || s.status !== "open")
      return { ok: false, reason: "slot" };
    if (seatsLeft(s) < seats)
      return { ok: false, reason: "capacity", left: seatsLeft(s) };
    s.taken += seats;
    const q = quoteFor(a, seats, s.date);
    const c = customerId ? customer(customerId) : ensureCustomer(name, phone);
    const b = {
      id: `b${bookings.length + 1}`,
      ref: `GR-${1041 + bookings.length}`,
      customerId: c.id,
      name: c.name,
      phone: c.phone,
      activityId,
      slotId,
      date: s.date,
      time: s.time,
      seats,
      amount: q.total,
      status: "confirmed",
      channel,
      createdAt: Date.now(),
      safety
    };
    bookings.push(b);
    remember(c.id, { memory: { activityId, date: s.date, seats } });
    const enquiry = createEnquiry({
      customerId: c.id,
      name: c.name,
      phone: c.phone,
      activityId,
      slotId,
      date: s.date,
      time: s.time,
      seats,
      amount: q.total,
      status: "booked",
      owner: "ai",
      promised: `${seats} seats · ${dayLabel(s.date)} ${s.time} · ${money(q.total)}`,
      open: "",
      transcript: transcript.filter((m) => m.role && m.text).map((m) => ({ role: m.role, text: m.text }))
    });
    return { ok: true, booking: b, enquiry, quote: q, customer: c };
  }
  function adjustBooking(id, seats) {
    const b = booking(id);
    if (!b)
      return { ok: false, reason: "missing" };
    const s = slot(b.slotId);
    const spare = seatsLeft(s) + b.seats;
    if (seats > spare)
      return { ok: false, reason: "capacity", spare };
    s.taken = s.capacity - (spare - seats);
    b.seats = seats;
    const q = quoteFor(activity(b.activityId), seats, b.date);
    b.amount = q.total;
    remember(b.customerId, { memory: { seats } });
    const enq = enquiries.find((e) => e.slotId === b.slotId && e.customerId === b.customerId && e.status === "booked");
    if (enq) {
      enq.seats = seats;
      enq.amount = q.total;
      enq.promised = `${seats} seats · ${dayLabel(b.date)} ${b.time} · ${money(q.total)}`;
    }
    return { ok: true, booking: b, quote: q };
  }
  function escalate({ customerId, name, phone, activityId, date, seats, summary, reason }) {
    const c = customerId ? customer(customerId) : phone ? ensureCustomer(name, phone) : null;
    const existing = enquiries.find((e) => e.status === "escalated" && c && e.customerId === c.id && !e.followUpDone);
    if (existing) {
      existing.open = summary;
      return existing;
    }
    return createEnquiry({
      customerId: c?.id || null,
      name: c?.name || name || "Guest",
      phone: c?.phone || phone || "",
      activityId: activityId || null,
      date: date || null,
      seats: seats || 0,
      status: "escalated",
      owner: "human",
      open: summary,
      reason: reason || ""
    });
  }
  function addUnanswered({ question, customerId, name, phone, context }) {
    const existing = unanswered.find((q) => !q.answered && q.question.toLowerCase() === String(question).toLowerCase());
    if (existing)
      return existing;
    const q = {
      id: `q${++questionSeq}`,
      question,
      customerId: customerId || null,
      name: name || "Guest",
      phone: phone || "",
      context: context || "General",
      askedAt: Date.now(),
      answered: false,
      answer: ""
    };
    unanswered.push(q);
    const c = customerId ? customer(customerId) : null;
    if (c)
      remember(c.id, { open: [question] });
    const enq = createEnquiry({
      customerId: customerId || null,
      name: q.name,
      phone: q.phone,
      status: "needs_answer",
      open: question,
      activityId: null,
      transcript: [{ role: "customer", text: question }]
    });
    q.enquiryId = enq.id;
    return q;
  }
  function answerQuestion(id, answer, by = "Desk") {
    const q = unanswered.find((x) => x.id === id);
    if (!q)
      return { ok: false };
    q.answered = true;
    q.answer = answer;
    q.answeredBy = by;
    q.answeredAt = Date.now();
    const faq = { id: `f${faqs.length + 1}`, q: q.question, tags: tokens(q.question), a: answer, approvedBy: by };
    faqs.push(faq);
    const enq = enquiries.find((e) => e.id === q.enquiryId);
    if (enq) {
      enq.status = "open";
      enq.open = "";
      enq.promised = `Answered from desk: ${answer}`;
    }
    if (q.customerId) {
      remember(q.customerId, { closeOpen: q.question, prefs: [`Asked: ${q.question}`] });
      outbox.push({
        id: `o${outbox.length + 1}`,
        to: q.phone,
        name: q.name,
        kind: "answer",
        message: `Hi ${q.name.split(" ")[0]}, about your question — "${q.question}" — ${answer}`,
        at: Date.now()
      });
    }
    return { ok: true, faq };
  }
  const STOP = new Set("do does is are was we the a an have has can i my for to of and it what if there any at on in with your our me us will be how much you this that".split(" "));
  function tokens(text) {
    return [...new Set(String(text).toLowerCase().match(/[a-z]{3,}/g) || [])].filter((w) => !STOP.has(w));
  }
  function matchFaq(text) {
    const words = tokens(text);
    if (!words.length)
      return null;
    let best = null;
    let bestScore = 0;
    for (const f of faqs) {
      const score = words.filter((w) => f.tags.includes(w)).length;
      if (score > bestScore) {
        best = f;
        bestScore = score;
      }
    }
    return bestScore >= 1 && best ? best : null;
  }
  function cancelSlot(slotId) {
    const s = slot(slotId);
    if (!s)
      return { ok: false };
    s.status = "cancelled";
    const affected = bookings.filter((b) => b.slotId === slotId && b.status === "confirmed");
    const totalSeats = affected.reduce((n, b) => n + b.seats, 0);
    const candidates = slotsFor(s.activityId, s.date).filter((x) => x.id !== s.id && x.status === "open" && seatsLeft(x) >= Math.max(1, totalSeats));
    let target = candidates[0] || null;
    if (!target) {
      const nextDay = days[days.indexOf(s.date) + 1];
      target = slotsFor(s.activityId, nextDay).find((x) => x.status === "open" && seatsLeft(x) >= Math.max(1, totalSeats)) || null;
    }
    for (const b of affected) {
      b.status = "needs_reschedule";
      followUps.push({
        id: `fu${++followUpSeq}`,
        kind: "slot_cancel",
        bookingId: b.id,
        name: b.name,
        phone: b.phone,
        seats: b.seats,
        fromSlotId: s.id,
        toSlotId: target?.id || null,
        done: false,
        at: Date.now(),
        message: target ? `Hi ${b.name.split(" ")[0]}, the river rose and we have to cancel the ${t12(s.time)} ${activity(s.activityId).short}. I can move your ${b.seats} seats to ${t12(target.time)} on ${dayLabel(target.date)} at no extra cost — reply YES and I'll confirm. — Ganga Rush` : `Hi ${b.name.split(" ")[0]}, the river rose and we have to cancel the ${t12(s.time)} slot. We are finding you another time — the desk will call you shortly. — Ganga Rush`
      });
    }
    return { ok: true, slot: s, affected, target };
  }
  function restoreSlot(slotId) {
    const s = slot(slotId);
    if (!s)
      return { ok: false };
    s.status = "open";
    return { ok: true, slot: s };
  }
  function moveAfterCancellation(fromSlotId) {
    const tasks = followUps.filter((f) => f.fromSlotId === fromSlotId && !f.done);
    if (!tasks.length)
      return { ok: false, reason: "no tasks" };
    const target = slot(tasks[0].toSlotId);
    if (!target)
      return { ok: false, reason: "no target" };
    const moved = [];
    for (const t of tasks) {
      if (seatsLeft(target) < t.seats)
        continue;
      const b = booking(t.bookingId);
      if (!b)
        continue;
      target.taken += t.seats;
      b.slotId = target.id;
      b.time = target.time;
      b.date = target.date;
      b.status = "confirmed";
      t.done = true;
      moved.push(t);
      outbox.push({
        id: `o${outbox.length + 1}`,
        to: t.phone,
        name: t.name,
        kind: "reschedule",
        message: `Confirmed — you are moved to ${t12(target.time)} on ${dayLabel(target.date)}. Same raft, same price. — Ganga Rush`,
        at: Date.now()
      });
      const enq = enquiries.find((e) => e.slotId === fromSlotId && e.customerId === b.customerId);
      if (enq) {
        enq.slotId = target.id;
        enq.time = target.time;
        enq.promised = `Moved to ${t12(target.time)} after river cancellation · ${money(b.amount)}`;
      }
    }
    return { ok: true, target, moved };
  }
  function markFollowedUp(id) {
    const e = enquiries.find((x) => x.id === id);
    if (!e)
      return { ok: false };
    e.followUpDone = true;
    e.owner = e.owner === "ai" ? "ai" : "human";
    return { ok: true };
  }
  function takeOver(id, who = "Desk") {
    const e = enquiries.find((x) => x.id === id);
    if (!e)
      return { ok: false };
    e.owner = "human";
    e.takenBy = who;
    return { ok: true };
  }
  function stats(date = TODAY) {
    const list = enquiries.filter((e) => e.createdOn === date);
    const booked = list.filter((e) => e.status === "booked");
    return {
      enquiries: list.length,
      booked: booked.length,
      seats: booked.reduce((n, e) => n + e.seats, 0),
      revenue: booked.reduce((n, e) => n + e.amount, 0),
      escalated: list.filter((e) => e.status === "escalated").length,
      openQuestions: unanswered.filter((q) => !q.answered).length,
      followUps: followUps.filter((f) => !f.done).length,
      needsHuman: list.filter((e) => e.status === "escalated" || e.status === "needs_answer").length + followUps.filter((f) => !f.done).length
    };
  }
  return {
    operator,
    days,
    today: TODAY,
    saturday,
    activities: ACTIVITIES,
    slots,
    customers,
    bookings,
    enquiries,
    unanswered,
    followUps,
    outbox,
    faqs,
    activity,
    slot,
    seatsLeft,
    slotsFor,
    availableSeats,
    quote,
    book,
    booking,
    adjustBooking,
    remember,
    findByPhone,
    findByName,
    customer,
    escalate,
    addUnanswered,
    answerQuestion,
    matchFaq,
    cancelSlot,
    restoreSlot,
    moveAfterCancellation,
    markFollowedUp,
    takeOver,
    stats,
    ensureCustomer
  };
}

// lib/assistant.mjs
var pad2 = (n) => String(n).padStart(2, "0");
var NW = { ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chhah: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10 };
var NUM_WORDS = "ek|do|teen|char|chaar|paanch|panch|chhe|chhah|che|saat|aath|nau|das";
var WD = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6
};
var MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
var NAME_STOP = new Set(["looking", "not", "here", "just", "trying", "planning", "interested", "coming", "from", "the", "a", "an", "so", "sorry", "book", "want", "need"]);
function titleCase(s) {
  return s.toLowerCase().split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}
var minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
function parse(text, store) {
  const raw = String(text);
  const low = ` ${raw.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ")} `;
  const e = {};
  if (/\b(family float|float trip|9 ?km|kids? raft|family raft|small kids|for kids|with kids|toddler)\b/.test(low))
    e.activityId = "rafting-family";
  else if (/\b(rafting|raft|rapids|white ?water)\b/.test(low))
    e.activityId = "rafting-16";
  if (/\b(bungee|bungey|jump|jumping)\b/.test(low))
    e.activityId = "bungee";
  else if (/\b(paraglid\w*|paraglider|tandem flight|gliding)\b/.test(low))
    e.activityId = "paragliding";
  const patterns = [
    new RegExp(`\\b(\\d{1,2}|${NUM_WORDS})\\s*(?:people|persons?|pax|adults?|friends?|of us|guys?|members?|seats?|log|logo|bande|jane|jan)\\b`),
    new RegExp(`\\b(?:group of|we are|we're|there are|hum|humlog|for a group of)\\s+(\\d{1,2}|${NUM_WORDS})\\b`),
    /\b(?:book|reserve|need|want|chahiye|chahiya|keep|make it|change to)\s+(\d{1,2})\b/,
    /\bfor\s+(\d{1,2})\b(?!\s*(?:days?|nights?|hours?|hrs?|minutes?|mins?|km|kms))/
  ];
  for (const re of patterns) {
    const m = low.match(re);
    if (m) {
      const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NW[m[1]] || 0;
      if (n >= 1 && n <= 20) {
        e.seats = n;
        break;
      }
    }
  }
  if (/\b(day after tomorrow|parso)\b/.test(low))
    e.date = addDaysISO(TODAY, 2);
  else if (/\b(tomorrow|kal)\b/.test(low))
    e.date = addDaysISO(TODAY, 1);
  else if (/\b(today|aaj|right now)\b/.test(low))
    e.date = TODAY;
  const wdm = low.match(/\b(sunday|saturday|monday|tuesday|wednesday|thursday|friday|sun|sat|mon|tue|tues|wed|thu|thur|thurs|fri)\b/);
  if (wdm) {
    const base = new Date(`${TODAY}T12:00:00`);
    let delta = (WD[wdm[1]] - base.getDay() + 7) % 7;
    if (/\bnext\b/.test(low) && delta === 0)
      delta = 7;
    else if (/\bnext\b/.test(low) && delta > 0)
      delta += 7;
    e.date = addDaysISO(TODAY, delta);
  }
  const dm = low.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/);
  if (dm) {
    const y = new Date().getFullYear();
    const d = new Date(y, MONTHS[dm[2]], Number(dm[1]), 12);
    e.date = isoLocal(d);
  }
  const tm = low.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  if (tm) {
    let h = Number(tm[1]);
    if (tm[3] === "pm" && h < 12)
      h += 12;
    if (tm[3] === "am" && h === 12)
      h = 0;
    e.time = `${pad2(h)}:${tm[2] || "00"}`;
  } else {
    const bb = low.match(/\b(\d{1,2})\s*(?:baje|o'?clock)\b/);
    if (bb) {
      let h = Number(bb[1]);
      if (h >= 1 && h <= 7)
        h += 12;
      e.time = `${pad2(h)}:00`;
    } else if (/\b(morning|subah|early|first|earliest)\b/.test(low))
      e.timePref = "morning";
    else if (/\b(afternoon|dopahar|midday)\b/.test(low))
      e.timePref = "afternoon";
    else if (/\b(evening|shaam|late|sunset)\b/.test(low))
      e.timePref = "evening";
  }
  const compact = raw.replace(/[\s()\-]/g, "");
  const pm = compact.match(/(?:\+?91)?(9\d{9})\b/);
  if (pm)
    e.phone = pm[1];
  const nm = raw.match(/\b(?:my name is|this is|name\s*[:\-])\s*([A-Za-z][A-Za-z .'-]{1,40})/i);
  if (nm) {
    const candidate = nm[1].trim().replace(/\s+/g, " ");
    if (!NAME_STOP.has(candidate.split(" ")[0].toLowerCase()))
      e.name = titleCase(candidate);
  }
  const s = {};
  const am = low.match(/\b(\d{1,2})\s*(?:years?(?: old)?|yrs?(?: old)?|yo|saal)\b/);
  if (am)
    s.age = Number(am[1]);
  if (s.age == null) {
    const am2 = low.match(/\b(?:son|daughter|kid|child|boy|girl|beta|beti|friend|he|she|he's|she's|aged?|age)\D{0,14}(\d{1,2})\b/);
    if (am2) {
      const v = Number(am2[1]);
      if (v > 0 && v < 100)
        s.age = v;
    }
  }
  const wm = low.match(/\b(\d{2,3})\s*(?:kg|kgs|kilo|kilos|kilograms)\b/);
  if (wm)
    s.weight = Number(wm[1]);
  if (/\bpregnan/.test(low))
    s.pregnant = true;
  if (/\b(heart|cardiac|bp|blood pressure|asthma|epilep|seizure|surgery|medical condition)\b/.test(low))
    s.medical = true;
  if (/\b(all clear|all good|nobody|no one|none|no issues?|no medical|sab (?:theek|thik)|everyone is fine|no restrictions?)\b/.test(low))
    s.allClear = true;
  if (/\b(under 18|minor|guardian|parent|waiver)\b/.test(low))
    s.guardianMention = true;
  if (Object.keys(s).length)
    e.safety = s;
  e.yes = /^(yes|yeah|yep|sure|ok|okay|haan|ha|y|please|please do|go ahead|correct|that works|works)\b/.test(low.trim());
  e.no = /^(no|nope|nah|nahi|na|not really|can't|cannot)\b/.test(low.trim());
  e.question = /\?/.test(raw) || /^(do|does|is|are|can|what|how|where|when|which|who|kitna|kitne|kya|kab)\b/.test(low.trim());
  return e;
}
function createAssistant(store) {
  let seq = 0;
  const sessions = new Map;
  function newSession() {
    const s = {
      id: `s${++seq}`,
      history: [],
      draft: {},
      chips: [],
      customerId: null,
      customerName: null,
      returning: false,
      resumeOffer: null,
      greetedReturning: false,
      asked: null,
      safety: {},
      bookingId: null,
      escalatedId: null
    };
    sessions.set(s.id, s);
    return s;
  }
  const out = (session, extra = {}) => ({
    messages: session.history,
    chips: session.chips || [],
    sessionId: session.id,
    bookingId: session.bookingId,
    customerId: session.customerId,
    ...extra
  });
  function say(session, text, chips = [], extra = {}) {
    session.history.push({ role: "assistant", text, at: Date.now(), chips });
    session.chips = chips;
    return out(session, extra);
  }
  function priceLines(q) {
    return [
      `${q.seats} × ${money(q.base / q.seats)} = ${money(q.base)}`,
      q.surcharge ? `Weekend rate: +${money(q.surcharge)}` : null,
      q.discount ? `Group discount (${Math.round(q.discountPct * 100)}%): −${money(q.discount)}` : null,
      `Total: ${money(q.total)} (${money(q.perSeat)} a seat)`
    ].filter(Boolean).join(`
`);
  }
  function askActivity(session) {
    session.asked = "activity";
    const d = session.draft;
    const date = d.date && store.days.includes(d.date) ? d.date : store.saturday;
    const lines = ACTIVITIES.map((a) => {
      const open = store.availableSeats(a.id, date);
      return `• ${a.short} — ${money(a.price)}/seat · ${open > 0 ? `${open} seats open across the day` : "full"} ${dayLabel(date)}`;
    });
    return say(session, `Namaste \uD83D\uDE4F Front desk at ${store.operator.name}, Rishikesh.

${dayLabel(date)} looks like this:
${lines.join(`
`)}

What would you like to book?`, ["Rafting this Saturday", "Bungee for 2", "Paragliding prices", "Family Float for kids"]);
  }
  function askSeats(session, a) {
    session.asked = "seats";
    return say(session, `${a.short} — ${money(a.price)} a seat${a.weekendSurcharge ? ` (${money(a.weekendSurcharge)} more on weekends)` : ""}. How many in your group?

Six or more gets 10% off, ten or more gets 15%.`, ["2", "4", "6", "9"]);
  }
  const fits = (activityId, date, seats) => store.slotsFor(activityId, date).some((s) => s.status === "open" && store.seatsLeft(s) >= seats);
  const bestSlot = (activityId, date) => Math.max(0, ...store.slotsFor(activityId, date).filter((s) => s.status === "open").map((s) => store.seatsLeft(s)));
  function askDate(session, a, seats) {
    session.asked = "date";
    const opts = store.days.slice(0, 8).filter((date) => fits(a.id, date, seats));
    const shown = opts.slice(0, 5).map((date) => `• ${dayLabel(date)} — ${bestSlot(a.id, date)} seats in one slot`).join(`
`);
    return say(session, `${seats} on ${a.short} — which day?

${shown}

Weekend slots are ${money(a.weekendSurcharge)} more per seat.`, opts.slice(0, 4).map(dayLabel));
  }
  function offerSlots(session, a, open) {
    session.asked = "slot";
    const d = session.draft;
    const q = quoteFor(a, d.seats, d.date);
    const list = open.map((s) => `• ${t12(s.time)} — ${store.seatsLeft(s)} seats left`).join(`
`);
    return say(session, `${dayLabel(d.date)} · ${d.seats} seat${d.seats === 1 ? "" : "s"} · ${a.short}

${list}

${priceLines(q)}

Which time?`, open.slice(0, 4).map((s) => t12(s.time)));
  }
  function noSlots(session, a) {
    const d = session.draft;
    const otherDays = store.days.slice(0, 7).filter((date) => fits(a.id, date, d.seats));
    const alternatives = [];
    if (otherDays.length) {
      alternatives.push(`• ${a.short}: ${otherDays.slice(0, 2).map((date) => `${dayLabel(date)} (${bestSlot(a.id, date)} seats in one slot)`).join(" · ")}`);
    }
    for (const other of ACTIVITIES) {
      if (other.id === a.id)
        continue;
      if (fits(other.id, d.date, d.seats))
        alternatives.push(`• ${other.short}: ${bestSlot(other.id, d.date)} seats on ${dayLabel(d.date)}, ${money(other.price)}/seat`);
    }
    return say(session, `${dayLabel(d.date)} is full for ${d.seats} seat${d.seats === 1 ? "" : "s"} on ${a.short} — I won't hold seats that aren't there. What I can do:

${alternatives.join(`
`) || `• Nothing open that day — the desk can look at a private raft for ${d.seats}.`}

Want me to check one of these?`, otherDays.length ? [dayLabel(otherDays[0].date)] : ["Paragliding this Saturday", "Talk to a person"]);
  }
  function askSafety(session, a) {
    session.asked = "safety";
    const d = session.draft;
    const bits = [`under ${a.minAge}`];
    if (a.maxWeight)
      bits.push(`over ${a.maxWeight} kg`);
    const slotObj = store.slot(d.slotId);
    const kidAge = Math.max(1, a.minAge - 2);
    return say(session, `Before I hold ${d.seats} seat${d.seats === 1 ? "" : "s"} at ${t12(slotObj.time)} — is anyone in the group ${bits.join(", ")}, pregnant, or carrying a heart condition? I have to ask: the waiver is signed on this answer, and the guide checks again at the counter.`, ["All clear", `One of us is ${a.maxWeight ? a.maxWeight + 20 : 120} kg`, `My child is ${kidAge}`]);
  }
  function decline(session, act, verdict) {
    const d = session.draft;
    const value = verdict.value;
    store.remember(session.customerId, {
      open: [`${act.short} refused: ${verdict.field} ${value} (limit ${verdict.limit})`]
    });
    if (verdict.field === "weight" || verdict.field === "weight_low") {
      store.escalate({
        customerId: session.customerId,
        name: d.name,
        phone: d.phone,
        activityId: act.id,
        date: d.date,
        seats: d.seats,
        summary: `Guest ${value} kg — outside the ${verdict.limit} kg limit for ${act.short}. Wants options.`,
        reason: "Weight limit"
      });
      return say(session, `${value} kg is outside our ${verdict.limit} kg limit for ${act.short}, so I can't confirm that seat — and I won't book it and hope the guide says yes at the counter.

I've flagged it to the desk lead with your number; they can check whether a private raft or another activity works. Anything else I can hold for the group?`, ["Talk to a person", `${d.seats - 1} seats on ${act.short}`]);
    }
    if (verdict.field === "age" || verdict.field === "age_high") {
      const alt = ACTIVITIES.filter((a) => a.id !== act.id && a.minAge <= value && (!a.maxAge || a.maxAge >= value)).sort((x, y) => x.minAge - y.minAge || x.price - y.price)[0];
      return say(session, `I can't take a ${value}-year-old on ${act.short} — the minimum is ${act.minAge}, and I don't bend safety rules on a booking.${alt ? `

The ${alt.short} takes ages ${alt.minAge}+ (${money(alt.price)} a seat, ${dayLabel(d.date)}) — shall I check seats there?` : ""}`, alt ? [`${alt.short} seats`, "Talk to a person"] : ["Family Float seats", "Talk to a person"]);
    }
    return say(session, `I can't confirm this one — the desk will call you.`, ["Talk to a person"]);
  }
  function evaluate(act, s) {
    if (!s)
      return null;
    if (s.medical)
      return { status: "human", reason: "Medical condition" };
    if (s.pregnant)
      return { status: "human", reason: "Pregnancy" };
    if (s.allClear)
      return { status: "pass" };
    if (s.weight != null && act.maxWeight && s.weight > act.maxWeight)
      return { status: "fail", field: "weight", value: s.weight, limit: act.maxWeight };
    if (s.weight != null && act.minWeight && s.weight < act.minWeight)
      return { status: "fail", field: "weight_low", value: s.weight, limit: act.minWeight };
    if (s.age != null && s.age < act.minAge)
      return { status: "fail", field: "age", value: s.age, limit: act.minAge };
    if (s.age != null && act.maxAge && s.age > act.maxAge)
      return { status: "fail", field: "age_high", value: s.age, limit: act.maxAge };
    if (s.age != null)
      return { status: s.age < 18 ? "guardian" : "pass" };
    return null;
  }
  function pickSlot(open, time) {
    if (!time)
      return null;
    if (/^\d{2}:\d{2}$/.test(time)) {
      const exact = open.find((s) => s.time === time);
      if (exact)
        return exact;
      const hour = Number(time.slice(0, 2));
      const sameHour = open.find((s) => Number(s.time.slice(0, 2)) === hour);
      if (sameHour)
        return sameHour;
      let best = null;
      for (const s of open) {
        const gap = Math.abs(minutes(s.time) - minutes(time));
        if (gap <= 90 && (!best || gap < best.gap))
          best = { s, gap };
      }
      return best?.s || null;
    }
    if (time === "morning")
      return open[0] || null;
    if (time === "afternoon")
      return open.find((s) => Number(s.time.slice(0, 2)) >= 12 && Number(s.time.slice(0, 2)) < 17) || null;
    if (time === "evening")
      return [...open].reverse().find((s) => Number(s.time.slice(0, 2)) >= 15) || null;
    return null;
  }
  function handlePostBooking(session, e, low) {
    const b = store.booking(session.bookingId);
    if (!b) {
      session.bookingId = null;
      return askActivity(session);
    }
    const act = store.activity(b.activityId);
    if (e.seats && e.seats !== b.seats) {
      const r = store.adjustBooking(b.id, e.seats);
      if (r.ok) {
        return say(session, `Done — ${r.booking.seats} seats on ${dayLabel(b.date)} at ${t12(b.time)}. New total ${money(r.quote.total)}${r.quote.discount ? `, including the ${Math.round(r.quote.discountPct * 100)}% group discount` : ""}.

${priceLines(r.quote)}

The desk screen is updated and ${r.booking.seats} seats are off the shelf.`, ["Send me the confirmation", "What should we bring?"]);
      }
      return say(session, `That slot only has ${r.spare} seats left including yours, so I can't fit ${e.seats}.

I can move the whole group to another time — want to see what's open?`, ["Show other times", `Keep ${b.seats}`]);
    }
    if (/\b(bring|carry|wear|what.*(bring|wear))\b/.test(low)) {
      return say(session, `For ${act.short}: carry a photo ID, quick-dry clothes and sunscreen. Life jacket, helmet and paddle are included. Leave valuables in the locker, and reach 20 minutes before ${t12(b.time)}.`, ["Send me the confirmation", "Talk to a person"]);
    }
    if (/\b(confirmation|details|send|summary|receipt)\b/.test(low)) {
      return say(session, `Booking ${b.ref} — ${b.seats} seats, ${act.name}, ${dayLabel(b.date)} at ${t12(b.time)}. Total ${money(b.amount)}, pay at the counter (cash or UPI).

Carry a photo ID and reach 20 minutes before the slot.`, ["What should we bring?", "Talk to a person"]);
    }
    if (/\b(change|move|different (?:day|time)|reschedule|another day)\b/.test(low)) {
      return say(session, `Changing the day or time on ${b.ref} goes to the desk — they can see the raft plan and the guide rota, and I don't want to promise a seat I can't verify.

Everything else about your booking I can handle right here.`, ["Talk to a person"]);
    }
    return say(session, `You're booked: ${b.ref}, ${b.seats} seats on ${dayLabel(b.date)} at ${t12(b.time)}. ${money(b.amount)} payable at the counter.

Anything else I can check?`, ["What should we bring?", "Talk to a person"]);
  }
  function respond(session, rawText) {
    const text = String(rawText || "").trim();
    if (!text)
      return out(session);
    session.history.push({ role: "customer", text, at: Date.now() });
    const low = text.toLowerCase();
    const e = parse(text, store);
    const d = session.draft;
    if (!session.customerId) {
      const c = e.phone && store.findByPhone(e.phone) || e.name && store.findByName(e.name) || null;
      if (c) {
        session.customerId = c.id;
        session.customerName = c.name;
        session.returning = true;
        d.name = d.name || c.name;
        d.phone = d.phone || c.phone;
      }
    }
    if (session.customerId)
      session.customerName = store.customer(session.customerId)?.name || session.customerName;
    if (session.resumeOffer) {
      if (e.yes) {
        Object.assign(d, session.resumeOffer);
        session.resumeOffer = null;
        session.asked = null;
      } else if (e.no) {
        session.resumeOffer = null;
        d.activityId = null;
        d.date = null;
        d.seats = null;
        d.slotId = null;
        return say(session, `No problem. What are we planning instead — rafting, bungee, paragliding or the family float?`, [
          "Rafting this Saturday",
          "Paragliding prices"
        ]);
      } else {
        session.resumeOffer = null;
      }
    }
    if (session.returning && !session.greetedReturning && !d.activityId && !d.date && !d.seats) {
      session.greetedReturning = true;
      const c = store.customer(session.customerId);
      const active = [...store.bookings].reverse().find((b) => b.customerId === c.id && b.status === "confirmed");
      if (active) {
        session.bookingId = active.id;
        return say(session, `Welcome back, ${c.name.split(" ")[0]} \uD83D\uDE4F You're already booked — ${active.ref}, ${active.seats} seats on ${dayLabel(active.date)} at ${t12(active.time)}, ${money(active.amount)} payable at the counter.

Has anything changed?`, [`Make it ${active.seats + 3} people`, "What should we bring?", "Talk to a person"]);
      }
      if (c?.memory?.activityId) {
        session.resumeOffer = { ...c.memory };
        const m = c.memory;
        return say(session, `Welcome back, ${c.name.split(" ")[0]} \uD83D\uDE4F Last time we spoke about ${store.activity(m.activityId).short} for ${m.seats} on ${dayLabel(m.date)}. Your details are still saved here — shall we carry on from there?`, ["Yes, same plan", "Start something new"]);
      }
      return say(session, `Welcome back, ${c.name.split(" ")[0]} \uD83D\uDE4F What can I check for you today?`, [
        "Rafting this Saturday",
        "Paragliding"
      ]);
    }
    if (e.activityId) {
      if (d.activityId && d.activityId !== e.activityId) {
        d.slotId = null;
        d.safetyAsked = false;
        d.safetyOk = null;
        session.safety = {};
      }
      d.activityId = e.activityId;
    }
    if (e.date) {
      if (d.date && d.date !== e.date)
        d.slotId = null;
      d.date = e.date;
      session.asked = null;
    }
    if (e.seats) {
      d.seats = e.seats;
      session.asked = null;
    }
    if (e.safety)
      Object.assign(session.safety, e.safety);
    if (session.asked === "safety" && e.no)
      session.safety.allClear = true;
    if (!d.seats && session.asked === "seats") {
      const t = low.trim();
      if (/^\d{1,2}$/.test(t))
        d.seats = Number(t);
      else if (NW[t])
        d.seats = NW[t];
    }
    if (session.asked === "name" && !d.name && !e.name && text.length <= 40 && /^[a-z][a-z .'-]*$/i.test(text.trim())) {
      d.name = titleCase(text.trim());
      session.asked = null;
    }
    if (!d.phone && session.asked === "phone" && /\d/.test(text)) {
      const digits = text.replace(/\D/g, "");
      if (digits.length >= 10)
        d.phone = digits.slice(-10);
      else
        return say(session, `That looks short — I need a 10-digit mobile number so the desk can reach you if the river changes.`, []);
    }
    const wantsHuman = /\b(refund|money back|complaint|complain|injur|accident|lawyer|manager|senior|human|real person|someone real|call me back|corporate|company outing|office outing|gst invoice|invoice|consolidated bill|bulk)\b/.test(low);
    if (wantsHuman) {
      const enq = store.escalate({
        customerId: session.customerId,
        name: d.name,
        phone: d.phone,
        activityId: d.activityId,
        date: d.date,
        seats: d.seats,
        summary: text.slice(0, 160),
        reason: "Hosted by a person"
      });
      return say(session, `This one needs a person, not me. I've put it on the desk screen with your details${d.phone ? ` and your number` : ""} — ${enq ? "the desk lead" : "someone"} will reply within the hour on busy days.

I can still check seats, prices or safety rules while you wait.`, ["Rafting this Saturday", "Talk to a person"]);
    }
    if (d.seats && d.seats > 12) {
      store.escalate({
        customerId: session.customerId,
        name: d.name,
        phone: d.phone,
        activityId: d.activityId,
        date: d.date,
        seats: d.seats,
        summary: `Group of ${d.seats}${d.activityId ? ` for ${store.activity(d.activityId).short}` : ""} — needs a group quote.`,
        reason: "Group over 12"
      });
      return say(session, `A group of ${d.seats} needs our group desk — one consolidated quote, and a GST invoice if the office needs it. I've passed your number on; they call back within the hour on weekdays.

For reference, 10+ seats gets 15% off. Want me to hold a smaller block in the meantime?`, ["6 seats instead", "Talk to a person"]);
    }
    const ruleQ = /\b(can (?:my|our|a|he|she|they|we|i)\b|is it safe|safe for|allowed|age limit|minimum age|weight limit|how old|pregnan\w*|heart|asthma|years? old|\d+\s*kg)\b/.test(low);
    const ruleAct = store.activity(d.activityId);
    if (!d.safetyAsked && ruleQ && ruleAct && (session.safety.age != null || session.safety.weight != null || e.safety)) {
      const verdict = evaluate(ruleAct, session.safety);
      if (verdict?.status === "fail")
        return decline(session, ruleAct, verdict);
      const age = session.safety.age;
      const weight = session.safety.weight;
      if (age != null || weight != null) {
        const notes = [];
        if (age != null)
          notes.push(`${age} is inside the ${ruleAct.minAge}+ rule${age < 18 ? ", and a guardian needs to be at the counter to sign" : ""}`);
        if (weight != null)
          notes.push(`${weight} kg is inside the weight limit`);
        return say(session, `For ${ruleAct.short}:
${ruleAct.rules}

${notes.join(". ")}.

Want me to check seats?`, [`${ruleAct.short} seats`, "Talk to a person"]);
      }
    }
    if (/\?/.test(text) || /^(do|does|is|are|can|what|how|where|when|which|kitna|kitne|kya|kab)\b/.test(low.trim())) {
      const faq = store.matchFaq(text);
      if (faq) {
        return say(session, `${faq.a}

That's the desk's approved answer, not my guess.`, [
          "Rafting this Saturday",
          "Talk to a person"
        ]);
      }
    }
    const meaningful = e.activityId || e.date || e.seats || e.time || e.timePref || e.phone || e.name || e.safety;
    if (!meaningful && /\?/.test(text)) {
      store.addUnanswered({
        question: text,
        customerId: session.customerId,
        name: d.name || session.customerName,
        phone: d.phone || "",
        context: d.activityId ? store.activity(d.activityId).short : "General"
      });
      return say(session, `I don't want to guess on that. I've put it in front of the desk — they'll confirm here within the hour.

While we wait, I can check seats, prices or safety rules for rafting, bungee, paragliding and the family float.`, ["Rafting this Saturday", "Bungee rules"]);
    }
    if (session.bookingId)
      return handlePostBooking(session, e, low);
    if (!d.activityId)
      return askActivity(session);
    const act = store.activity(d.activityId);
    if (!d.seats)
      return askSeats(session, act);
    if (!d.date)
      return askDate(session, act, d.seats);
    if (!store.days.includes(d.date)) {
      return say(session, `I can only see the next 10 days, up to ${dayLabel(store.days[9])}. Which of those works?`, store.days.slice(0, 4).map(dayLabel));
    }
    const early = evaluate(act, session.safety);
    if (early?.status === "human") {
      store.escalate({
        customerId: session.customerId,
        name: d.name,
        phone: d.phone,
        activityId: act.id,
        date: d.date,
        seats: d.seats,
        summary: `${early.reason} declared for ${act.short} — needs clearance from the desk, not a chat.`,
        reason: early.reason
      });
      return say(session, `Because of the ${early.reason.toLowerCase()}, I can't put anyone on ${act.short} today — that needs clearance from the desk, not a chat window.

I've flagged it with your number; someone will call you. If the rest of the group wants to go ahead, I can hold their seats separately.`, ["Book the rest of the group", "Talk to a person"]);
    }
    if (early?.status === "fail")
      return decline(session, act, early);
    const open = store.slotsFor(act.id, d.date).filter((s) => s.status === "open" && store.seatsLeft(s) >= d.seats);
    if (d.slotId) {
      const cur = store.slot(d.slotId);
      if (!cur || cur.status !== "open" || cur.date !== d.date || cur.activityId !== act.id || store.seatsLeft(cur) < d.seats)
        d.slotId = null;
    }
    if (!d.slotId) {
      const picked = pickSlot(open, e.time) || pickSlot(open, e.timePref);
      if (picked)
        d.slotId = picked.id;
      else if (e.time || e.timePref) {
        const wish = store.slotsFor(act.id, d.date).find((s) => e.time && s.time === e.time || e.timePref && pickSlot([s], e.timePref));
        if (wish) {
          session.asked = "slot";
          if (!open.length)
            return noSlots(session, act);
          return say(session, `${dayLabel(d.date)} ${t12(wish.time)} can't take ${d.seats} — ${wish.status === "cancelled" ? "that slot is cancelled" : `only ${store.seatsLeft(wish)} seats left`}. I won't overbook it.

Open times: ${open.map((s) => t12(s.time)).join(", ")}.`, open.slice(0, 4).map((s) => t12(s.time)));
        }
      }
    }
    if (!d.slotId)
      return open.length ? offerSlots(session, act, open) : noSlots(session, act);
    const slotObj = store.slot(d.slotId);
    const verdict = evaluate(act, session.safety);
    if (verdict?.status === "guardian" && !d.guardianAsked) {
      d.guardianAsked = true;
      return say(session, `One more thing: anyone under 18 needs a parent or guardian at the counter to sign the waiver. Will that be possible?`, [
        "Yes, a parent will be there",
        "No"
      ]);
    }
    if (d.guardianAsked && d.guardianOk === undefined) {
      if (e.yes)
        d.guardianOk = true;
      else if (e.no) {
        return say(session, `Without a guardian present I can't book a minor — that's the rule at the counter, not mine. The adults in the group can still go ahead.`, ["Book the adults", "Talk to a person"]);
      }
    }
    if (!verdict && !d.safetyAsked)
      return askSafety(session, act);
    if (!d.name) {
      session.asked = "name";
      const q = quoteFor(act, d.seats, d.date);
      return say(session, `${dayLabel(d.date)} · ${t12(slotObj.time)} · ${d.seats} seat${d.seats === 1 ? "" : "s"} · ${money(q.total)} total.

Name for the booking?`, []);
    }
    if (!d.phone) {
      session.asked = "phone";
      return say(session, `Thanks ${d.name.split(" ")[0]}. Best 10-digit mobile number for the booking?`, []);
    }
    const result = store.book({
      customerId: session.customerId,
      name: d.name,
      phone: d.phone,
      activityId: act.id,
      slotId: d.slotId,
      seats: d.seats,
      transcript: session.history,
      safety: session.safety
    });
    if (!result.ok) {
      d.slotId = null;
      const still = store.slotsFor(act.id, d.date).filter((s) => s.status === "open" && store.seatsLeft(s) >= d.seats);
      if (!still.length)
        return noSlots(session, act);
      return say(session, `Those seats went while we were talking — I won't book over the limit. Open times now: ${still.map((s) => t12(s.time)).join(", ")}.`, still.slice(0, 4).map((s) => t12(s.time)));
    }
    session.bookingId = result.booking.id;
    d.name = result.booking.name;
    d.phone = result.booking.phone;
    const safetyNote = session.safety.age != null && session.safety.age < 18 ? `

Guardian must be present for ${session.safety.age}-year-old — noted on the desk screen.` : "";
    return say(session, `Booked ✅ ${result.booking.ref}

${d.seats} seats · ${act.name}
${dayLabel(slotObj.date)} · ${t12(slotObj.time)} — report 20 minutes early

${priceLines(result.quote)}

Pay at the counter, cash or UPI. Carry a photo ID.${safetyNote}

I've taken ${d.seats} seats off the shelf — the desk screen already shows your booking.`, ["What should we bring?", `Make it ${d.seats + 3} people`, "Talk to a person"]);
  }
  return { newSession, respond, sessions, get: (id) => sessions.get(id) };
}

// worker.mjs
var store = createStore();
var assistant = createAssistant(store);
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
        status: s.status
      }))
    })),
    stats: store.stats(TODAY),
    enquiries: [...store.enquiries].sort((a, b) => b.createdAt - a.createdAt).slice(0, 14).map((e) => ({ ...e, activityName: e.activityId ? store.activity(e.activityId)?.short : null })),
    unanswered: [...store.unanswered].reverse(),
    faqs: store.faqs.map((f) => ({ id: f.id, q: f.q, a: f.a, approvedBy: f.approvedBy })),
    customers: store.customers.map((c) => ({
      ...c,
      memoryLabel: c.memory?.activityId ? store.activity(c.memory.activityId)?.short : null,
      memoryDay: c.memory?.date ? dayLabel(c.memory.date) : null
    })),
    followUps: store.followUps.filter((f) => !f.done).map((f) => ({
      ...f,
      fromTime: store.slot(f.fromSlotId)?.time || "",
      toTime: store.slot(f.toSlotId)?.time || "",
      toDate: store.slot(f.toSlotId)?.date || ""
    })),
    outbox: store.outbox.slice(-6).reverse()
  };
}
function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}
async function readBody(request) {
  const text = await request.text();
  if (!text)
    return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    try {
      if (path === "/api/state" && method === "GET") {
        return json(state(url.searchParams.get("date")));
      }
      if (path === "/api/chat" && method === "POST") {
        const body = await readBody(request);
        let session = body.sessionId ? assistant.get(body.sessionId) : null;
        if (!session)
          session = assistant.newSession();
        return json(assistant.respond(session, body.message));
      }
      if (path === "/api/slot/cancel" && method === "POST") {
        const body = await readBody(request);
        const result = store.cancelSlot(body.slotId);
        return json({ ok: result.ok, state: state(body.date) });
      }
      if (path === "/api/slot/restore" && method === "POST") {
        const body = await readBody(request);
        store.restoreSlot(body.slotId);
        return json({ ok: true, state: state(body.date) });
      }
      if (path === "/api/slot/move" && method === "POST") {
        const body = await readBody(request);
        const result = store.moveAfterCancellation(body.fromSlotId);
        return json({ ok: result.ok, moved: result.moved?.length || 0, state: state(body.date) });
      }
      if (path === "/api/questions/answer" && method === "POST") {
        const body = await readBody(request);
        if (!body.answer || !body.answer.trim())
          return json({ error: "Answer required" }, 400);
        const result = store.answerQuestion(body.id, body.answer.trim());
        return json({ ok: result.ok, state: state(body.date) });
      }
      if (path === "/api/enquiry/followup" && method === "POST") {
        const body = await readBody(request);
        store.markFollowedUp(body.id);
        return json({ ok: true, state: state(body.date) });
      }
      if (path === "/api/enquiry/takeover" && method === "POST") {
        const body = await readBody(request);
        store.takeOver(body.id);
        return json({ ok: true, state: state(body.date) });
      }
      if (path === "/api/reset" && method === "POST") {
        store = createStore();
        assistant = createAssistant(store);
        return json({ ok: true, state: state(TODAY) });
      }
      if (path.startsWith("/api/"))
        return json({ error: "Not found" }, 404);
      return env.ASSETS.fetch(request);
    } catch (err) {
      console.error(err);
      return json({ error: "Server error" }, 500);
    }
  }
};
export {
  worker_default as default
};
