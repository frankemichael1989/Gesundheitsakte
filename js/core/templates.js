// Vorlagen laut Konzept Abschnitt 5. Jede Person kann Felder ab- und dazuschalten.
import { uid } from './model.js';

const S = (key, label, extra) => ({ key, label, type: 'scale', ...extra });
const C = (key, label, options) => ({ key, label, type: 'choice', options: options.split('|') });
const M = (key, label, options) => ({ key, label, type: 'multi', options: options.split('|') });
const Y = (key, label) => ({ key, label, type: 'yesno' });
const N = (key, label, unit, extra) => ({ key, label, type: 'number', unit, ...extra });
const T = (key, label) => ({ key, label, type: 'text' });
const P = (key, label) => ({ key, label, type: 'photo' });
const main = f => ({ ...f, main: true }); // dieser Wert steht auf der Kachel und später im Verlauf

export const BODY = 'Kopf|Nacken|Schulter links|Schulter rechts|Arm links|Arm rechts|Hand links|Hand rechts|Brust|Bauch|oberer Rücken|unterer Rücken|Hüfte links|Hüfte rechts|Knie links|Knie rechts|Fuß links|Fuß rechts';
const JOINTS = 'Finger links|Finger rechts|Handgelenk links|Handgelenk rechts|Ellenbogen links|Ellenbogen rechts|Schulter links|Schulter rechts|Knie links|Knie rechts|Sprunggelenk links|Sprunggelenk rechts|Zehen links|Zehen rechts';
const body = M('body', 'Wo? (Körperregion)', BODY);
const pain = main(S('pain', 'Schmerzstärke'));
const acute = M('acute', 'Akutmedikament heute', 'Schmerzmittel|Triptan|anderes');

const quiz = (key, label, questions) => ({ key, label, type: 'quiz', questions, options: ['Überhaupt nicht', 'An einzelnen Tagen', 'An mehr als der Hälfte der Tage', 'Beinahe jeden Tag'] });
const PHQ9 = quiz('phq9', 'PHQ-9 (letzte 2 Wochen, wöchentlich)', [
  'Wenig Interesse oder Freude an Ihren Tätigkeiten', 'Niedergeschlagenheit, Schwermut oder Hoffnungslosigkeit',
  'Schwierigkeiten ein- oder durchzuschlafen, oder vermehrter Schlaf', 'Müdigkeit oder Gefühl, keine Energie zu haben',
  'Verminderter Appetit oder übermäßiges Bedürfnis zu essen', 'Schlechte Meinung von sich selbst; Gefühl, ein Versager zu sein oder die Familie enttäuscht zu haben',
  'Schwierigkeiten, sich zu konzentrieren, z. B. beim Zeitunglesen oder Fernsehen', 'Bewegungen oder Sprache so verlangsamt, dass es anderen auffällt, oder im Gegenteil zappelig und ruhelos',
  'Gedanken, dass Sie lieber tot wären oder sich Leid zufügen möchten']);
const GAD7 = quiz('gad7', 'GAD-7 (letzte 2 Wochen, wöchentlich)', [
  'Nervosität, Ängstlichkeit oder Anspannung', 'Nicht in der Lage sein, Sorgen zu stoppen oder zu kontrollieren', 'Übermäßige Sorgen über verschiedene Dinge',
  'Schwierigkeiten zu entspannen', 'Rastlosigkeit, sodass Stillsitzen schwerfällt', 'Schnelle Verärgerung oder Gereiztheit', 'Angst, als würde etwas Schlimmes passieren']);

const G1 = 'Schmerzen und Bewegungsapparat', G2 = 'Seele und Schlaf', G3 = 'Stoffwechsel, Herz, Lunge', G4 = 'Verdauung, Haut, Unterleib', G5 = 'Nervensystem und Sonstiges';
const tpl = (id, name, group, ...fields) => ({ id, name, group, fields });

export const TEMPLATES = [
  tpl('schmerz', 'Schmerz', G1, pain, body, M('kind', 'Art', 'stechend|brennend|pochend|drückend|ziehend|elektrisierend'), C('duration', 'Dauer', 'Minuten|Stunden|den ganzen Tag'),
    M('trigger', 'Auslöser', 'Bewegung|Belastung|Ruhe|Wetter|Stress'), M('relief', 'Linderung', 'Wärme|Kälte|Ruhe|Bewegung|Medikament'), S('limit', 'Einschränkung im Alltag'), acute),
  tpl('migraene', 'Migräne / Kopfschmerz', G1, pain, M('side', 'Seite / Ort', 'links|rechts|Stirn|Schläfe|Hinterkopf|Nacken'), M('kind', 'Art', 'pochend|drückend|stechend'),
    N('hours', 'Dauer', 'Stunden'), M('aura', 'Aura', 'Sehen|Gefühl|Sprache'), M('symptoms', 'Begleitsymptome', 'Übelkeit|Erbrechen|Lichtscheu|Lärmscheu|Geruchsscheu|Nackenschmerz'),
    M('trigger', 'Mögliche Auslöser', 'Stress|Wetter|Schlafmangel|Bildschirm|Alkohol|Zyklus'), acute, C('effect', 'Hat es geholfen?', 'ja|teilweise|nein')),
  tpl('rheuma', 'Rheuma', G1, pain, N('stiffness', 'Morgensteifigkeit', 'Minuten'), M('tender', 'Druckschmerzhafte Gelenke', JOINTS), M('swollen', 'Geschwollene Gelenke', JOINTS),
    S('fatigue', 'Erschöpfung'), Y('flare', 'Schub'), M('daily', 'Schwer gefallen', 'Greifen|Anziehen|Treppen|Gehen|Aufstehen'), acute),
  tpl('ruecken', 'Rücken und Gelenke', G1, pain, body, Y('radiating', 'Ausstrahlung'), M('numb', 'Taubheit / Kribbeln', 'Arm links|Arm rechts|Bein links|Bein rechts'),
    S('mobility', 'Beweglichkeit'), Y('exercises', 'Übungen gemacht'), M('load', 'Belastung', 'Sitzen|Stehen|Heben'), acute),

  tpl('depression', 'Depression', G2, main(S('low', 'Niedergeschlagenheit')), S('drive', 'Antrieb'), S('joy', 'Freude'), S('brooding', 'Grübeln'), C('appetite', 'Appetit', 'weniger|normal|mehr'),
    M('activities', 'Aktivitäten', 'draußen|Bewegung|Kontakte|Hobby|Haushalt|Arbeit'), M('warning', 'Frühwarnzeichen', 'Rückzug|schlechter Schlaf|Gereiztheit|Antriebslosigkeit'), PHQ9),
  tpl('gefuehle', 'Gefühle', G2, M('feeling', 'Gefühl', 'Freude|Trauer|Wut|Angst|Ekel|Scham|Ruhe|Anspannung'), main(S('intensity', 'Intensität')), T('situation', 'Situation'), T('reaction', 'Reaktion'), T('helped', 'Was hat geholfen?')),
  tpl('angst', 'Angst und Panik', G2, main(S('tension', 'Anspannung')), Y('attack', 'Panikattacke'), N('attackMin', 'Dauer der Attacke', 'Minuten'), M('body_signs', 'Körperzeichen', 'Herzrasen|Atemnot|Schwindel|Zittern|Schwitzen'),
    T('trigger', 'Auslöser'), Y('avoided', 'Etwas vermieden'), M('coping', 'Bewältigung', 'Atmen|Ablenkung|Gespräch|Bewegung|Medikament'), GAD7),
  tpl('adhs', 'ADHS', G2, main(S('concentration', 'Konzentrationsprobleme')), S('restless', 'Unruhe'), S('impulsive', 'Impulsivität'), S('organising', 'Organisationsprobleme'), T('intake', 'Medikament und Einnahmezeit'),
    N('effectHours', 'Wirkdauer', 'Stunden'), M('side_effects', 'Nebenwirkungen', 'wenig Appetit|schlechter Schlaf|schneller Puls|Kopfschmerz')),
  tpl('schlaf', 'Schlafstörungen', G2, T('bedtime', 'Zubettgehzeit'), N('latency', 'Einschlafdauer', 'Minuten'), N('wakes', 'Aufwachen', 'Mal'), T('riseTime', 'Aufstehzeit'), S('rest', 'Erholung'),
    main(S('sleepiness', 'Tagesmüdigkeit')), M('factors', 'Davor / tagsüber', 'Koffein|Alkohol|Bildschirm|Mittagsschlaf')),

  tpl('diabetes', 'Diabetes', G3, main(N('glucose', 'Blutzucker', 'glucose')), C('when', 'Wann?', 'nüchtern|vor dem Essen|nach dem Essen|Nacht'), N('carbs', 'Kohlenhydrate', 'KE/BE'), N('carbsG', 'Kohlenhydrate', 'g'),
    N('basal', 'Basal-Insulin', 'IE'), N('bolus', 'Bolus-Insulin', 'IE'), Y('tablets', 'Tabletten genommen'), M('hypo', 'Unterzucker: Zeichen', 'Zittern|Schwitzen|Heißhunger|Verwirrtheit|Herzklopfen'),
    T('hypoAction', 'Gegenmaßnahme'), N('ketones', 'Ketone', 'mmol/L'), M('special', 'Besonderes', 'Sport|krank|Alkohol'), C('feet', 'Fußkontrolle', 'unauffällig|auffällig'), N('weight', 'Gewicht', 'kg'), N('hba1c', 'HbA1c (Labor)', '%')),
  tpl('blutdruck', 'Bluthochdruck', G3, main(N('sys', 'Oberer Wert (systolisch)', 'mmHg')), N('dia', 'Unterer Wert (diastolisch)', 'mmHg'), N('pulse', 'Puls', 'pro Min.'), C('arm', 'Arm', 'links|rechts'),
    Y('rested', '5 Minuten Ruhe vorher'), M('symptoms', 'Beschwerden', 'Kopfschmerz|Schwindel|Nasenbluten'), Y('tablets', 'Medikament genommen')),
  tpl('herz', 'Herzschwäche', G3, main(N('weightDaily', 'Gewicht (morgens)', 'kg')), M('breath', 'Atemnot', 'in Ruhe|bei Belastung|im Liegen'), M('swelling', 'Geschwollen', 'Beine|Bauch'),
    N('drink', 'Trinkmenge', 'ml'), N('sys', 'Blutdruck oben', 'mmHg'), N('dia', 'Blutdruck unten', 'mmHg'), N('pulse', 'Puls', 'pro Min.'), S('capacity', 'Belastbarkeit')),
  tpl('schilddruese', 'Schilddrüse', G3, Y('dose', 'Tablette nüchtern genommen'), main(S('tired', 'Müdigkeit')), M('symptoms', 'Beschwerden', 'Frieren|Schwitzen|Herzklopfen|Haarausfall|Gewichtszunahme|Gewichtsabnahme'),
    N('tsh', 'TSH', 'mU/L'), N('ft3', 'fT3', ''), N('ft4', 'fT4', '')),
  tpl('asthma', 'Asthma', G3, main(S('dyspnea', 'Atemnot')), S('cough', 'Husten'), Y('wheeze', 'Giemen / Pfeifen'), N('peak', 'Peak-Flow', 'L/min'), Y('night', 'Nachts aufgewacht'), N('puffs', 'Bedarfsspray', 'Hübe'),
    M('trigger', 'Auslöser', 'Pollen|Kälte|Anstrengung|Infekt|Rauch|Tiere|Staub')),
  tpl('copd', 'COPD', G3, main(S('dyspnea', 'Atemnot')), S('cough', 'Husten'), C('sputum', 'Auswurf', 'keiner|wenig|viel'), C('sputumColor', 'Farbe', 'klar|weiß|gelb|grün|blutig'), N('spo2', 'Sauerstoffsättigung', '%'),
    Y('inhaled', 'Inhaliert wie verordnet'), N('walk', 'Gehstrecke', 'Meter'), N('temp', 'Temperatur', '°C')),
  tpl('allergie', 'Allergie', G3, main(S('nose', 'Nase')), S('eyes', 'Augen'), S('skin', 'Haut'), S('lungs', 'Atmung'), M('trigger', 'Auslöser', 'Pollen|Hausstaub|Tiere|Nahrung|Insekten|Medikament'),
    T('med', 'Medikament'), Y('emergencyKit', 'Notfallset gebraucht')),

  tpl('magendarm', 'Magen-Darm / Reizdarm', G4, main(S('belly', 'Bauchschmerz')), S('bloating', 'Blähungen'), S('nausea', 'Übelkeit'), S('heartburn', 'Sodbrennen'), C('bristol', 'Stuhlform (Bristol)', '1|2|3|4|5|6|7'),
    N('stools', 'Stuhlgänge', 'Mal'), T('meals', 'Mahlzeiten'), T('intolerant', 'Schlecht vertragen'), S('stress', 'Stress')),
  tpl('crohn', 'Morbus Crohn / Colitis', G4, main(N('stoolsDay', 'Stühle am Tag', 'Mal')), N('stoolsNight', 'Stühle in der Nacht', 'Mal'), M('blood', 'Beimengung', 'Blut|Schleim'), Y('urgency', 'Starker Drang'),
    S('belly', 'Bauchschmerz'), N('temp', 'Temperatur', '°C'), N('weight', 'Gewicht', 'kg'), Y('flare', 'Schub')),
  tpl('blase', 'Blase', G4, N('drink', 'Trinkmenge', 'ml'), main(N('voids', 'Toilettengänge', 'Mal')), N('voidsNight', 'davon nachts', 'Mal'), S('urge', 'Harndrang'), C('leak', 'Harnverlust', 'nein|Tropfen|viel'), S('pain', 'Schmerzen'), Y('bloodUrine', 'Blut im Urin')),
  tpl('haut', 'Haut', G4, main(S('itch', 'Juckreiz')), M('skinSigns', 'Hautbild', 'Rötung|Trockenheit|Nässen|Schuppung|Bläschen'), body, T('care', 'Pflege / Salbe'), T('trigger', 'Kontakt / Auslöser'), P('photo', 'Foto der Haut')),
  tpl('zyklus', 'Zyklus / Endometriose', G4, C('bleeding', 'Blutung', 'keine|Schmierblutung|leicht|mittel|stark'), N('cycleDay', 'Zyklustag', ''), pain, body, M('painWhen', 'Schmerz bei', 'Stuhlgang|Wasserlassen|Verkehr'),
    M('symptoms', 'Beschwerden', 'Übelkeit|Blähbauch|Brustspannen|Müdigkeit'), S('mood', 'Stimmungstief'), acute),
  tpl('wechseljahre', 'Wechseljahre', G4, main(N('flashes', 'Hitzewallungen', 'Mal')), Y('nightSweat', 'Nachtschweiß'), S('sleepProblems', 'Schlafprobleme'), S('mood', 'Stimmungstief'), Y('palpitations', 'Herzklopfen'), Y('dryness', 'Trockenheit'), Y('bleeding', 'Blutung'), T('hormone', 'Hormonpräparat')),

  tpl('epilepsie', 'Epilepsie', G5, main(N('seizures', 'Anfälle', 'Mal')), T('seizureKind', 'Art des Anfalls'), N('seizureMin', 'Dauer (längster)', 'Minuten'), C('conscious', 'Bewusstsein', 'erhalten|eingeschränkt|verloren'), Y('injury', 'Verletzung'),
    M('trigger', 'Auslöser', 'Schlafmangel|Alkohol|Licht|Stress'), Y('missed', 'Einnahme vergessen'), Y('rescueMed', 'Notfallmedikament')),
  tpl('parkinson', 'Parkinson', G5, C('phase', 'Phase', 'gut|schlecht|Überbewegungen'), main(S('tremor', 'Zittern')), S('rigidity', 'Steifheit'), S('slowness', 'Langsamkeit'), M('gait', 'Gehen', 'Blockaden|Sturz'), T('intake', 'Einnahmezeiten'), S('sleepProblems', 'Schlafprobleme'), S('mood', 'Stimmungstief')),
  tpl('ms', 'Multiple Sklerose', G5, C('relapse', 'Schub', 'nein|neue Zeichen|verstärkte Zeichen'), M('affected', 'Betroffen', 'Gehen|Sehen|Gefühl|Kraft|Blase'), main(S('fatigue', 'Erschöpfung')), Y('heat', 'Wärmeempfindlich'), T('therapy', 'Therapie'), T('side_effects', 'Nebenwirkungen')),
  tpl('schwindel', 'Schwindel und Tinnitus', G5, C('vertigo', 'Schwindelart', 'kein|Drehschwindel|Schwankschwindel|Benommenheit'), main(S('strength', 'Stärke')), C('duration', 'Dauer', 'Sekunden|Minuten|Stunden|dauerhaft'), C('tinnitusSide', 'Ohrgeräusch', 'kein|links|rechts|beide'), S('loudness', 'Lautstärke'), S('burden', 'Belastung'), Y('hearing', 'Hörminderung'), T('trigger', 'Auslöser')),
  tpl('erschoepfung', 'Erschöpfung / Long Covid', G5, main(S('exhaustion', 'Erschöpfung')), S('energy', 'Energie'), S('loadBody', 'Körperliche Belastung'), S('loadMind', 'Geistige Belastung'), Y('pem', 'Verschlechterung 6–48 h nach Belastung'), S('brainfog', 'Konzentrationsprobleme'), M('circulation', 'Kreislauf', 'Herzrasen|Schwindel|Atemnot'), N('breaks', 'Ruhepausen', 'Mal')),
  tpl('nachop', 'Nach OP / Nebenwirkungen', G5, main(pain), N('temp', 'Temperatur', '°C'), M('wound', 'Wunde', 'Rötung|Schwellung|Sekret|Wärme'), S('nausea', 'Übelkeit'), C('appetite', 'Appetit', 'weniger|normal|mehr'), S('mobility', 'Mobilität'), acute, P('photo', 'Foto der Wunde')),
  tpl('infekt', 'Akuter Infekt', G5, main(N('temp', 'Fieber', '°C')), M('symptoms', 'Beschwerden', 'Husten|Schnupfen|Halsschmerz|Gliederschmerz|Kopfschmerz|Durchfall|Erbrechen'), N('drink', 'Trinkmenge', 'ml'), T('med', 'Medikamente'), acute),
  tpl('custom', 'Eigene Erkrankung', G5),
];

export const COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#9b51e0', '#d03b3b', '#0891b2', '#a16207', '#db2777'];

export function newCondition(templateId, name, index = 0) {
  const t = TEMPLATES.find(x => x.id === templateId);
  return { id: uid(), templateId, name: name || t.name, color: COLORS[index % COLORS.length], fields: structuredClone(t.fields), background: {} };
}
