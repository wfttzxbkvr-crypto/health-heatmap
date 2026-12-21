# 🥗 Ess-Heatmap

Eine übersichtliche Web-App, die dein Essverhalten als Heatmap visualisiert — entlang deiner drei gesundheitlichen Prioritäten:

1. 🌿 **Antientzündlichkeit** — entzündungshemmende Lebensmittel (Gemüse, Beeren, Fettfisch, Olivenöl, Kurkuma, Ingwer, Nüsse) statt entzündungsfördernder (Zucker, Weißmehl, Frittiertes, verarbeitetes Fleisch)
2. 🍞 **Wenig Kohlenhydrate** — arm an Brot, Nudeln, Reis, Kartoffeln und Zucker
3. 🥑 **Gute Fette** — einfach- und mehrfach ungesättigte Fettsäuren mit gutem Omega-3-zu-Omega-6-Verhältnis (Olivenöl, Raps-/Leinöl, Nüsse, Avocado, Fettfisch) statt tierischer Fette (Butter, Sahne, Speck, Wurst)

## So funktioniert's

1. Mahlzeit eintragen: Datum, Uhrzeit, Mahlzeitentyp und eine kurze Beschreibung (z. B. „Lachs mit Brokkoli und Olivenöl").
2. Die App schätzt aus der Beschreibung **8 Parameter** (jeweils 0–4, Omega-Werte 0–2) und berechnet daraus mit einer festen Formel die **Punktzahl 0–100**:
   - 🍞 **Kohlenhydrat-Qualität** (25 %) — raffinierte KH vs. ballaststoffreich
   - 🌾 **Ballaststoffe** (10 %)
   - 🧈 **Gesättigte/trans Fette** (20 %) — Abzug für Butter, Sahne, Kaffeesahne, Speck, Gebäck
   - 🫒 **Einfach ungesättigte FS** (10 %) — Olivenöl, Rapsöl, Avocado, Nüsse
   - 🐟 **Omega-3 : Omega-6-Verhältnis** (10 %)
   - 🍳 **Protein-Quelle** (10 %) — verarbeitetes Fleisch = Abzug, Fisch/pflanzlich = Plus
   - 🌿 **Antientzündliche Pflanzenstoffe** (10 %)
   - 🏭 **Ultra-Verarbeitung** (5 %)
3. Erkenntnis-Modi: **KI** (Mistral-API-Schlüssel, in ⚙️ hinterlegt, bleibt nur lokal im Browser) oder **Regel-Logik** (Stichworte, Fallback) — die Formel rechnet in beiden Fällen identisch. Unbekannte Mahlzeiten erhalten neutrale Werte statt eines Bonus.
4. Farbstufen: 🔴 0–24 entzündungsfördernd · 🟠 25–44 · 🟡 45–64 · 🟢 65–84 · 🟣 85–100 optimal (fliederfarben — hebt echte Longevity-Mahlzeiten hervor, z. B. mit reichlich Omega-3).

## Die drei Ansichten

- **📅 Kalender**: waagerechte Zeile ab heute — ein Feld pro Tag, Farbe = Tagesbewertung (0–100). Klick auf einen Tag zeigt alle Mahlzeiten des Tages.
- **🍱 Mahlzeiten-Raster**: Zeilen = Frühstück/Mittag/Abend/Snack, Spalten = Wochentage — zeigt auf einen Blick, wo es hakt (letzte 8 Wochen).
- **🎯 Prioritäten**: Wochenbalken je Priorität (letzte 8 Wochen) plus Gesamtprozent.

Alle Daten liegen ausschließlich lokal in deinem Browser (localStorage) — nichts verlässt dein Gerät, außer dem Mahlzeiten-Text, der im KI-Modus zur Bewertung an die Mistral-API geschickt wird.

## Starten

Einfach `index.html` im Browser öffnen — mehr braucht es nicht. Oder GitHub Pages aktivieren (Settings → Pages → Branch `main`), dann ist die App unter `https://<user>.github.io/<repo>/` erreichbar.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Oberfläche |
| `styles.css` | Design |
| `app.js` | Logik: Bewertung (KI + Regel-Fallback), Heatmaps, Speicherung |
