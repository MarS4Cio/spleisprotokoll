const $ = id => document.getElementById(id);
const form = $('protokoll');

// Regelkreise: Ventillaufzeit gibt es nur beim Fernwärmekreis
const zelle = (k, feld, name) => `<input name="R${k}_${feld}" aria-label="Regelkreis ${k} ${name}">`;
$('regelkreise').innerHTML =
  `<tr><th>Regelkreise</th><th>1- FW</th>${[2, 3, 4].map(k => `<th><label>${k}- ${zelle(k, 'N', 'Name')}</label></th>`).join('')}</tr>` +
  `<tr><th>Ventillaufzeit</th><td>${zelle(1, 'V', 'Ventillaufzeit')}</td><td colspan="3"></td></tr>` +
  [['Z', 'Nutzungszeit'], ['S', 'Status']].map(([f, n]) =>
    `<tr><th>${n}</th>${[1, 2, 3, 4].map(k => `<td>${zelle(k, f, n)}</td>`).join('')}</tr>`).join('');

// Werte eintragen
const fuelle = werte => Object.entries(werte).forEach(([name, wert]) => { form.elements[name].value = wert; });
ANLAGEN.forEach((a, i) => $('anlage').add(new Option(`${a.AN_Strasse}, ${a.RE_Nr}`, i)));
$('anlage').onchange = () => fuelle(ANLAGEN[$('anlage').value]);
fuelle(ANLAGEN[0]);
fuelle(STANDARDWERTE);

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
const dateiname = () => `Inbetriebnahme ${form.elements.AN_Strasse.value}`.replace(/[/\\?%*:|"<>]/g, '');
$('btnPdf').onclick = () => { document.title = dateiname(); window.print(); };

// Ablage: sammelt alle Felder unter denselben Namen wie in der Word-Vorlage für PDF Butler
$('btnAblegen').onclick = async () => {
  const felder = {};
  const leer = [];
  [...form.elements].filter(el => el.name).forEach(el => {
    felder[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim();
    if (felder[el.name] === '') leer.push(el.name);
  });
  felder.IN_Text = $('bemerkung').innerText.trim();
  felder.IN_Sign = unterschrieben ? flaeche.toDataURL('image/png') : '';
  await anSalesforceUebergeben(felder);

  $('abObjekt').textContent = `${felder.AN_Strasse}, ${felder.AN_Ort} (Regler ${felder.RE_Nr})`;
  $('abDatei').textContent = dateiname() + '.pdf';
  $('abFelder').textContent = `${Object.keys(felder).length} Felder`;
  $('abLeer').textContent = `${leer.length} Eingabefelder` + (unterschrieben ? '' : ', Unterschrift fehlt');
  $('ablage').showModal();
};
