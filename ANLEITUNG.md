# Einrichtung

## 1. App veröffentlichen (einmal)
Im Repository **Settings → Pages**, bei „Branch“ **main** und **/ (root)** wählen, **Save**.
Nach ein bis zwei Minuten läuft die App unter <https://frankemichael1989.github.io/Gesundheitsakte/>.

## 2. Google verbinden (einmal)
1. <https://console.cloud.google.com> → neues Projekt **Gesundheitsakte**.
2. *APIs und Dienste → Bibliothek* → **Google Drive API** aktivieren.
3. *OAuth-Zustimmungsbildschirm*: **Extern**, App-Name `Gesundheitsakte`, deine E-Mail als Kontakt, dann **App veröffentlichen**.
4. *Anmeldedaten → Anmeldedaten erstellen → OAuth-Client-ID → Webanwendung*.
   Autorisierte JavaScript-Quelle: `https://frankemichael1989.github.io`
5. Die Client-ID wird fest in `js/config.js` eingetragen. Bis dahin lässt sie sich in der App unter *Einstellungen* eingeben.

## 3. Auf dem Gerät
Adresse in Chrome öffnen → Menü ⋮ → **App installieren**. Dann *Einstellungen → Mit Google verbinden*.
Beim ersten Mal kann Google warnen, dass die App nicht überprüft ist (*Erweitert → Weiter*).

Zeigt das Feld oben rechts **Bitte anmelden** oder **Noch nicht gesichert**, einmal darauf tippen.

## 4. Angehörige
Jede Person öffnet dieselbe Adresse auf ihrem Gerät, installiert die App und verbindet ihr **eigenes** Google-Konto. So sieht jede Person nur ihre Daten.
Dafür muss die Client-ID fest eingebaut sein (Schritt 2.5), sonst muss sie auf jedem Gerät eingetippt werden.

## 5. Schutz (freiwillig, unter Einstellungen)
- **PIN:** Sichtschutz beim Öffnen. Vergessen: mit Google neu anmelden.
- **Verschlüsselung:** eigenes Passwort, auch für Drive. Den Wiederherstellungsschlüssel aufschreiben. Sind beide weg, sind die Daten verloren. Vorher alle Geräte abgleichen.
- **Notfallinfos ohne PIN/Passwort:** legt eine lesbare Kopie auf dem Gerät ab.

## 6. Medikationsplan einlesen
*Akte → Medikationsplan → Arztplan einlesen*. Erst wird der quadratische Strichcode gelesen, sonst „Text aus dem Foto lesen“. Jede Zeile vor dem Übernehmen mit dem Ausdruck vergleichen.
Die Texterkennung lädt beim ersten Mal etwa 5 MB; danach geht sie auch offline.

