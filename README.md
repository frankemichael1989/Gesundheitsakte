# Gesundheitsakte

Verlauf von Erkrankungen festhalten. Installierbare Web-App; die Daten liegen im eigenen Google Drive, hier liegt nur der Code.

- Einrichtung: [ANLEITUNG.md](ANLEITUNG.md)
- Konzept: [docs/superpowers/specs](docs/superpowers/specs/2026-12-30-gesundheitsakte-design.md)

Die App stellt keine Diagnose und berechnet keine Dosis.

## Für Änderungen am Code
- `npm test` prüft die Logik, `node tests/e2e.mjs` die Oberfläche (braucht Playwright).
- Nach jeder Änderung an App-Dateien in `sw.js` die Zahl bei `gesundheitsakte-v1` erhöhen.
