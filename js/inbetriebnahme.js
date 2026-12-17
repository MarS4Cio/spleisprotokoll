const $ = id => document.getElementById(id);
const form = $('protokoll');

// Regelkreise: 1 ist immer Fernwärme, nur dort gibt es eine Ventillaufzeit, dafür keine Nutzungszeit
const attr = (k, feld, name) => `name="R${k}_${feld}" aria-label="Regelkreis ${k} ${name}"`;
const zeile = (name, zelle) => `<tr><th>${name}</th>${[1, 2, 3, 4].map(zelle).join('')}</tr>`;
$('regelkreise').innerHTML =
  zeile('Regelkreise', k => k === 1 ? '<th>1- FW</th>' : `<th><label>${k}- <select ${attr(k, 'N', 'Name')}></select></label></th>`) +
  `<tr><th>Ventillaufzeit</th><td><input ${attr(1, 'V', 'Ventillaufzeit')}></td><td colspan="3"></td></tr>` +
  zeile('Nutzungszeit', k => k === 1 ? '<td></td>' : `<td><textarea ${attr(k, 'Z', 'Nutzungszeit')} rows="2"></textarea></td>`) +
  zeile('Status', k => `<td><select ${attr(k, 'S', 'Status')}></select></td>`);

// Auswahlliste füllen. „Andere …“ wird zum Textfeld, leer gelassen kommt die Liste zurück.
const ANDERE = 'Andere …';
function auswahl(name, optionen, frei = true) {
  const liste = form.elements[name];
  [...optionen, ...(frei ? [ANDERE] : [])].forEach(o => liste.add(new Option(o, o)));
  liste.addEventListener('change', () => {
    if (liste.value !== ANDERE) return;
    const feld = document.createElement('input');
    feld.name = name;
    feld.setAttribute('aria-label', liste.getAttribute('aria-label') || name);
    feld.onblur = () => {
      if (feld.value.trim()) return;
      liste.selectedIndex = 0;
      feld.replaceWith(liste);
      liste.dispatchEvent(new Event('change'));
    };
    liste.replaceWith(feld);
    feld.focus();
  });
  return liste;
}
auswahl('RE_Typ', REGLERTYPEN);
[1, 2, 3, 4].forEach(k => auswahl(`R${k}_S`, ['', ...STATUS], false));

// Kreis gewählt: übliche Zeit und Status eintragen. Kreis entfernt: beides leeren.
[2, 3, 4].forEach(k => auswahl(`R${k}_N`, ['', ...REGELKREISE]).addEventListener('change', e => {
  const zeit = form.elements[`R${k}_Z`], status = form.elements[`R${k}_S`];
  zeit.value = e.target.value && (zeit.value || NUTZUNGSZEIT);
  status.value = e.target.value && (status.value || 'Ein');
}));

// Zeit bei Trinkwassererwärmung = Nutzungszeit des ersten WW-Kreises, bis sie von Hand geändert wird
const wwZeit = form.elements.TW_Ze;
let wwZeitVonHand = false;
wwZeit.addEventListener('input', () => { wwZeitVonHand = wwZeit.value.trim() !== ''; });
const wwZeitUebernehmen = () => {
  if (wwZeitVonHand) return;
  const k = [2, 3, 4].find(n => form.elements[`R${n}_N`].value.trim().toUpperCase() === 'WW');
  wwZeit.value = k ? form.elements[`R${k}_Z`].value : '';
};
['input', 'change'].forEach(art => $('regelkreise').addEventListener(art, wwZeitUebernehmen));

// STW / STB: ankreuzen, was die Station hat
document.querySelectorAll('[data-feld]').forEach(haken => {
  haken.onchange = () => {
    const feld = form.elements[haken.dataset.feld];
    feld.disabled = !haken.checked;
    feld.value = haken.checked ? STW_STB : '';
  };
});

// Vorgaben eintragen
SALESFORCE_FELDER.forEach(name => { form.elements[name].value = SALESFORCE_TEXT; });
Object.entries(STANDARDWERTE).forEach(([name, wert]) => { form.elements[name].value = wert; });

// Unterschrift mit Finger, Stift oder Maus
const flaeche = $('unterschrift'), stift = flaeche.getContext('2d');
let unterschrieben = false;
stift.lineWidth = 5; stift.lineCap = stift.lineJoin = 'round';
const punkt = e => {
  const r = flaeche.getBoundingClientRect();
  return [(e.clientX - r.left) * flaeche.width / r.width, (e.clientY - r.top) * flaeche.height / r.height];
};
flaeche.onpointerdown = e => { flaeche.setPointerCapture(e.pointerId); stift.beginPath(); stift.moveTo(...punkt(e)); };
flaeche.onpointermove = e => {
  if (!flaeche.hasPointerCapture(e.pointerId)) return;
  stift.lineTo(...punkt(e)); stift.stroke(); unterschrieben = true;
};
$('btnLoeschen').onclick = () => { stift.clearRect(0, 0, flaeche.width, flaeche.height); unterschrieben = false; };

// PDF über die Druckfunktion des Browsers, der Seitentitel wird zum Dateinamen
const dateiname = () => `Inbetriebnahme ${form.elements.AN_Nr.value || heute.toLocaleDateString('de-DE')}`.replace(/[/\\?%*:|"<>]/g, '');
$('btnPdf').onclick = () => { document.title = dateiname(); window.print(); };

// Ablage: sammelt alle Felder unter denselben Namen wie in der Word-Vorlage für PDF Butler
$('btnAblegen').onclick = async () => {
  const felder = {};
  const leer = [];
  [...form.elements].filter(el => el.name).forEach(el => {
    felder[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim();
    if (felder[el.name] === '' && !el.disabled) leer.push(el.name);
  });
  felder.IN_Text = $('bemerkung').innerText.trim();
  felder.IN_Sign = unterschrieben ? flaeche.toDataURL('image/png') : '';
  await anSalesforceUebergeben(felder);

  $('abObjekt').textContent = felder.AN_Nr ? `Anlage ${felder.AN_Nr}` : 'Anlagennummer fehlt noch';
  $('abDatei').textContent = dateiname() + '.pdf';
  $('abFelder').textContent = `${Object.keys(felder).length} Felder`;
  $('abLeer').textContent = `${leer.length} Eingabefelder` + (unterschrieben ? '' : ', Unterschrift fehlt');
  $('ablage').showModal();
};
