const feld = form.elements;
SALESFORCE_FELDER.forEach(name => { feld[name].value = SALESFORCE_TEXT; });
Object.entries(STANDARDWERTE).forEach(([name, wert]) => { feld[name].value = wert; });

// Kästchen einer Gruppe schließen sich aus, zum Beispiel Ja und Nein
form.querySelectorAll('[data-gruppe]').forEach(k => k.addEventListener('change', () => {
  if (k.checked) form.querySelectorAll(`[data-gruppe="${k.dataset.gruppe}"]`).forEach(a => { a.checked = a === k; });
}));

// Arbeitszeit aus Beginn und Ende, bis sie von Hand geändert wird. Über Mitternacht wird mitgerechnet.
let arbeitszeitVonHand = false;
feld.ZE_Arbeitszeit.oninput = () => { arbeitszeitVonHand = feld.ZE_Arbeitszeit.value.trim() !== ''; };
// Versteht 15:00, 15.00, 1500 und 15. Ungültiges ergibt null.
const minuten = zeit => {
  const t = zeit.trim().match(/^(\d{1,2})(?:[:.]?([0-5]\d))?$/);
  return t && +t[1] < 24 ? t[1] * 60 + +(t[2] || 0) : null;
};
const arbeitszeitBerechnen = () => {
  if (arbeitszeitVonHand) return;
  const [von, bis] = [feld.ZE_Beginn, feld.ZE_Ende].map(f => minuten(f.value));
  const dauer = von !== null && bis !== null ? (bis - von + 1440) % 1440 : null;
  feld.ZE_Arbeitszeit.value = dauer === null ? '' : (dauer / 60).toLocaleString('de-DE', { maximumFractionDigits: 2 });
};
[feld.ZE_Beginn, feld.ZE_Ende].forEach(f => {
  f.oninput = arbeitszeitBerechnen;
  f.onblur = () => {
    const m = minuten(f.value);
    if (m !== null) f.value = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };
});

// Techniker unterschreibt immer, der Kunde nur bei Sekundärseite
const techniker = unterschriftsfeld($('signTechniker'), $('loeschenTechniker'));
const kunde = unterschriftsfeld($('signKunde'), $('loeschenKunde'));
const kundeNoetig = () => feld.FE_Sekundaer.checked;
const hinweis = () => {
  $('kundeHinweis').textContent = kundeNoetig() ? 'Sekundärseite: Name und Unterschrift nötig' : 'Nur bei Sekundärseite nötig';
  $('kundeHinweis').classList.toggle('pflicht', kundeNoetig());
};
feld.FE_Sekundaer.addEventListener('change', hinweis);
hinweis();

const fehlendes = () => [
  [feld.UN_Techniker.value.trim(), 'Name Servicetechniker'],
  [techniker.vorhanden(), 'Unterschrift Servicetechniker'],
  [!kundeNoetig() || feld.UN_Kunde.value.trim(), 'Name Kunde (Sekundärseite)'],
  [!kundeNoetig() || kunde.vorhanden(), 'Unterschrift Kunde (Sekundärseite)'],
  [feld.FE_Primaer.checked || feld.FE_Sekundaer.checked, 'Primär- oder Sekundärseite']
].filter(([ok]) => !ok).map(([, text]) => text);

const dateiname = () => sichererName(`Entstörung ${feld.ST_Nr.value} ${feld.ZE_Datum.value}`.replace(/\s+/g, ' ').trim());

// Prüft zuerst die Pflichtangaben. Ein PDF geht auch unvollständig, die Ablage nicht.
function pruefen(weiter, trotzdemErlaubt) {
  const liste = fehlendes();
  if (!liste.length) return weiter();
  $('fehlt').querySelector('ul').replaceChildren(...liste.map(t => Object.assign(document.createElement('li'), { textContent: t })));
  $('btnTrotzdem').hidden = !trotzdemErlaubt;
  $('fehlt').returnValue = '';
  $('fehlt').onclose = () => { if ($('fehlt').returnValue === 'trotzdem') weiter(); };
  $('fehlt').showModal();
}
$('btnPdf').onclick = () => pruefen(() => pdfErstellen(dateiname()), true);
$('btnAblegen').onclick = () => pruefen(async () => {
  const { felder, leer } = felderSammeln();
  felder.UN_SignTechniker = techniker.bild();
  felder.UN_SignKunde = kunde.bild();
  const gesendet = await ablegenOderWarten(felder);
  ablageZeigen({
    Objekt: 'Objekt aus Salesforce',
    Datei: dateiname() + '.pdf',
    Felder: `${Object.keys(felder).length} Felder`,
    'Noch leer': `${leer.length} Eingabefelder`
  }, gesendet);
}, false);
