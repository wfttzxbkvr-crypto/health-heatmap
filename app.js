"use strict";

const PRIORITIES = [
  { key: "entzuendung", label: "🌿 Antientzündlichkeit", question: "Wirkt die Mahlzeit eher entzündungshemmend (Gemüse, Beeren, Fettfisch, Olivenöl, Kurkuma, Ingwer, Nüsse) statt entzündungsfördernd (Zucker, Weißmehl, Frittiertes, verarbeitetes Fleisch, viel Alkohol)?" },
  { key: "kohlenhydrate", label: "🍞 Wenig Kohlenhydrate", question: "Ist die Mahlzeit arm an starken Kohlenhydraten (Brot, Nudeln, Reis, Kartoffeln, Zucker, Süßes)?" },
  { key: "fette", label: "🥑 Gute Fette", question: "Setzt die Mahlzeit auf einfach- und mehrfach ungesättigte Fette mit gutem Omega-3-zu-Omega-6-Verhältnis (Olivenöl, Rapsöl, Leinöl, Nüsse, Avocado, Fettfisch) statt auf tierische Fette (Butter, Sahne, Speck, Wurst, fettiges Fleisch)?" },
];

const MEAL_TYPES = ["Frühstück", "Mittagessen", "Abendessen", "Snack"];
const STORE_KEY = "healthHeatmap.entries.v1";
const KEY_STORE = "healthHeatmap.apiKey";
const MODEL = "mistral-small-latest";

let entries = loadEntries();
let pending = null;

const $ = (sel) => document.querySelector(sel);

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveEntries() {
  localStorage.setItem(STORE_KEY, JSON.stringify(entries));
}

function apiKey() {
  return localStorage.getItem(KEY_STORE) || "";
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function scoreWord(s) {
  return s === 2 ? "gut" : s === 1 ? "okay" : "schwach";
}

function scorePct(s) {
  return Math.round((s / 2) * 100);
}

function heatColor(pct) {
  if (pct === null) return "#e8ece9";
  const clamped = Math.max(0, Math.min(100, pct));
  const hue = Math.round((clamped / 100) * 120);
  return `hsl(${hue}, 55%, ${72 - clamped * 0.12}%)`;
}

function dayStats(iso) {
  const dayEntries = entries.filter((e) => e.date === iso);
  if (!dayEntries.length) return { pct: null, count: 0, total: 0 };
  const total = dayEntries.reduce((sum, e) => sum + e.total, 0);
  return { pct: Math.round((total / (dayEntries.length * 6)) * 100), count: dayEntries.length, total };
}

function heuristicScore(text) {
  const t = text.toLowerCase();
  const count = (words) => words.filter((w) => t.includes(w)).length;
  const entzuendungGut = ["gemüse", "beere", "blattgrün", "spinat", "brokkoli", "lachs", "makrele", "hering", "sardine", "fettfisch", "olivenöl", "kurkuma", "ingwer", "walnuss", "nuss", "chiasamen", "leinsamen", "leinöl", "avocado", "grüner tee", "beeren", "knoblauch", "zentimeter"];
  const entzuendungSchlecht = ["zucker", "süß", "weißmehl", "weißbrot", "toast", "frittier", "pommes", "chips", "wurst", "salami", "fast food", "fertig", "alkohol", "bier", "cola", "limo", "donut", "kuchen", "speck"];
  const carbWords = ["brot", "brötchen", "nudeln", "pasta", "spaghetti", "reis", "kartoffel", "pommes", "zucker", "süß", "haferflocken", "müsli", "cerealien", "pizza", "kuchen", "keks", "toast", "baguette", "couscous", "bulgur", "quinoa"];
  const fettGut = ["olivenöl", "rapsöl", "leinöl", "leinsamen", "chiasamen", "walnuss", "nuss", "mandel", "avocado", "lachs", "makrele", "hering", "sardine", "fettfisch", "omega-3", "omega 3"];
  const fettSchlecht = ["butter", "sahne", "schmand", "crème", "speck", "schmalz", "salami", "wurst", "fettfleisch", "rippchen", "palmfett", "käse", "mayo", "frittier", "panier"];
  const gutCount = count(entzuendungGut);
  const schlechtCount = count(entzuendungSchlecht);
  const entzuendung = schlechtCount === 0 && gutCount > 0 ? 2 : schlechtCount > gutCount ? 0 : 1;
  const carbs = count(carbWords);
  const kohlenhydrate = carbs === 0 ? 2 : carbs === 1 ? 1 : 0;
  const fettGutCount = count(fettGut);
  const fettSchlechtCount = count(fettSchlecht);
  const fette = fettSchlechtCount === 0 && fettGutCount > 0 ? 2 : fettSchlechtCount > fettGutCount ? 0 : 1;
  return {
    entzuendung,
    kohlenhydrate,
    fette,
    note: "Automatische Regel-Schätzung (kein API-Schlüssel hinterlegt).",
    source: "regel",
  };
}

async function aiScore(text) {
  const key = apiKey();
  if (!key) return heuristicScore(text);
  const system = [
    "Du bewertest Mahlzeiten für einen Nutzer, der gesünder essen will.",
    "Bewerte die beschriebene Mahlzeit für jede Priorität mit einer ganzen Zahl 0 (schlecht), 1 (okay) oder 2 (gut).",
    ...PRIORITIES.map((p) => `- "${p.key}": ${p.question}`),
    'Antworte ausschließlich als JSON-Objekt: {"gemuese": <0-2>, "protein": <0-2>, "zucker": <0-2>, "note": "<max. 1 kurzer Satz auf Deutsch>"}',
  ].join("\n");
  const res = await fetch("https://api.mistral.ai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: text },
      ],
    }),
  });
  if (!res.ok) throw new Error(`API-Fehler ${res.status}`);
  const data = await res.json();
  const parsed = JSON.parse(data.choices[0].message.content);
  const clamp = (v) => Math.max(0, Math.min(2, Number(v) || 0));
  return {
    gemuese: clamp(parsed.gemuese),
    protein: clamp(parsed.protein),
    zucker: clamp(parsed.zucker),
    note: String(parsed.note || "").slice(0, 200),
    source: "ki",
  };
}

function renderBadges(scores) {
  for (const p of PRIORITIES) {
    const el = $(`#badge-${p.key}`);
    const s = scores[p.key];
    el.textContent = `${p.label}: ${scorePct(s)}% (${scoreWord(s)})`;
    el.className = "badge " + (s === 2 ? "good" : s === 1 ? "mid" : "bad");
  }
}

function renderAiStatus() {
  const el = $("#ai-status");
  if (apiKey()) {
    el.textContent = "🤖 KI-Bewertung aktiv";
    el.className = "ai-status ai-on";
  } else {
    el.textContent = "Regel-Modus (kein API-Schlüssel)";
    el.className = "ai-status";
  }
}

function renderCalendar() {
  const root = $("#calendar");
  root.innerHTML = "";
  const dayLabels = document.createElement("div");
  dayLabels.className = "cal-daylabels";
  dayLabels.innerHTML = "<span></span><span>Mo</span><span></span><span>Mi</span><span></span><span>Fr</span><span></span>";
  root.appendChild(dayLabels);

  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const end = new Date(today);
  end.setDate(end.getDate() + (7 - ((end.getDay() + 6) % 7) - 1));
  const weeks = 26;
  let lastMonth = -1;

  for (let w = weeks - 1; w >= 0; w--) {
    const col = document.createElement("div");
    col.className = "cal-col";
    const monthCell = document.createElement("div");
    monthCell.className = "cal-month";
    const first = new Date(end);
    first.setDate(first.getDate() - w * 7 - ((first.getDay() + 6) % 7));
    const m = first.getMonth();
    if (m !== lastMonth) {
      monthCell.textContent = first.toLocaleDateString("de-DE", { month: "short" });
      lastMonth = m;
    }
    col.appendChild(monthCell);
    for (let d = 0; d < 7; d++) {
      const date = new Date(end);
      date.setDate(date.getDate() - w * 7 - d);
      if (date > today) {
        const spacer = document.createElement("div");
        spacer.style.height = "15px";
        col.appendChild(spacer);
        continue;
      }
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      const stats = dayStats(iso);
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cal-cell" + (iso === todayISO() ? " today" : "");
      cell.style.background = heatColor(stats.pct);
      cell.title = `${date.toLocaleDateString("de-DE")} — ${stats.count ? `Ø ${stats.pct}% (${stats.count} Mahlzeit(en))` : "keine Einträge"}`;
      cell.addEventListener("click", () => openDay(iso));
      col.appendChild(cell);
    }
    root.appendChild(col);
  }
}

function weeksAgoISO(n) {
  const d = new Date();
  d.setDate(d.getDate() - n * 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function renderGrid() {
  const root = $("#grid");
  const since = weeksAgoISO(8);
  const scope = entries.filter((e) => e.date >= since);
  const days = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  let html = '<table class="grid-table"><tr><th></th>' + days.map((d) => `<th>${d}</th>`).join("") + "</tr>";
  for (const type of MEAL_TYPES) {
    html += `<tr><th>${type}</th>`;
    for (let dow = 0; dow < 7; dow++) {
      const cellEntries = scope.filter((e) => {
        const date = new Date(e.date + "T12:00:00");
        return e.mealType === type && (date.getDay() + 6) % 7 === dow;
      });
      if (!cellEntries.length) {
        html += '<td class="grid-cell empty">–</td>';
      } else {
        const avg = cellEntries.reduce((s, e) => s + e.total, 0) / cellEntries.length;
        const pct = Math.round((avg / 6) * 100);
        html += `<td class="grid-cell" style="background:${heatColor(pct)}">${avg.toFixed(1)} <small>(${cellEntries.length})</small></td>`;
      }
    }
    html += "</tr>";
  }
  html += "</table>";
  root.innerHTML = html;
}

function renderPriorities() {
  const root = $("#priorities");
  const weeks = 8;
  let html = "";
  for (const p of PRIORITIES) {
    const bars = [];
    for (let w = weeks - 1; w >= 0; w--) {
      const since = weeksAgoISO(w + 1);
      const until = weeksAgoISO(w);
      const scoped = entries.filter((e) => e.date > since && e.date <= until);
      if (scoped.length) {
        const avg = scoped.reduce((s, e) => s + e.scores[p.key], 0) / scoped.length;
        bars.push({ label: w === 0 ? "jetzt" : `-${w}W`, pct: scorePct(avg) });
      } else {
        bars.push({ label: w === 0 ? "jetzt" : `-${w}W`, pct: null });
      }
    }
    const all = entries.map((e) => e.scores[p.key]);
    const overall = all.length ? Math.round((all.reduce((a, b) => a + b, 0) / all.length / 2) * 100) : null;
    html += `<div class="priority-row">
      <div class="priority-head"><span>${p.label}</span><span class="pct">${overall === null ? "keine Daten" : overall + " %"}</span></div>
      <div class="priority-bars">${bars.map((b) => `<div class="pbar"><i style="height:${b.pct === null ? 0 : b.pct}%;background:${heatColor(b.pct)}"></i><span>${b.label}</span></div>`).join("")}</div>
    </div>`;
  }
  if (!entries.length) html = '<p class="priority-empty">Noch keine Einträge — trage oben deine erste Mahlzeit ein.</p>';
  root.innerHTML = html;
}

function renderRecent() {
  const root = $("#recent");
  const sorted = [...entries].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 8);
  if (!sorted.length) {
    root.innerHTML = '<p class="empty-note">Noch keine Einträge.</p>';
    return;
  }
  root.innerHTML = "";
  for (const e of sorted) {
    const row = document.createElement("div");
    row.className = "recent-item";
    const pct = Math.round((e.total / 6) * 100);
    row.innerHTML = `<div><strong>${e.mealType}</strong> — ${e.text.length > 70 ? e.text.slice(0, 70) + "…" : e.text}</div>
      <span class="meta">${e.date.split("-").reverse().join(".")} · <span style="color:${heatColor(pct)};font-weight:700">${pct}%</span></span>
      <button class="del" title="Löschen">🗑</button>`;
    row.querySelector(".del").addEventListener("click", () => {
      entries = entries.filter((x) => x.id !== e.id);
      saveEntries();
      renderAll();
    });
    root.appendChild(row);
  }
}

function openDay(iso) {
  const date = new Date(iso + "T12:00:00");
  $("#day-title").textContent = date.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  const dayEntries = entries.filter((e) => e.date === iso);
  const root = $("#day-entries");
  if (!dayEntries.length) {
    root.innerHTML = '<p class="empty-note">Keine Mahlzeiten an diesem Tag.</p>';
  } else {
    root.innerHTML = "";
    for (const e of dayEntries) {
      const pct = Math.round((e.total / 6) * 100);
      const item = document.createElement("div");
      item.className = "recent-item";
      item.innerHTML = `<div><strong>${e.time} · ${e.mealType}</strong><br>${e.text}</div>
        <span class="meta">${pct}%<br><small>${e.source === "ki" ? "KI" : "Regel"}</small></span>
        <button class="del" title="Löschen">🗑</button>`;
      item.querySelector(".del").addEventListener("click", () => {
        entries = entries.filter((x) => x.id !== e.id);
        saveEntries();
        renderAll();
        openDay(iso);
      });
      root.appendChild(item);
    }
  }
  $("#day-dialog").showModal();
}

function renderAll() {
  renderCalendar();
  renderGrid();
  renderPriorities();
  renderRecent();
  renderAiStatus();
}

document.addEventListener("DOMContentLoaded", () => {
  $("#f-date").value = todayISO();
  $("#f-date").max = todayISO();
  $("#f-time").value = nowTime();

  $("#entry-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const text = $("#f-text").value.trim();
    if (!text) return;
    const btn = $("#btn-rate");
    btn.disabled = true;
    $("#rate-status").textContent = apiKey() ? "KI bewertet …" : "Regeln werten aus …";
    $("#rating-result").classList.add("hidden");
    try {
      const scores = await aiScore(text);
      pending = {
        id: crypto.randomUUID(),
        date: $("#f-date").value,
        time: $("#f-time").value,
        mealType: $("#f-type").value,
        text,
        scores,
        total: PRIORITIES.reduce((sum, p) => sum + scores[p.key], 0),
        source: scores.source,
      };
      renderBadges(scores);
      $("#rating-note").textContent = scores.note;
      $("#rate-status").textContent = "";
      $("#rating-result").classList.remove("hidden");
    } catch (err) {
      $("#rate-status").textContent = "Fehler: " + err.message + " — prüfe den API-Schlüssel.";
    } finally {
      btn.disabled = false;
    }
  });

  $("#btn-save").addEventListener("click", () => {
    if (!pending) return;
    entries.push(pending);
    pending = null;
    saveEntries();
    $("#rating-result").classList.add("hidden");
    $("#entry-form").reset();
    $("#f-date").value = todayISO();
    $("#f-time").value = nowTime();
    renderAll();
  });

  $("#btn-discard").addEventListener("click", () => {
    pending = null;
    $("#rating-result").classList.add("hidden");
    $("#rate-status").textContent = "";
  });

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
      tab.classList.add("active");
      $(`#tab-${tab.dataset.tab}`).classList.remove("hidden");
    });
  });

  $("#btn-settings").addEventListener("click", () => {
    $("#s-apikey").value = apiKey();
    $("#settings-dialog").showModal();
  });
  $("#settings-close").addEventListener("click", () => $("#settings-dialog").close());
  $("#btn-save-key").addEventListener("click", () => {
    const val = $("#s-apikey").value.trim();
    if (val) localStorage.setItem(KEY_STORE, val);
    else localStorage.removeItem(KEY_STORE);
    renderAiStatus();
    $("#settings-dialog").close();
  });
  $("#btn-clear-data").addEventListener("click", () => {
    if (!confirm("Wirklich alle Einträge löschen? Das kann nicht rückgängig gemacht werden.")) return;
    entries = [];
    saveEntries();
    renderAll();
    $("#settings-dialog").close();
  });

  $("#day-close").addEventListener("click", () => $("#day-dialog").close());

  renderAll();
});
