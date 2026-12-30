# Gesundheitsakte

Verlauf von Erkrankungen und die eigene Gesundheitsakte: Tageseinträge, Arztbriefe, Medikationsplan, Allergien, Termine, Notfallansicht, Arztbericht als PDF und Excel. Installierbare Web-App; die Daten liegen im eigenen Google Drive, hier liegt nur der Code.

- Einrichtung: [ANLEITUNG.md](ANLEITUNG.md)
- Konzept: [docs/superpowers/specs](docs/superpowers/specs/2026-12-30-gesundheitsakte-design.md)

Die App stellt keine Diagnose und berechnet keine Dosis. Die Vorlagen sind nicht medizinisch geprüft.

## Noch nicht an echten Geräten geprüft
Google-Anmeldung, Kamera, Lesen des Strichcodes auf einem echten Medikationsplan (nach KBV-Spezifikation 2.8 gebaut; Einheitencodes werden nicht übersetzt) und Texterkennung von echten Ausdrucken.

## Für Änderungen am Code
- `npm test` prüft die Logik, `node tests/e2e.mjs` die Oberfläche (braucht Playwright).
- Nach jeder Änderung an App-Dateien in `sw.js` die Zahl bei `gesundheitsakte-v…` erhöhen.
- `vendor/` enthält pdf-lib (MIT) sowie tesseract.js, tesseract.js-core und deutsche Sprachdaten (Apache-2.0).
