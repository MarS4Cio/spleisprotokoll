// Alles, was später mit Salesforce verbunden wird, steht nur in dieser Datei.

// Feste Werte aus Salesforce (hier erfundene Beispiele, im Formular gesperrt)
const ANLAGEN = [
  { AN_Strasse: 'Musterstraße 12', AN_Ort: '12345 Musterstadt', RE_Nr: 'R-0001', AN_kW: '40 kW' },
  { AN_Strasse: 'Beispielweg 3', AN_Ort: '12345 Musterstadt', RE_Nr: 'R-0002', AN_kW: '120 kW' }
];

// Eure üblichen Werte: werden vorbelegt und bleiben änderbar, z. B. SW_Baud: '9600'
const heute = new Date();
const STANDARDWERTE = {
  AN_Bj: heute.toLocaleDateString('de-DE', { month: '2-digit', year: 'numeric' }).replace('.', '/'),
  IN_OrtDatum: 'Unterhaching, ' + heute.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
};

// Hier kommt später die echte Übergabe an Salesforce hin
async function anSalesforceUebergeben(protokoll) {
  return { demo: true, protokoll };
}
