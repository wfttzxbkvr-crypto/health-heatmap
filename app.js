"use strict";

const WEIGHTS = { kh: 25, ballast: 10, fett: 20, mufa: 10, omega: 10, protein: 10, pflanze: 10, upf: 5 };

const PRIORITY_META = [
  { key: "anti", label: "🌿 Antientzündlichkeit" },
  { key: "kh", label: "🍞 Wenig Kohlenhydrate" },
  { key: "fett", label: "🥑 Gute Fette" },
];

const MEAL_TYPES = ["Frühstück", "Mittagessen", "Abendessen", "Snack"];
const STORE_KEY = "healthHeatmap.entries.v3";
const KEY_STORE = "healthHeatmap.apiKey";
const MODEL = "mistral-small-latest";
const CALENDAR_DAYS = 120;

let entries = loadEntries();
let pending = null;

const $ = (sel) => document.querySelector(sel);

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return list.filter((e) => e && e.params && typeof e.score === "number");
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

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function stageColor(score) {
  if (score === null || score === undefined || Number.isNaN(score)) return "#e8ece9";
  if (score < 25) return "#d64545";
  if (score < 45) return "#e67e22";
  if (score < 65) return "#f2c037";
  if (score < 85) return "#7cb342";
  return "#9b6bc3";
}

function stageWord(score) {
  if (score < 25) return "entzündungsfördernd";
  if (score < 45) return "ungünstig";
  if (score < 65) return "mittelmäßig";
  if (score < 85) return "günstig";
  return "optimal";
}

function calcScore(p) {
  const khPart = (clamp(p.kh, 0, 4) / 4) * WEIGHTS.kh;
  const ballPart = (clamp(p.ballast, 0, 4) / 4) * WEIGHTS.ballast;
  const fettPart = (clamp(p.fett, 0, 4) / 4) * WEIGHTS.fett;
  const mufaPart = (clamp(p.mufa, 0, 4) / 4) * WEIGHTS.mufa;
  const omegaPart = ((clamp(p.omega3, 0, 4) / 4) * 0.6 + (clamp(p.omega6, 0, 2) / 2) * 0.4) * WEIGHTS.omega;
  const proteinPart = (clamp(p.protein, 0, 4) / 4) * WEIGHTS.protein;
  const pflPart = (clamp(p.pflanze, 0, 4) / 4) * WEIGHTS.pflanze;
  const upfPart = (clamp(p.upf, 0, 4) / 4) * WEIGHTS.upf;
  return {
    score: Math.round(khPart + ballPart + fettPart + mufaPart + omegaPart + proteinPart + pflPart + upfPart),
    khPct: Math.round((khPart / WEIGHTS.kh) * 100),
    fettPct: Math.round(((fettPart + mufaPart + omegaPart) / (WEIGHTS.fett + WEIGHTS.mufa + WEIGHTS.omega)) * 100),
    antiPct: Math.round(((ballPart + fettPart + mufaPart + omegaPart + proteinPart + pflPart + upfPart) / 75) * 100),
  };
}

const REFINED = ["zucker", "süß", "nougat", "schokolade", "keks", "kuchen", "gebäck", "croissant", "brioche", "toast", "weißbrot", "brötchen", "nutella", "marmelade", "honig", "cola", "limo", "limonade", "saft", "donut", "berliner", "waffel", "pfannkuchen", "crêpe", "crepe", "riegel", "gummibär", "karamell", "muffin", "brownie", "torte", "milchreis", "pudding"];
const STARCH = ["brot", "nudeln", "pasta", "spaghetti", "reis", "kartoffel", "pommes", "müsli", "pizza", "baguette", "couscous", "gnocchi", "knödel", "spätzle", "fladenbrot"];
const WHOLEGOOD = ["vollkorn", "hülsenfrücht", "linsen", "kichererbsen", "bohnen", "quinoa", "haferflocken", "haferbrei", "ballaststoff"];
const FIBER = ["gemüse", "obst", "salat", "beere", "brokkoli", "spinat", "karotte", "möhre", "tomate", "gurke", "paprika", "zucchini", "apfel", "birne", "haferflocken", "haferbrei", "vollkorn", "linsen", "bohnen", "kichererbsen", "hülsenfrücht", "quinoa", "nuss", "mandel", "chiasamen", "leinsamen", "kohl", "rosenkohl", "blumenkohl", "fenchel", "artischocke"];
const MUFA = ["olivenöl", "rapsöl", "avocado", "nuss", "mandel", "erdnuss", "oliven", "haselnuss", "macadamia"];
const SATFAT = ["butter", "sahne", "schmand", "crème", "kaffeesahne", "speck", "schmalz", "salami", "wurst", "käse", "palmfett", "kokosfett", "fettfleisch", "rippchen", "frittier", "panier", "croissant", "gebäck", "nougat"];
const GOODFAT = ["olivenöl", "rapsöl", "leinöl", "leinsamen", "chiasamen", "walnuss", "nuss", "mandel", "avocado", "lachs", "makrele", "hering", "sardine", "fettfisch", "omega-3"];
const OMEGA3SRC = ["lachs", "makrele", "hering", "sardine", "fettfisch", "leinsamen", "leinöl", "chiasamen", "walnuss", "thunfisch"];
const OMEGA6BAD = ["sonnenblumenöl", "distelöl", "maisöl", "frittier", "fastfood", "chips", "mayo", "fertig"];
const PROCMEAT = ["wurst", "salami", "schinken", "speck", "fleischkäse", "hotdog", "nuggets", "leberkäse", "wiener"];
const REDMEAT = ["rind", "schweine", "steak", "hackfleisch", "lamm", "schnitzel"];
const GOODPROT = ["lachs", "makrele", "hering", "sardine", "forelle", "fisch", "tofu", "tempeh", "linsen", "kichererbsen", "bohnen", "hülsenfrücht", "quark", "skyr", "joghurt", "ei", "eier"];
const PLANTS = ["gemüse", "obst", "salat", "beere", "spinat", "brokkoli", "blattgrün", "karotte", "möhre", "tomate", "gurke", "paprika", "zucchini", "apfel", "birne", "orange", "apfelsine", "trauben", "melone", "mango", "avocado", "kurkuma", "ingwer", "knoblauch", "grüner tee", "hülsenfrücht", "linsen", "bohnen", "kichererbsen", "olive", "kohl", "rucola", "feldsalat", "krauter", "kräuter"];
const PROCESSED = ["fertig", "instant", "verarbeitet", "nuggets", "chips", "fastfood", "nougatcreme", "kaffeesahne", "riegel", "konserv", "tütensuppe", "fritz-kola", "sojadrink gesüßt", "creme", "streich"];

function hitsIn(text, words) {
  return words.filter((w) => text.includes(w));
}

function heuristicParams(text) {
  const t = text.toLowerCase();
  const refined = hitsIn(t, REFINED);
  const starch = hitsIn(t, STARCH);
  const whole = hitsIn(t, WHOLEGOOD);
  const fiber = hitsIn(t, FIBER);
  const mufaHits = hitsIn(t, MUFA);
  const sat = hitsIn(t, SATFAT);
  const good = hitsIn(t, GOODFAT);
  const o3hits = hitsIn(t, OMEGA3SRC);
  const o6hits = hitsIn(t, OMEGA6BAD);
  const pm = hitsIn(t, PROCMEAT);
  const rm = hitsIn(t, REDMEAT);
  const gp = hitsIn(t, GOODPROT);
  const pl = hitsIn(t, PLANTS);
  const proc = hitsIn(t, PROCESSED);

  const recognized = refined.length + starch.length + whole.length + fiber.length + mufaHits.length + sat.length + good.length + o3hits.length + o6hits.length + pm.length + rm.length + gp.length + pl.length + proc.length;

  if (!recognized) {
    return {
      kh: 2, ballast: 2, fett: 2, mufa: 2, omega3: 2, omega6: 2, protein: 2, pflanze: 2, upf: 2,
      note: "Regel-Schätzung: wenig erkannt — neutrale Mittelwerte. Für genaue Bewertung API-Schlüssel hinterlegen.",
      source: "regel",
    };
  }

  const kh = clamp(Math.round(2 + whole.length - refined.length - starch.length * 0.5), 0, 4);
  const ballast = clamp(1 + whole.length + fiber.length, 0, 4);
  const fett = clamp(Math.round(2 - sat.length + good.length), 0, 4);
  const mufa = clamp(1 + mufaHits.length, 0, 4);
  const omega3 = clamp(o3hits.length * 2, 0, 4);
  const omega6 = clamp(2 - o6hits.length, 0, 2);
  const protein = clamp(Math.round(2 - pm.length * 1.5 - rm.length * 0.5 + gp.length * 0.5), 0, 4);
  const pflanze = clamp(1 + pl.length, 0, 4);
  const upf = clamp(4 - proc.length, 0, 4);

  const parts = [];
  if (refined.length) parts.push(`raffinierte Kohlenhydrate (${refined.slice(0, 3).join(", ")})`);
  if (starch.length) parts.push(`Stärke-Beilagen (${starch.slice(0, 3).join(", ")})`);
  if (whole.length || fiber.length) parts.push(`Ballaststoffe (${[...new Set([...whole, ...fiber])].slice(0, 3).join(", ")})`);
  else parts.push("keine Ballaststoffquellen erkannt");
  if (sat.length) parts.push(`gesättigte Fette (${sat.slice(0, 3).join(", ")})`);
  if (mufaHits.length) parts.push(`einfach ungesättigte FS (${mufaHits.slice(0, 3).join(", ")})`);
  if (good.length) parts.push(`gute Fette (${good.slice(0, 3).join(", ")})`);
  if (o3hits.length) parts.push(`Omega-3-Quellen (${o3hits.slice(0, 3).join(", ")})`);
  if (pm.length) parts.push(`verarbeitetes Fleisch (${pm.slice(0, 3).join(", ")})`);
  if (proc.length) parts.push(`stark verarbeitet (${proc.slice(0, 3).join(", ")})`);
  if (pl.length) parts.push(`Pflanzenstoffe (${pl.slice(0, 3).join(", ")})`);
  else parts.push("keine Pflanzenstoffe erkannt");

  return {
    kh, ballast, fett, mufa, omega3, omega6, protein, pflanze, upf,
    note: "Regel-Schätzung. " + parts.join("; ") + ".",
    source: "regel",
  };
}

async function aiParams(text) {
  const key = apiKey();
  if (!key) return null;
  const system = [
    "Du bewertest Mahlzeiten für Longevity und Antientzündlichkeit.",
    "Schätze aus der Mahlzeitenbeschreibung diese Parameter als ganze Zahlen:",
    '- "kh" 0-4: Kohlenhydrat-Qualität (0 = viel Zucker/Weißmehl/Gebäck/Süßgetränke, 4 = kaum raffinierte KH oder ballaststoffreich/vollkorn)',
    '- "ballast" 0-4: Ballaststoffgehalt (0 = keine Ballaststoffquellen, 4 = reichlich Gemüse, Hülsenfrüchte, Vollkorn, Nüsse, Beeren)',
    '- "fett" 0-4: Fettqualität — gesättigtes/trans Fett (0 = viel Butter, Sahne, Kaffeesahne, Speck, Gebäck, fettiges Fleisch; 4 = kaum gesättigtes Fett)',
    '- "mufa" 0-4: einfach ungesättigte Fettsäuren (0 = keine Quellen, 4 = reichlich Olivenöl, Rapsöl, Avocado, Nüsse, Mandeln, Oliven)',
    '- "omega3" 0-4: Menge der Omega-3-Quellen (fetter Fisch, Leinsamen, Chia, Walnüsse)? 0 = keine, 2 = eine Quelle/normaler Portion, 4 = mehrere Quellen oder große Portion (z. B. Lachs + Walnüsse)',
    '- "omega6" 0-2: Omega-6-/Frittierlast (Sonnenblumenöl, Maisöl, Frittiertes)? 0 = hoch, 2 = gering',
    '- "protein" 0-4: Proteinquelle (0 = verarbeitetes Fleisch wie Wurst/Salami, 2 = neutral oder keine, 4 = Fisch/Hülsenfrüchte/pflanzlich)',
    '- "pflanze" 0-4: antientzündliche Pflanzenstoffe (Gemüse, Beeren, Kräuter, Polyphenole)? 0 = keine, 4 = reichlich',
    '- "upf" 0-4: Verarbeitungsgrad (0 = stark ultra-verarbeitet, 4 = frisch/unverarbeitet)',
    "Berücksichtige auch typische Portionsgrößen (z. B. 4 Croissants = viel raffinierte KH und gesättigtes Fett).",
    'Antworte ausschließlich als JSON: {"kh":0-4,"ballast":0-4,"fett":0-4,"mufa":0-4,"omega3":0-2,"omega6":0-2,"protein":0-4,"pflanze":0-4,"upf":0-4,"note":"<max. 1 kurzer Satz zu den Haupttreibern>"}',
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
  const c04 = (v) => clamp(Math.round(Number(v) || 0), 0, 4);
  const c02 = (v) => clamp(Math.round(Number(v) || 0), 0, 2);
  return {
    kh: c04(parsed.kh),
    ballast: c04(parsed.ballast),
    fett: c04(parsed.fett),
    mufa: c04(parsed.mufa),
    omega3: c04(parsed.omega3),
    omega6: c02(parsed.omega6),
    protein: c04(parsed.protein),
    pflanze: c04(parsed.pflanze),
    upf: c04(parsed.upf),
    note: String(parsed.note || "").slice(0, 200),
    source: "ki",
  };
}

async function rateMeal(text) {
  if (apiKey()) {
    try {
      return await aiParams(text);
    } catch (err) {
      const fallback = heuristicParams(text);
      fallback.note = `KI nicht verfügbar (${err.message}) — Regel-Schätzung. ` + fallback.note;
      return fallback;
    }
  }
  return heuristicParams(text);
}

function dayStats(iso) {
  const dayEntries = entries.filter((e) => e.date === iso);
  if (!dayEntries.length) return { pct: null, count: 0 };
  const avg = dayEntries.reduce((sum, e) => sum + e.score, 0) / dayEntries.length;
  return { pct: Math.round(avg), count: dayEntries.length };
}

function renderBadges(c) {
  const badges = [
    ["#badge-anti", PRIORITY_META[0].label, c.antiPct],
    ["#badge-kh", PRIORITY_META[1].label, c.khPct],
    ["#badge-fett", PRIORITY_META[2].label, c.fettPct],
  ];
  for (const [sel, label, pct] of badges) {
    const el = $(sel);
    el.textContent = `${label}: ${pct}% (${stageWord(pct)})`;
    el.className = "badge " + (pct >= 65 ? "good" : pct >= 45 ? "mid" : "bad");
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
  const strip = document.createElement("div");
  strip.className = "cal-strip";
  const months = document.createElement("div");
  months.className = "cal-months";
  const CELL = 20;
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  let cur = new Date(today);
  let segMonth = cur.getMonth();
  let segName = cur.toLocaleDateString("de-DE", { month: "long" });
  let segCount = 0;

  const flush = () => {
    if (!segCount) return;
    const label = document.createElement("div");
    label.className = "cal-month-label";
    label.style.width = segCount * CELL + "px";
    label.textContent = segName;
    months.appendChild(label);
  };

  for (let i = 0; i < CALENDAR_DAYS; i++) {
    const date = new Date(cur);
    if (date.getMonth() !== segMonth) {
      flush();
      segMonth = date.getMonth();
      segName = date.toLocaleDateString("de-DE", { month: "long" });
      segCount = 0;
    }
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const stats = dayStats(iso);
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "cal-cell" + (i === 0 ? " today" : "");
    cell.style.background = stageColor(stats.pct);
    cell.title = `${date.toLocaleDateString("de-DE")} — ${stats.count ? `${stats.pct} Punkte (${stageWord(stats.pct)})` : "keine Einträge"}`;
    cell.addEventListener("click", () => openDay(iso));
    strip.appendChild(cell);
    segCount++;
    cur.setDate(cur.getDate() + 1);
  }
  flush();
  root.appendChild(strip);
  root.appendChild(months);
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
        const avg = cellEntries.reduce((s, e) => s + e.score, 0) / cellEntries.length;
        html += `<td class="grid-cell" style="background:${stageColor(avg)}">${Math.round(avg)} <small>(${cellEntries.length})</small></td>`;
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
  for (const p of PRIORITY_META) {
    const bars = [];
    for (let w = weeks - 1; w >= 0; w--) {
      const since = weeksAgoISO(w + 1);
      const until = weeksAgoISO(w);
      const scoped = entries.filter((e) => e.date > since && e.date <= until);
      if (scoped.length) {
        const avg = scoped.reduce((s, e) => s + calcScore(e.params)[p.key + "Pct"], 0) / scoped.length;
        bars.push({ label: w === 0 ? "jetzt" : `-${w}W`, pct: Math.round(avg) });
      } else {
        bars.push({ label: w === 0 ? "jetzt" : `-${w}W`, pct: null });
      }
    }
    const all = entries.map((e) => calcScore(e.params)[p.key + "Pct"]);
    const overall = all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length) : null;
    html += `<div class="priority-row">
      <div class="priority-head"><span>${p.label}</span><span class="pct">${overall === null ? "keine Daten" : overall + " %"}</span></div>
      <div class="priority-bars">${bars.map((b) => `<div class="pbar"><i style="height:${b.pct === null ? 0 : b.pct}%;background:${stageColor(b.pct)}"></i><span>${b.label}</span></div>`).join("")}</div>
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
    row.innerHTML = `<div><strong>${e.mealType}</strong> — ${e.text.length > 70 ? e.text.slice(0, 70) + "…" : e.text}</div>
      <span class="meta">${e.date.split("-").reverse().join(".")} · <span style="color:${stageColor(e.score)};font-weight:700">${e.score}</span></span>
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
      const item = document.createElement("div");
      item.className = "recent-item";
      item.innerHTML = `<div><strong>${e.time} · ${e.mealType}</strong><br>${e.text}</div>
        <span class="meta">${e.score} · ${stageWord(e.score)}<br><small>${e.source === "ki" ? "KI" : "Regel"}</small></span>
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
      const params = await rateMeal(text);
      const c = calcScore(params);
      pending = {
        id: crypto.randomUUID(),
        date: $("#f-date").value,
        time: $("#f-time").value,
        mealType: $("#f-type").value,
        text,
        params,
        score: c.score,
        note: params.note,
        source: params.source,
      };
      renderBadges(c);
      $("#rating-note").textContent = params.note;
      $("#rate-status").textContent = "";
      $("#rating-result").classList.remove("hidden");
    } catch (err) {
      $("#rate-status").textContent = "Fehler: " + err.message;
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
