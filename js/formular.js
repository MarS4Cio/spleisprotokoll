// Gemeinsame Funktionen für Inbetriebnahme und Entstörung
const $ = id => document.getElementById(id);
const form = $('protokoll');
const heute = new Date();
const heuteText = heute.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

// Unterschrift mit Finger, Stift oder Maus
function unterschriftsfeld(flaeche, knopfLoeschen) {
  const stift = flaeche.getContext('2d');
  let vorhanden = false;
  stift.lineWidth = 5; stift.lineCap = stift.lineJoin = 'round';
  const punkt = e => {
    const r = flaeche.getBoundingClientRect();
    return [(e.clientX - r.left) * flaeche.width / r.width, (e.clientY - r.top) * flaeche.height / r.height];
  };
  flaeche.onpointerdown = e => { flaeche.setPointerCapture(e.pointerId); stift.beginPath(); stift.moveTo(...punkt(e)); };
  flaeche.onpointermove = e => {
    if (!flaeche.hasPointerCapture(e.pointerId)) return;
    stift.lineTo(...punkt(e)); stift.stroke(); vorhanden = true;
  };
  knopfLoeschen.onclick = () => { stift.clearRect(0, 0, flaeche.width, flaeche.height); vorhanden = false; };
  return { vorhanden: () => vorhanden, bild: () => vorhanden ? flaeche.toDataURL('image/png') : '' };
}

// Alle Felder einsammeln, Freitextfelder tragen ihren Namen in data-name
function felderSammeln() {
  const felder = {}, leer = [];
  [...form.elements].filter(el => el.name).forEach(el => {
    felder[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim();
    if (felder[el.name] === '' && !el.disabled) leer.push(el.name);
  });
  form.querySelectorAll('[data-name]').forEach(el => { felder[el.dataset.name] = el.innerText.trim(); });
  return { felder, leer };
}

// Der Seitentitel wird beim Drucken zum Dateinamen
const sichererName = text => text.replace(/[/\\?%*:|"<>]/g, '');
const pdfErstellen = name => { document.title = name; window.print(); };

function ablageZeigen(angaben) {
  $('ablage').querySelector('dl').replaceChildren(...Object.entries(angaben).flatMap(([titel, text]) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = titel; dd.textContent = text;
    return [dt, dd];
  }));
  $('ablage').showModal();
}
