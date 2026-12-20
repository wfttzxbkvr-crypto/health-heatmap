# 🥗 Ess-Heatmap

Eine übersichtliche Web-App, die dein Essverhalten als Heatmap visualisiert — entlang deiner drei gesundheitlichen Prioritäten:

1. 🌿 **Antientzündlichkeit** — entzündungshemmende Lebensmittel (Gemüse, Beeren, Fettfisch, Olivenöl, Kurkuma, Ingwer, Nüsse) statt entzündungsfördernder (Zucker, Weißmehl, Frittiertes, verarbeitetes Fleisch)
2. 🍞 **Wenig Kohlenhydrate** — arm an Brot, Nudeln, Reis, Kartoffeln und Zucker
3. 🥑 **Gute Fette** — einfach- und mehrfach ungesättigte Fettsäuren mit gutem Omega-3-zu-Omega-6-Verhältnis (Olivenöl, Raps-/Leinöl, Nüsse, Avocado, Fettfisch) statt tierischer Fette (Butter, Sahne, Speck, Wurst)

## So funktioniert's

1. Mahlzeit eintragen: Datum, Uhrzeit, Mahlzeitentyp und eine kurze Beschreibung (z. B. „Lachs mit Brokkoli und Olivenöl").
2. Die App bewertet die Mahlzeit pro Priorität mit 0 (schwach), 1 (okay) oder 2 (gut):
   - **KI-Modus**: mit einem Mistral-API-Schlüssel (in den Einstellungen ⚙️ hinterlegen, kostenlos auf [console.mistral.ai](https://console.mistral.ai)). Der Schlüssel bleibt nur lokal im Browser.
   - **Regel-Modus**: ohne Schlüssel schätzt eine einfache Stichwort-Logik die Bewertungen.
3. Speichern — die Heatmap aktualisiert sich sofort.

## Die drei Ansichten

- **📅 Kalender**: GitHub-Contributions-Stil ab heute — ein Feld pro Tag, Farbe = Ø Tagesbewertung (rot → grün). Klick auf einen Tag zeigt alle Mahlzeiten des Tages.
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
