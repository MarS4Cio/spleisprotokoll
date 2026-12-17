// Alle Vorgaben und die spätere Salesforce-Anbindung stehen nur in dieser Datei.

// Diese Felder liefert später Salesforce (im Formular gesperrt)
const SALESFORCE_FELDER = ['AN_Strasse', 'AN_Ort', 'RE_Nr', 'AN_kW'];
const SALESFORCE_TEXT = 'Von Salesforce vorgegeben';

// Auswahllisten: neue Einträge einfach ergänzen. „Andere …“ für freien Text kommt automatisch dazu.
const REGLERTYPEN = ['MR-12'];
const REGELKREISE = ['WW', 'HK0', 'HK1', 'HK2'];

// Übliche Werte: vorbelegt, aber änderbar
const NUTZUNGSZEIT = '06:00 - 22:00';
const STATUS = ['Ein', 'Aus'];
const STW_STB = '99';
const heute = new Date();
const STANDARDWERTE = {
  AN_Bj: heute.toLocaleDateString('de-DE', { month: '2-digit', year: 'numeric' }).replace('.', '/'),
  WM_Typ: 'UH50',
  WM_St: '0,000',
  R1_Z: NUTZUNGSZEIT,
  R1_S: 'Ein',
  TW_Hz: '50',
  TW_Ww: '60',
  IN_OrtDatum: 'Unterhaching, ' + heute.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
};

// Hier kommt später die echte Übergabe an Salesforce hin
async function anSalesforceUebergeben(protokoll) {
  return { demo: true, protokoll };
}
