# App „Gesundheitsakte“ – Konzept (freigegeben)

Stand: 30.12.2026 · Vorschaubilder in docs/vorschau (erfundene Daten; Name dort noch „Verlauf“)

## 1. Zweck

Erkrankungen über die Zeit verfolgen, mit wenigen Tipps pro Tag, und der behandelnden Praxis einen verständlichen Bericht geben. Für dich und Angehörige; jede Person führt nur ihre eigenen Daten.

**Ziele:** schnell eintragen · eigene Gesundheitsakte (Arztbriefe, Medikationsplan, Allergien, Vorerkrankungen) · Notfallansicht · mehrere Erkrankungen nebeneinander · anpassbar · offline nutzbar · Daten im eigenen Google Drive · PDF und Excel für den Arzt.

**Nicht enthalten:** gemeinsame oder geteilte Daten, Eintragen für andere, Geräteanbindung (Sensoren, Messgeräte), Push-Erinnerungen, native App.

**Darf nicht passieren:** Die App stellt keine Diagnose, berechnet keine Dosis (auch kein Insulin) und bewertet keine Therapie. Sie verliert keine Einträge. Sie zeigt nie „gesichert“, wenn etwas noch nicht in Drive liegt.

## 2. Wege, die zur Wahl standen

| Weg | Vorteil | Nachteil |
|---|---|---|
| **A: installierbare Web-App (gewählt)** | ein Link für Handy, Tablet, Laptop; automatische Updates | Abgleich nur bei geöffneter App; ab und zu neu anmelden |
| B: Web-App mit eigenem Server | seltener neu anmelden | mehr Einrichtung, weitere Stelle mit Zugriff |
| C: native Android-App | Abgleich im Hintergrund, echte Erinnerungen | eigene Verteilung, Laptop braucht trotzdem eine zweite Lösung |

A lässt sich später als Android-App verpacken.

## 3. Aufbau

Bereiche: **Heute · Verlauf · Akte · Erkrankungen · Termine · Arztbericht · Einstellungen**, dazu ein roter **Notfall**-Knopf auf der Startseite. Am Laptop alle links; am Handy unten Heute, Verlauf, Akte, Termine und Mehr. Aussehen wie in deinen bisherigen Apps, hell und dunkel.

### 3.1 Startseite mit Kacheln
- Kacheln: je aktive Erkrankung (Status, „Eintragen“, „Beschwerdefrei“, „Wie gestern“), Dein Tag, Nächste Termine, Verlauf (Mini-Diagramm), Medikamente heute, letzter Messwert (z. B. Blutzucker), Fragen für den Arzt, Arztbericht.
- „Anordnen“: ziehen, Größe (klein, breit, groß), ausblenden, hinzufügen.
- **Zwei getrennte Anordnungen:** „Handy/Tablet“ und „Laptop“. Das Gerät wählt automatisch (Touch oder Maus), umstellbar in den Einstellungen. Tablets zeigen dieselbe Reihenfolge mit mehr Spalten.
- Anordnungen werden mit Drive abgeglichen.

### 3.2 Einträge
- **Einmal pro Tag für alle:** Schlaf (Dauer, Qualität), Stress, Stimmung, Bewegung, Wetter, Notiz.
- **Je Erkrankung:** Abfragen laut Vorlage (Abschnitt 5), beliebig oft am Tag, auch nachträglich.
- „Beschwerdefrei“ wird gespeichert und ist etwas anderes als „nicht eingetragen“.
- Private Notizen stehen standardmäßig in keinem Bericht.

### 3.3 Erkrankungen
- Hintergrund: Diagnose, seit wann, behandelnde Praxis, zugehörige Medikamente aus dem Medikationsplan, Therapien, Vorgeschichte, Fragen für den Arzt.
- Vorlage wählen, Abfragen ein- und ausschalten, umsortieren, eigene Abfragen (Skala, Auswahl, Ja/Nein, Zahl mit Einheit, Text, Körperbild, Foto) und eigene Antwortknöpfe. „Eigene Erkrankung“ startet leer.

### 3.4 Arzttermine
- Datum, Uhrzeit, **Fachrichtung**, Arzt/Praxis, Ort, Telefon, zugehörige Erkrankungen, Fragen vorher, Ergebnis nachher.
- Ansicht **nach Datum** oder **nach Fachrichtung**; vergangene Termine bleiben als Historie.
- Fachrichtungen vorgegeben (Hausarzt, Allgemeinmedizin/Innere, Neurologie, Rheumatologie, Diabetologie, Kardiologie, Pneumologie, Gastroenterologie, Dermatologie, Allergologie, Endokrinologie, Orthopädie, Schmerztherapie, Psychiatrie, Psychotherapie, Gynäkologie, Urologie, HNO, Augenheilkunde, Zahnmedizin, Physiotherapie) und eigene.
- Auf der Startseite als Kachel.
- „In Kalender übernehmen“ für die Erinnerung. Der Kalendertitel ist nur „Arzttermin“, ohne Erkrankung.
- Vom Termin direkt zum Arztbericht, mit den zugehörigen Erkrankungen vorausgewählt.

### 3.5 Verlauf und Arztbericht
- 7 Tage, 30 Tage, 3 Monate, 1 Jahr, frei. Einzeln oder im Vergleich, mit unterschiedlichen Farben und Linienarten.
- Hinweise auf Muster nur bei genügend Daten und mit dem Satz „Ein Zusammenhang ist noch keine Ursache“.
- Bericht: Erkrankungen, Zeitraum, Inhalt wählbar. **PDF** und **echte Excel-Datei** (Übersichtsblatt, je Erkrankung ein Blatt, Termine optional). Teilen, speichern, auf Wunsch in Drive ablegen.

### 3.6 Akte: Person, Allergien, Vorerkrankungen
- **Person:** Name, Vorname, Geburtsdatum (Pflicht vor dem ersten Dokument). Freiwillig: Notfallkontakt, Blutgruppe, Implantate, Hausarzt.
- **Allergien** und **Unverträglichkeiten** (Medikamente, Lebensmittel, Sonstiges), je mit Reaktion, Schwere und seit wann.
- **Vorerkrankungen und Operationen:** Bezeichnung, Zeitraum, Fachrichtung, Notiz, Status (aktuell, abgeheilt). Aktiv geführte Erkrankungen erscheinen automatisch mit.
- **Kopfzeile:** Name, Vorname und Geburtsdatum stehen auf **jedem Blatt** jedes PDF und jeder gedruckten Excel-Seite.

### 3.7 Arztbriefe
- Seiten nacheinander fotografieren (drehen, zuschneiden, umsortieren, neu aufnehmen), dann wird **ein Brief = ein PDF**. Vorhandene PDFs lassen sich auch importieren.
- Angaben: Fachrichtung, Briefdatum, Arzt/Praxis, Titel, zugehörige Erkrankung. Sortiert nach Fachrichtung und Datum.
- Die Kopfzeile mit den Personendaten wird über das Foto gesetzt und verdeckt nichts vom Brief.
- **Nie überschrieben:** Jeder Brief ist eine eigene Datei mit eindeutigem Namen. Ein neues Foto ergibt einen neuen Brief. Angaben wie Titel oder Fachrichtung sind korrigierbar, die PDF-Datei bleibt unverändert.
- **Löschen** nur durch die Person selbst, mit Bestätigung, die Titel und Datum nennt. Die Datei landet im Papierkorb von Google Drive (dort etwa 30 Tage wiederherstellbar). Kein Abgleich, Update oder Aufräumen löscht Briefe.
- Löscht jemand eine Datei direkt in Drive, meldet die App das. Ein solches Löschen kann sie nicht verhindern.

### 3.8 Medikationsplan
- Je Medikament: Wirkstoff, Handelsname, Stärke, Form, morgens/mittags/abends/nachts oder freier Text, Einheit, Grund, Hinweise, verordnet von, seit.
- Drei Gruppen: **Dauermedikation**, **Bedarfsmedikation** (Anlass, Einzel- und Tageshöchstdosis), **befristet** (Beginn, Ende). Nach dem Ende wandert ein befristetes Medikament in den Verlauf, ohne gelöscht zu werden. Freiwillig zusätzlich: Haltbarkeit der Packung.
- **Versionen:** Jede Änderung erzeugt einen neuen Stand mit Datum. Der neueste gilt, ältere bleiben unverändert. Eine Verlaufsansicht zeigt je Datum, was neu, geändert oder abgesetzt ist.
- **Einlesen des Arztplans**, in dieser Reihenfolge:
  1. **Strichcode** des bundeseinheitlichen Medikationsplans (das quadratische Muster auf dem Ausdruck) mit der Kamera lesen. Geht offline und ohne fremden Dienst.
  2. Ohne Code: **Texterkennung** vom Foto, am Gerät. Deutlich fehleranfälliger.
  3. Sonst von Hand.
- **Nichts wird ungeprüft übernommen:** Die App zeigt das Gelesene neben dem Foto, markiert Unsicheres und speichert erst nach Bestätigung. Das Foto bleibt beim jeweiligen Stand.
- **PDF „Medikationsplan“** für neue Ärzte: aktueller Stand mit allen drei Gruppen, Allergien und Unverträglichkeiten, Stand-Datum; wahlweise mit Verlauf.

### 3.9 Notfallansicht
- Für den Rettungsdienst, groß und ohne Umwege: Name, Geburtsdatum, Notfallkontakt · Allergien und Unverträglichkeiten · aktueller Medikationsplan · alle Erkrankungen und Vorerkrankungen · **neuester Arztbrief jeder Fachrichtung** (nach Briefdatum). Offline verfügbar, auch als PDF.
- **Ohne PIN erreichbar** ist freiwillig und zunächst aus. Ist es an, liegt eine Kopie dieser Daten unverschlüsselt am Gerät, auch wenn Verschlüsselung aktiv ist.
- **Grenze:** Ist das Android-Gerät selbst gesperrt, kommt niemand an die App. Deshalb zusätzlich eine druckbare Notfallkarte fürs Portemonnaie und der Hinweis, die Notfallinfos auf dem Android-Sperrbildschirm auszufüllen.

## 4. Daten und Sicherheit

- Eigener Drive-Ordner `Gesundheitsakte`: eine Datendatei, Fotos einzeln daneben, Arztbriefe in Unterordnern je Fachrichtung. Die App darf nur selbst erstellte Dateien lesen.
- Offline wird alles am Gerät gespeichert und beim nächsten Öffnen mit Internet hochgeladen, bei offener App sofort, sobald Internet da ist. Die Anzeige nennt den Stand.
- Mehrere Geräte: Einträge werden einzeln zusammengeführt, bei Konflikt gilt die jüngere Änderung, Löschungen bleiben gelöscht.
- **PIN (freiwillig):** Sichtschutz beim Öffnen, keine Verschlüsselung. Vergessen: neu mit Google anmelden.
- **Verschlüsselung (freiwillig):** eigenes Passwort, Daten und Fotos am Gerät und in Drive verschlüsselt. Beim Einschalten ein Wiederherstellungsschlüssel zum Aufschreiben. Sind Passwort und Schlüssel weg, sind die Daten verloren. Exportierte PDF- und Excel-Dateien sind **nicht** verschlüsselt.
- Keine Analyse-Dienste, keine fremden Server; Bibliotheken liegen in der App.
- Neues Google-Projekt „Gesundheitsakte“ mit fest eingebauter Client-ID, „In Produktion“. Angehörige tippen nur „Mit Google verbinden“.
- Neues GitHub-Repository (Code öffentlich, ohne Daten). Zwei-Faktor-Anmeldung empfohlen.

## 5. Vorlagen

Alle Abfragen sind abschaltbar und erweiterbar. 0–10 = Skala.

### Schmerzen und Bewegungsapparat
| Vorlage | Abfragen und Auswahlen |
|---|---|
| Schmerz | Stärke 0–10 · Körperbild · Art (stechend, brennend, pochend, drückend, ziehend, elektrisierend) · Dauer · Auslöser (Bewegung, Belastung, Ruhe, Wetter, Stress) · Linderung (Wärme, Kälte, Ruhe, Bewegung, Medikament) · Einschränkung 0–10 |
| Migräne/Kopfschmerz | Stärke · Seite/Ort · Art · Dauer · Aura (Sehen, Gefühl, Sprache) · Begleitsymptome (Übelkeit, Erbrechen, Licht-, Lärm-, Geruchsempfindlichkeit, Nacken) · Auslöser · Akutmedikament, Wirkung (ja, teilweise, nein) |
| Rheuma | Schmerz · Morgensteifigkeit (min) · druckschmerzhafte und geschwollene Gelenke (Körperbild) · Erschöpfung · Schub · Alltag (Greifen, Anziehen, Treppen) |
| Rücken und Gelenke | Schmerz · Körperbild · Ausstrahlung · Taubheit/Kribbeln · Beweglichkeit 0–10 · Übungen gemacht · Sitzen/Stehen/Heben |

### Seele und Schlaf
| Vorlage | Abfragen und Auswahlen |
|---|---|
| Depression | Stimmung · Antrieb · Freude · Grübeln · Appetit · Aktivitäten · Frühwarnzeichen (selbst festlegen) · wöchentlich PHQ-9 |
| Gefühle | Gefühl (Freude, Trauer, Wut, Angst, Ekel, Scham, Ruhe, Anspannung) · Intensität · Situation · Reaktion · was half |
| Angst und Panik | Anspannung · Attacke (Dauer) · Körperzeichen (Herzrasen, Atemnot, Schwindel, Zittern, Schwitzen) · Auslöser · Vermeidung · Bewältigung · wöchentlich GAD-7 |
| ADHS | Konzentration · Unruhe · Impulsivität · Organisation · Medikament und Einnahmezeit · Wirkdauer · Nebenwirkungen (Appetit, Schlaf, Puls) |
| Schlafstörungen | Zubettzeit · Einschlafdauer · Aufwachen (Anzahl) · Aufstehzeit · Erholung · Tagesmüdigkeit · Koffein, Alkohol, Bildschirm, Mittagsschlaf |

### Stoffwechsel, Herz, Lunge
| Vorlage | Abfragen und Auswahlen |
|---|---|
| Diabetes | Blutzucker (mg/dL oder mmol/L) · Zeitpunkt · KE/BE/g · Basal, Bolus, Tabletten · Unterzucker (Symptome, Gegenmaßnahme) · Ketone · Sport, Krankheit, Alkohol · Fußkontrolle · Gewicht · HbA1c |
| Bluthochdruck | systolisch/diastolisch · Puls · Messzeit, Arm, Ruhe vorher · Beschwerden (Kopfschmerz, Schwindel, Nasenbluten) · Medikament genommen |
| Herzschwäche | Gewicht · Atemnot (Ruhe, Belastung, Liegen) · geschwollene Beine/Bauch · Trinkmenge · Blutdruck, Puls · Belastbarkeit |
| Schilddrüse | Dosis, nüchtern genommen · Müdigkeit, Frieren/Schwitzen, Herzklopfen, Haarausfall, Gewicht · TSH, fT3, fT4 |
| Asthma | Atemnot · Husten · Giemen · Peak-Flow · nächtliches Aufwachen · Bedarfsspray (Hübe) · Auslöser |
| COPD | Atemnot · Husten · Auswurf (Menge, Farbe) · Sauerstoffsättigung · Inhalationen · Gehstrecke · Fieber |
| Allergie | Nase, Augen, Haut, Atmung 0–10 · Auslöser (Pollen, Hausstaub, Tiere, Nahrung, Insekten) · Medikament · Notfallset gebraucht |

### Verdauung, Haut, Unterleib
| Vorlage | Abfragen und Auswahlen |
|---|---|
| Magen-Darm/Reizdarm | Bauchschmerz · Blähungen · Übelkeit · Sodbrennen · Stuhl (Bristol 1–7, Anzahl) · Mahlzeiten · Unverträgliches · Stress |
| Crohn/Colitis | Stühle pro Tag und nachts · Blut, Schleim · Dringlichkeit · Bauchschmerz · Fieber · Gewicht · Schub |
| Blase | Trinkmenge · Toilettengänge · nachts · Harndrang · Harnverlust · Schmerzen · Blut |
| Haut | Juckreiz · Rötung, Trockenheit, Nässen, Schuppung · Körperbild · Pflege/Salbe · Kontakt/Auslöser · Foto |
| Zyklus/Endometriose | Blutung (Stärke) · Zyklustag · Schmerz, Körperbild · Schmerz bei Toilettengang/Verkehr · Übelkeit, Blähbauch · Stimmung · Schmerzmittel |
| Wechseljahre | Hitzewallungen (Anzahl) · Nachtschweiß · Schlaf · Stimmung · Herzklopfen · Trockenheit · Blutung · Hormonpräparat |

### Nervensystem und Sonstiges
| Vorlage | Abfragen und Auswahlen |
|---|---|
| Epilepsie | Anfall (Art, Uhrzeit, Dauer) · Bewusstsein · Verletzung · Auslöser (Schlafmangel, Alkohol, Licht, Stress) · Einnahme vergessen · Notfallmedikament |
| Parkinson | Phasen (gut, schlecht, Überbewegungen) · Zittern, Steifheit, Langsamkeit · Gehen, Stürze · Einnahmezeiten · Schlaf, Stimmung |
| Multiple Sklerose | Schub (neu, verstärkt) · Gehen, Sehen, Gefühl, Kraft, Blase · Erschöpfung · Wärmeempfindlichkeit · Therapie, Nebenwirkungen |
| Schwindel und Tinnitus | Art (Dreh-, Schwank-, Benommenheit) · Stärke · Dauer · Ohrgeräusch (Seite, Lautstärke, Belastung) · Hörminderung · Auslöser |
| Erschöpfung/Long Covid | Energie · Belastung (körperlich, geistig) · Verschlechterung 6–48 h später (PEM) · Konzentration · Kreislauf · Ruhepausen |
| Nach OP/Therapie-Nebenwirkungen | Temperatur · Wunde (Rötung, Schwellung, Sekret, Foto) · Schmerz · Übelkeit, Appetit · Mobilität |
| Akuter Infekt | Fieber · Husten, Schnupfen, Hals, Gliederschmerzen, Durchfall · Trinkmenge · Medikamente |
| Eigene Erkrankung | frei |

## 6. Hinweise in der App

Die Schwellen sind Startwerte, pro Person änderbar und mit der Praxis abzustimmen.

| Anlass | Hinweis |
|---|---|
| Schmerzmittel an 15 oder Triptane an 10 Tagen im Monat | mit dem Arzt besprechen (Kopfschmerz durch Übergebrauch) |
| Blutzucker unter 70 mg/dL (Ziel 70–180) | Unterzucker markieren, an schnelle Kohlenhydrate erinnern |
| Gewicht +2 kg in 3 Tagen (Herzschwäche) | Praxis anrufen |
| Blutdruck ab 135/85 | im Verlauf markieren |
| Peak-Flow unter 80 % / 50 % des Bestwerts | gelb / rot |
| Gedanken an Selbstverletzung (PHQ-9, Frage 9) | Hilfe anzeigen: 112, Telefonseelsorge 0800 111 0 111 |
| Anfall länger als 5 Minuten | 112 |

## 7. Bauabschnitte

1. Grundgerüst, Kacheln, Einträge, Vorlagen, Personendaten, Offline und Drive
2. Akte: Allergien, Vorerkrankungen, Arztbriefe, Medikationsplan mit Versionen, Notfallansicht
3. Verlauf, PDF und Excel, Termine
4. Strichcode und Texterkennung, PIN, Verschlüsselung, Fotos, Körperbild, Einrichtung für Angehörige

Jeder Abschnitt wird mit automatischen Tests und Bildschirmprüfung für Handy, Tablet und Laptop abgeschlossen. Die echte Google-Anmeldung kann nur mit deinem Konto geprüft werden.

## 8. Von mir festgelegt (bitte prüfen)

- „Gefühle“ und „Angst“, „Asthma“, „COPD“ und „Allergie“ sowie „Zyklus“ und „Wechseljahre“ sind getrennte Vorlagen.
- Tablet nutzt die Handy-Anordnung mit mehr Spalten.
- Verschlüsselung bekommt einen Wiederherstellungsschlüssel.
- Eigenes Google-Projekt und Repository, getrennt von deinen anderen Apps.
- Die Vorlagen sind nur zum Teil durch die Recherche belegt, der Rest stammt aus meinem Fachwissen und ist nicht medizinisch geprüft. Lass die für euch wichtigen von der Praxis ansehen.
- Die Details zum Strichcode des Medikationsplans sind **nicht nachgeprüft** (die Spezifikation der KBV war von hier nicht erreichbar). Manche Pläne enthalten nach meinem Wissen je Medikament nur die Pharmazentralnummer ohne Namen. Dann ergänzt man den Namen einmal selbst, und die App merkt ihn sich. Das wird mit einem echten Plan getestet.
- Nachtrag: Der Strichcode-Leser wurde danach gegen die KBV-Spezifikation BMP 2.8 abgeglichen. Die Schlüsseltabellen für Einheiten und Formen liegen nicht vor.
- „Ablaufdatum“ habe ich als Ende der Einnahme verstanden.
- Verschlüsselte Arztbriefe lassen sich nicht direkt in Google Drive öffnen, nur in der App.
