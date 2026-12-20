// Pure render functions: trip data (from Firestore) -> HTML strings.
// Kept separate from app.js so rendering can be tested without Firebase.
// Home stays lean (countdown, next event, today, weather, shortcuts);
// the detail tabs carry the full information.
// This file ships in the public shell, so fixed labels here stay generic:
// no dates, airline, airport code or appointment wording. Anything specific
// comes from the trip data itself and only shows after sign-in.

export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const money = (v) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? "—" : "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const mapsUrl = (query) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(String(query || ""));
const safeUrl = (u) => { try { const x = new URL(String(u)); return x.protocol === "https:" && !x.username && !x.password ? x.href : ""; } catch { return ""; } };

const copyBtn = (value, label = "Copy") =>
  `<button class="btn" type="button" data-copy="${esc(value)}">${esc(label)}</button>`;
const mapsBtn = (query, label = "Open Maps") =>
  query ? `<a class="btn" href="${esc(mapsUrl(query))}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>` : "";
const codeRow = (label, code) => `
  <p class="note mt6">${esc(label)}</p>
  <div class="code-row"><span class="code">${esc(code)}</span>${copyBtn(code)}</div>`;
const noteList = (notes) => (notes?.length
  ? `<div class="group mt6">${notes.map((n) => `<p class="note">${esc(n)}</p>`).join("")}</div>` : "");
const sectionHead = (title, gotoTab = "", gotoLabel = "") => `
  <div class="section-head"><h2>${esc(title)}</h2>${gotoTab ? `<button class="btn btn-ghost" type="button" data-goto="${esc(gotoTab)}">${esc(gotoLabel)}</button>` : ""}</div>`;

/* ---------- Home (lean) ---------- */
export function countdownText(targetIso, now = new Date()) {
  const target = new Date(targetIso);
  const ms = target - now;
  if (Number.isNaN(target.getTime())) return "";
  if (ms <= 0) return "Flight time";
  const mins = Math.floor(ms / 60000);
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  const restMins = mins % 60;
  if (days > 0) return `${days} days ${hours} hr to go`;
  if (hours > 0) return `${hours} hr ${restMins} min to go`;
  return `${restMins} min to go`;
}
export function nextEvent(data, now = new Date()) {
  return (data.events || [])
    .map((e) => ({ ...e, at: new Date(e.start) }))
    .filter((e) => !Number.isNaN(e.at.getTime()) && e.at > now)
    .sort((a, b) => a.at - b.at)[0] || null;
}
const fmtEventWhen = (d) => d.toLocaleString("en-US", {
  timeZone: "America/New_York", weekday: "short", day: "numeric", month: "short",
  hour: "numeric", minute: "2-digit", hour12: true,
}).replace(/\s?(AM|PM)/i, (m) => m.trim().toLowerCase());
function todayAtDestination(now) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
function destinationDate(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
/* The Today card has no day page of its own, so it leads to the tab that
   carries that day's first scheduled event (the travel day to Flights,
   exam days to Stay, the free evening to Explore). */
function todayTab(data, date) {
  const first = (data.events || [])
    .filter((e) => e.tab && destinationDate(e.start) === date)
    .sort((a, b) => new Date(a.start) - new Date(b.start))[0];
  return first?.tab || "";
}

export function renderHome(data, now = new Date()) {
  const trip = data.trip || {};
  const next = nextEvent(data, now);
  const today = (data.days || []).find((d) => d.date === todayAtDestination(now));
  const w = data.weather || {};
  const shortcuts = [
    ["flights", "Flights", "Flight times + confirmation"],
    ["stay", "Stay", "Hotel + venue"],
    ["food", "Food", "Restaurants, coffee, boba"],
    ["fun", "Explore", "Evening + morning plans"],
    ["packing", "Packing", "Clothes + cameras"],
  ];
  const dayTab = today ? todayTab(data, today.date) : "";
  return `
    <button class="card trip-hero card-link" type="button" data-goto="flights" aria-label="Open Flights">
      <p class="note">${esc(trip.datesLabel || "")}</p>
      <p class="countdown">${esc(countdownText(data.countdownTarget, now))}</p>
      <p class="note">${esc(data.countdownLabel || "")} · ${esc(trip.travelers || "")}</p>
    </button>
    ${sectionHead("Next up")}
    ${next ? (next.tab ? `<button class="card card-link" type="button" data-goto="${esc(next.tab)}" aria-label="Open details for ${esc(next.title)}">
      <span class="row"><h3>${esc(next.title)}</h3><span class="badge brand">${esc(fmtEventWhen(next.at))}</span></span>
      <span class="note group mt6 card-link-detail">${esc(next.detail || "")}</span>
    </button>` : `<article class="card">
      <div class="row"><h3>${esc(next.title)}</h3><span class="badge brand">${esc(fmtEventWhen(next.at))}</span></div>
      <p class="note group mt6">${esc(next.detail || "")}</p>
    </article>`) : `<div class="empty"><p>Nothing left ahead. The trip is done.</p></div>`}
    ${today ? `${sectionHead("Today")}
    ${dayTab ? `<button class="card card-link" type="button" data-goto="${esc(dayTab)}" aria-label="Open the tab for ${esc(today.label)}">
      <h3>${esc(today.label)}</h3>
      <span class="day-items group mt6 card-link-detail">
        ${today.items.map((i) => `<span class="day-line"><span class="t">${esc(i.time)}</span> · ${esc(i.text)}</span>`).join("")}
      </span>
    </button>` : `<article class="card">
      <h3>${esc(today.label)}</h3>
      <div class="day-items group mt6">
        ${today.items.map((i) => `<p><span class="t">${esc(i.time)}</span> · ${esc(i.text)}</p>`).join("")}
      </div>
    </article>`}` : ""}
    ${sectionHead("Weather")}
    <button class="card card-link weather-row" type="button" data-goto="packing" aria-label="Open Packing for weather details">
      <span class="weather-line"><span class="price num">${esc(w.lowF)}–${esc(w.highF)}°F</span> <span class="note">· rain ~${esc(w.rainPct)}% · sunset ${esc(w.sunset)}</span></span>
      <span class="card-chevron" aria-hidden="true">›</span>
    </button>
    ${sectionHead("Quick links")}
    <div class="shortcut-grid">
      ${shortcuts.map(([tab, title, sub]) => `<button class="shortcut" type="button" data-goto="${tab}"><b>${esc(title)}</b><span>${esc(sub)}</span></button>`).join("")}
    </div>
    <p class="note mt6-10">Total booked: <b class="num">${money(trip.totalCost)}</b> (flights ${money(trip.flightCost)} + hotel ${money(trip.hotelCost)}) · ${esc(data.updatedLabel || "")}</p>`;
}

/* ---------- Flights (detailed) ---------- */
export function renderFlights(data) {
  const f = data.flights || {};
  const legs = (f.legs || []).map((leg) => `
    <div class="leg">
      <div class="row"><h3>${esc(leg.label)}</h3><span class="badge">${esc(leg.totalTime || "")}</span></div>
      ${leg.segments.map((s) => `
        <div class="seg"><span class="time">${esc(s.depart)}</span><span class="route"><b>${esc(s.from)}</b> ${esc(s.fromCity)} <span class="arrow">→</span> <b>${esc(s.to)}</b> ${esc(s.toCity)} · arrives <b>${esc(s.arrive)}</b></span><span class="badge">${esc(s.flight)}</span></div>`).join("")}
      ${leg.layover ? `<p class="note group mt6">${esc(leg.layover)}</p>` : ""}
    </div>`).join("");
  const airport = f.airport || {};
  return `
    <article class="card">
      <div class="row"><h3>${esc(f.airline)}</h3><span class="badge brand">${esc(f.fareClass)}</span></div>
      ${codeRow("Confirmation code", f.confirmation)}
      <div class="kv group mt6">
        <p><b>Passengers:</b> ${esc(f.passengers)}</p>
        <p><b>Flight total:</b> <span class="num">${money(f.totalCost)}</span> for 2 people</p>
        <p><b>Baggage:</b> ${esc(f.baggage)}</p>
        <p><b>Check-in:</b> ${esc(f.checkinNote)}</p>
        <p><b>Fare policy:</b> ${esc(f.policyNote)}</p>
      </div>
      ${safeUrl(f.manageUrl) ? `<div class="row-actions"><a class="btn btn-primary" href="${esc(safeUrl(f.manageUrl))}" target="_blank" rel="noopener noreferrer">Manage trip${f.airline ? ` on ${esc(f.airline)}` : ""}</a></div>` : ""}
    </article>
    ${sectionHead("Flight details")}
    <article class="card">${legs}</article>
    ${sectionHead("Airport")}
    <article class="card">
      <h3>${esc(airport.name)}</h3>
      <p class="note group mt6">${esc(airport.address)} · ${esc(airport.driveFromHotel)}</p>
      <div class="row-actions">${mapsBtn(airport.address)}${copyBtn(airport.address, "Copy address")}</div>
    </article>
    ${f.notes?.length ? `${sectionHead("Notes")}<article class="card">${noteList(f.notes)}</article>` : ""}`;
}

/* ---------- Stay (detailed) ---------- */
export function renderStay(data) {
  const h = data.hotel || {};
  const e = data.exam || {};
  return `
    ${sectionHead("Hotel")}
    <article class="card">
      <h3>${esc(h.name)}</h3>
      <p class="note group mt6">${esc(h.address)} · ${esc(h.phone)}</p>
      ${codeRow("Booking confirmation", h.confirmation)}
      <div class="kv group mt6">
        <p><b>Check-in:</b> ${esc(h.checkin)}</p>
        <p><b>Check-out:</b> ${esc(h.checkout)} · ${esc(h.nights)}</p>
        <p><b>Room:</b> ${esc(h.room)}</p>
        <p><b>Amenities:</b> ${(h.amenities || []).map(esc).join(" · ")}</p>
        <p><b>Price:</b> <span class="num">${money(h.price)}</span> · ${esc(h.payment)}</p>
        <p><b>Cancellation:</b> ${esc(h.cancellation)}</p>
        <p><b>Deposit:</b> ${esc(h.deposit)}</p>
        <p><b>At check-in:</b> ${esc(h.checkinReq)}</p>
      </div>
      ${noteList(h.notes)}
      <div class="row-actions">${mapsBtn(h.address)}${copyBtn(h.address, "Copy address")}<a class="btn" href="tel:${esc(String(h.phone || "").replace(/[^\d+]/g, ""))}">Call hotel</a></div>
    </article>
    ${sectionHead("Venue")}
    <article class="card">
      <h3>${esc(e.venue)}</h3>
      <p class="note group mt6">${esc(e.address)}</p>
      <div class="kv group mt6">
        <p><b>Day 1:</b> ${esc(e.day1)}</p>
        <p><b>Day 2:</b> ${esc(e.day2)}</p>
        <p><b>From the hotel:</b> ${esc(e.walk)} · ${esc(e.drive)}</p>
      </div>
      ${noteList(e.notes)}
      <div class="row-actions">${mapsBtn(e.address)}${copyBtn(e.address, "Copy address")}</div>
    </article>
    ${sectionHead("Drive times from the hotel")}
    <article class="card">
      <div class="kv">
        ${(data.driveTimes || []).map((d) => `<p><b>${esc(d.to)}:</b> ${esc(d.time)}</p>`).join("")}
      </div>
      <p class="note group mt6">Evening highway traffic can run 5–15 min slower; leave buffer time.</p>
    </article>`;
}

/* ---------- Food (detailed) ---------- */
function placeCard(p) {
  const url = safeUrl(p.url);
  return `<article class="card">
    <div class="row"><h3>${esc(p.name)}</h3>${p.price ? `<span class="badge">${esc(p.price)}</span>` : ""}</div>
    <div class="group mt6">
      ${p.area ? `<p class="note">${esc(p.area)}${p.drive ? ` · ${esc(p.drive)}` : ""}</p>` : ""}
      ${p.order ? `<p>${esc(p.order)}</p>` : ""}
      ${p.hours ? `<p class="note">Hours: ${esc(p.hours)}</p>` : ""}
      ${p.address ? `<p class="note">${esc(p.address)}</p>` : ""}
    </div>
    <div class="row-actions">
      ${p.address ? mapsBtn(p.address) + copyBtn(p.address, "Copy address") : ""}
      ${url ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Website</a>` : ""}
    </div>
  </article>`;
}
export function renderFood(data) {
  const food = data.food || {};
  return `
    <article class="card">
      <h3>Local specialties to try</h3>
      <p class="note group mt6">${esc(food.intro || "")}</p>
      <div class="kv group mt6">
        ${(food.specialties || []).map((s) => `<p><b>${esc(s.name)}:</b> ${esc(s.note)}</p>`).join("")}
      </div>
    </article>
    ${(food.sections || []).map((sec) => `
      ${sectionHead(sec.title)}
      ${sec.places.map(placeCard).join("")}`).join("")}`;
}

/* ---------- Fun & Sightseeing (detailed) ---------- */
export function renderFun(data) {
  const fun = data.fun || {};
  const fri = fun.friday || {};
  const sat = fun.saturday || {};
  const planCard = (plan) => plan?.length ? `<article class="card"><div class="day-items">
      ${plan.map((line) => `<p>${esc(line)}</p>`).join("")}</div></article>` : "";
  return `
    ${sectionHead(fri.title || "Evening plans")}
    ${planCard(fri.plan)}
    ${sectionHead("Evening events")}
    ${(fri.events || []).map((ev) => `<article class="card">
      <div class="row"><h3>${esc(ev.name)}</h3><span class="badge brand">${esc(ev.time)}</span></div>
      <div class="group mt6">
        <p class="note">${esc(ev.venue)}${ev.drive ? ` · ${esc(ev.drive)}` : ""}</p>
        ${ev.price ? `<p>Tickets: <b>${esc(ev.price)}</b></p>` : ""}
        ${ev.note ? `<p class="note">${esc(ev.note)}</p>` : ""}
      </div>
      <div class="row-actions">${mapsBtn(ev.venue)}</div>
    </article>`).join("")}
    <p class="note mt6-10">Ticket prices are aggregator prices; check the seller again before buying.</p>
    ${sectionHead("Breweries & rooftops")}
    ${(fri.places || []).map(placeCard).join("")}
    ${sectionHead(sat.title || "Morning plans")}
    ${planCard(sat.plan)}
    ${sectionHead("Morning sights")}
    ${(sat.places || []).map(placeCard).join("")}
    ${sat.notes?.length ? `${sectionHead("Notes")}<article class="card">${noteList(sat.notes)}</article>` : ""}`;
}

/* ---------- Packing (detailed) ---------- */
export function renderPacking(data) {
  const p = data.packing || {};
  const w = data.weather || {};
  return `
    <article class="card">
      <p>${esc(p.intro || "")}</p>
      <p class="note group mt6">Expected weather: ${esc(w.lowF)}–${esc(w.highF)}°F, rain ~${esc(w.rainPct)}%, sunrise ${esc(w.sunrise)}, sunset ${esc(w.sunset)}. ${esc(w.wind || "")}</p>
      ${noteList(w.notes)}
    </article>
    ${sectionHead("Worn on the flight")}
    <article class="card"><ul class="check-list">${(p.worn || []).map((i) => `<li>${esc(i)}</li>`).join("")}</ul></article>
    ${sectionHead("In the carry-on")}
    <article class="card"><ul class="check-list">
      ${(p.carryOn || []).map((i) => `<li><b>${esc(i.item)}</b> · ${esc(i.qty)}${i.note ? ` <span class="note">(${esc(i.note)})</span>` : ""}</li>`).join("")}
    </ul></article>
    ${sectionHead("Backpack (personal item)")}
    <article class="card"><ul class="check-list">
      ${(p.backpack || []).map((i) => `<li><b>${esc(i.item)}</b>${i.note ? ` <span class="note">(${esc(i.note)})</span>` : ""}</li>`).join("")}
    </ul></article>
    ${p.notes?.length ? `${sectionHead("Layering & notes")}<article class="card">${noteList(p.notes)}</article>` : ""}`;
}

export const TITLES = {
  home: ["Overview", "Itinerary, flights, stay, food, fun"],
  flights: ["Flights", "Confirmation, times, baggage"],
  stay: ["Stay", "Hotel, venue, drive times"],
  food: ["Food", "BBQ, coffee, boba, dessert"],
  fun: ["Explore", "Evening + morning plans"],
  packing: ["Packing", "Clothes, cameras, weather"],
};
export function renderAll(data, now = new Date()) {
  return {
    home: renderHome(data, now),
    flights: renderFlights(data),
    stay: renderStay(data),
    food: renderFood(data),
    fun: renderFun(data),
    packing: renderPacking(data),
  };
}
