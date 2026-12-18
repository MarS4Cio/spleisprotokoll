// Gemeinsame Funktionen für Inbetriebnahme und Entstörung
const $ = id => document.getElementById(id);
const form = $('protokoll');
const heute = new Date();
const heuteText = heute.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

// Unterschrift mit Finger, Stift oder Maus
let unterschriftsfeld = function (flaeche, knopfLoeschen) {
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
  return {
    vorhanden: () => vorhanden,
    bild: () => vorhanden ? flaeche.toDataURL('image/png') : '',
    setzen: bild => { stift.drawImage(bild, 0, 0); vorhanden = true; }
  };
};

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

function ablageZeigen(angaben, uebertragen = true) {
  $('ablage').querySelector('h2').textContent = uebertragen ? 'Demo: So würde es abgelegt' : 'Ohne Empfang: wartet auf Übertragung';
  $('ablage').querySelector('p').textContent = uebertragen ? 'Es wurde nichts an Salesforce übertragen.' : 'Das Protokoll ist auf dem Gerät gespeichert und geht raus, sobald wieder Empfang da ist.';
  $('ablage').querySelector('dl').replaceChildren(...Object.entries(angaben).flatMap(([titel, text]) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = titel; dd.textContent = text;
    return [dt, dd];
  }));
  $('ablage').showModal();
}

// ---------- Ohne Empfang arbeiten ----------
// Seite bleibt offline nutzbar, Eingaben werden laufend auf dem Gerät gespeichert.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

const ENTWURF = 'entwurf:' + location.pathname;
const speicher = {
  lesen: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  schreiben: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  loeschen: k => { try { localStorage.removeItem(k); } catch {} }
};
const unterschriften = [];
const _unterschriftsfeld = unterschriftsfeld;
unterschriftsfeld = (flaeche, knopf) => {
  const u = _unterschriftsfeld(flaeche, knopf);
  u.flaeche = flaeche;
  unterschriften.push(u);
  flaeche.addEventListener('pointerup', entwurfSpeichern);
  knopf.addEventListener('click', entwurfSpeichern);
  return u;
};

function entwurfSpeichern() {
  const { felder } = felderSammeln();
  unterschriften.forEach(u => { felder['#' + u.flaeche.id] = u.bild(); });
  speicher.schreiben(ENTWURF, felder);
  statusZeigen();
}

function entwurfLaden() {
  const felder = speicher.lesen(ENTWURF);
  if (!felder) return;
  Object.entries(felder).forEach(([name, wert]) => {
    const el = form.elements[name] || form.querySelector(`[data-name="${name}"]`);
    if (name.startsWith('#')) {
      const u = unterschriften.find(x => '#' + x.flaeche.id === name);
      if (u && wert) { const bild = new Image(); bild.onload = () => u.setzen(bild); bild.src = wert; }
    } else if (!el || el.readOnly) {
      return;
    } else if (el.type === 'checkbox') {
      el.checked = wert;
    } else if (el.dataset.name) {
      el.innerText = wert;
    } else {
      if (el.tagName === 'SELECT' && wert && ![...el.options].some(o => o.value === wert)) el.add(new Option(wert, wert));
      el.value = wert;
    }
  });
  form.querySelectorAll('[data-feld]').forEach(h => { form.elements[h.dataset.feld].disabled = !h.checked; });
}

// Statuszeile in der Leiste: Empfang, Entwurf, wartende Protokolle
const WARTET = 'wartet:' + location.pathname;
const status = Object.assign(document.createElement('span'), { className: 'status', role: 'status' });
document.querySelector('.leiste strong').after(status);
function statusZeigen() {
  const wartend = (speicher.lesen(WARTET) || []).length;
  status.textContent = (navigator.onLine ? 'Online' : 'Ohne Empfang') + ' · Entwurf gespeichert'
    + (wartend ? ` · ${wartend} wartet auf Übertragung` : '');
  status.classList.toggle('offline', !navigator.onLine);
}

// Ohne Empfang abgelegte Protokolle merken und bei Empfang übertragen
async function ablegenOderWarten(felder) {
  if (navigator.onLine) return anSalesforceUebergeben(felder), true;
  speicher.schreiben(WARTET, [...(speicher.lesen(WARTET) || []), felder]);
  statusZeigen();
  return false;
}
async function warteschlangeSenden() {
  const liste = speicher.lesen(WARTET) || [];
  for (const felder of liste) await anSalesforceUebergeben(felder);
  speicher.loeschen(WARTET);
  statusZeigen();
}
addEventListener('online', () => { statusZeigen(); warteschlangeSenden(); });
addEventListener('offline', statusZeigen);

// Neues Protokoll: Entwurf verwerfen
const neu = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Neu' });
neu.onclick = () => { if (confirm('Alle Eingaben verwerfen und neu beginnen?')) { speicher.loeschen(ENTWURF); location.reload(); } };
document.getElementById('btnPdf').before(neu);

// Nach dem Aufbau der Seite: Entwurf zurückholen und ab jetzt mitschreiben
addEventListener('load', () => {
  entwurfLaden();
  statusZeigen();
  ['input', 'change'].forEach(art => form.addEventListener(art, () => setTimeout(entwurfSpeichern)));
});
