// ==========================================
// PDF-ERZEUGUNG (jsPDF + AutoTable)
// Aufbau: Kopf -> Stammdaten -> [Hardware + Material] -> Spleißtabellen -> Bemerkungen -> Fotos
// Aussehen zentral über PDF_STYLE änderbar.
// ==========================================
const PDF_STYLE = {
  petrol: [23, 84, 103],
  orange: [232, 92, 36],
  text: [15, 23, 42],
  muted: [90, 105, 125],
  line: [203, 213, 225],
  panel: [240, 246, 248],
  left: 14,
  right: 196,
  width: 182,
  top: 33,        // Beginn des Inhalts unter dem Seitenkopf
  bottom: 279     // Ende des Inhalts über der Fußzeile
};

let loadedLogoDataUrl = null;
let logoAspectRatio = 3.44;

function preloadLocalLogo() {
  const img = new Image();
  img.crossOrigin = "Anonymous";
  img.onload = function() {
    logoAspectRatio = img.naturalWidth / img.naturalHeight;
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d').drawImage(img, 0, 0);
    loadedLogoDataUrl = canvas.toDataURL('image/png');
  };
  img.onerror = () => console.warn("Logo konnte nicht geladen werden.");
  img.src = APP_CONFIG.logoPath || 'GUH_Logo.png';
}

// ---------- Hilfsfunktionen ----------
function fieldValue(id) {
  return (document.getElementById(id)?.value || '').trim();
}

// Die PDF-Standardschrift kann Umlaute, aber keine Emojis oder Pfeile
function pdfText(value) {
  return String(value ?? '')
    .replace(/->|➜|➔|→/g, '-')
    .replace(/[^\n\x20-\x7E\u00A0-\u00FF–—•„“”‚‘’€…]/g, '')
    .trim();
}

function formatAttenuation(value) {
  return pdfText(value).replace(/(\d)\.(\d)/g, '$1,$2') || '—';
}

function maxAttenuation(cassettes) {
  const values = cassettes.flatMap(c => c.rows)
    .map(r => parseFloat(String(r.attenuation).replace(',', '.')))
    .filter(v => !isNaN(v));
  return values.length ? Math.max(...values).toFixed(2).replace('.', ',') + ' dB' : '—';
}

function setFont(doc, size, color, bold = false) {
  doc.setFontSize(size);
  doc.setTextColor(...color);
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
}

function ensureSpace(doc, y, needed) {
  if (y + needed <= PDF_STYLE.bottom) return y;
  doc.addPage();
  return PDF_STYLE.top;
}

function drawSectionTitle(doc, title, y) {
  setFont(doc, 10.5, PDF_STYLE.petrol, true);
  doc.text(pdfText(title), PDF_STYLE.left, y + 3.5);
  return y + 6.5;
}

// Raster aus Feldern: kleine Beschriftung, darunter der Wert
function drawFieldGrid(doc, fields, y, columns = 3) {
  const S = PDF_STYLE;
  const colW = S.width / columns;
  const rows = [];
  let row = [], used = 0;
  fields.forEach(f => {
    const span = f.span || 1;
    if (used + span > columns) { rows.push(row); row = []; used = 0; }
    row.push({ ...f, col: used, span });
    used += span;
  });
  if (row.length) rows.push(row);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  rows.forEach(r => r.forEach(f => {
    f.lines = doc.splitTextToSize(pdfText(f.value) || '—', colW * f.span - 7);
  }));
  const heights = rows.map(r => 8 + Math.max(...r.map(f => f.lines.length)) * 4);
  const total = heights.reduce((a, b) => a + b, 0) + 2;

  y = ensureSpace(doc, y, total);
  doc.setFillColor(...S.panel);
  doc.rect(S.left, y, S.width, total, 'F');

  let rowY = y + 1;
  rows.forEach((r, i) => {
    r.forEach(f => {
      const x = S.left + 4 + f.col * colW;
      setFont(doc, 7.5, S.muted);
      doc.text(pdfText(f.label), x, rowY + 4);
      setFont(doc, 9.5, S.text);
      doc.text(f.lines, x, rowY + 8.4);
    });
    rowY += heights[i];
  });
  return y + total + 6;
}

// ---------- Spleißtabelle (für Muffe, Spleißbox und Kasten gleich) ----------
function drawSpliceTable(doc, cassette, y) {
  const S = PDF_STYLE;
  // Überschrift, Tabellenkopf und mindestens drei Zeilen bleiben zusammen
  y = ensureSpace(doc, y, 34);

  const standard = t => t === 'alt' ? 'Corning' : 'DIN';
  const body = cassette.rows.map(r => [
    r.nr, r.cassette,
    r.fasA, r.colA, standard(r.typeA), '',
    r.fasB, r.colB, standard(r.typeB),
    formatAttenuation(r.attenuation), pdfText(r.notes)
  ]);

  doc.autoTable({
    startY: y,
    margin: { left: S.left, right: 14, top: S.top, bottom: 18 },
    theme: 'plain',
    rowPageBreak: 'avoid',
    head: [
      [{ content: pdfText(cassette.title), colSpan: 11, styles: { fillColor: S.petrol, textColor: [255, 255, 255], fontSize: 9, halign: 'left' } }],
      [
        { content: 'Nr.', rowSpan: 2 }, { content: 'Kass.', rowSpan: 2 },
        { content: 'Kabel A', colSpan: 3 }, { content: '', rowSpan: 2 },
        { content: 'Kabel B / Pigtail', colSpan: 3 },
        { content: 'Dämpfung', rowSpan: 2 }, { content: 'Bemerkung / Kabel', rowSpan: 2 }
      ],
      ['Faser', 'Farbe', 'Code', 'Faser', 'Farbe', 'Code']
    ],
    body,
    headStyles: { fillColor: S.panel, textColor: S.petrol, fontStyle: 'bold', fontSize: 8, valign: 'bottom', cellPadding: { top: 1.3, bottom: 1.3, left: 2, right: 2 } },
    styles: { font: 'helvetica', fontSize: 8.5, textColor: S.text, cellPadding: { top: 1.6, bottom: 1.6, left: 2, right: 2 }, valign: 'middle' },
    columnStyles: {
      0: { cellWidth: 9, halign: 'right' }, 1: { cellWidth: 12 },
      2: { cellWidth: 12, halign: 'right' }, 3: { cellWidth: 22 }, 4: { cellWidth: 15 },
      5: { cellWidth: 9 },
      6: { cellWidth: 12, halign: 'right' }, 7: { cellWidth: 22 }, 8: { cellWidth: 15 },
      9: { cellWidth: 19, halign: 'right' }, 10: { cellWidth: 35 }
    },
    didParseCell(data) {
      const c = data.column.index;
      if (data.section === 'head' && data.row.index > 0 && [0, 2, 6, 9].includes(c) && data.cell.colSpan === 1) {
        data.cell.styles.halign = 'right';
      }
      if (data.section === 'body' && (c === 3 || c === 7)) {
        data.cell.styles.cellPadding = { top: 1.6, bottom: 1.6, left: 8, right: 1 };
      }
    },
    didDrawCell(data) {
      if (data.section !== 'body') return;
      const { x, y: cy, width, height } = data.cell;
      const c = data.column.index;
      if (c === 3 || c === 7) {
        // Farbfeld mit Rahmen, dadurch bleibt auch Weiß sichtbar
        doc.setFillColor(getColorHex(data.cell.raw));
        doc.setDrawColor(...S.muted);
        doc.setLineWidth(0.15);
        doc.rect(x + 2, cy + height / 2 - 1.7, 4.6, 3.4, 'FD');
      }
      if (c === 5) {
        const m = cy + height / 2;
        doc.setDrawColor(...S.muted);
        doc.setFillColor(...S.muted);
        doc.setLineWidth(0.3);
        doc.line(x + 2, m, x + 5.4, m);
        doc.triangle(x + 5.2, m - 0.9, x + 5.2, m + 0.9, x + 7, m, 'F');
      }
      doc.setDrawColor(...S.line);
      doc.setLineWidth(0.15);
      doc.line(x, cy + height, x + width, cy + height);
    }
  });
  return doc.lastAutoTable.finalY + 6;
}

// ---------- Fotos ----------
function drawPhotos(doc, groups) {
  const S = PDF_STYLE;
  const boxW = 88, boxH = 66, gap = 6;
  doc.addPage();
  let y = drawSectionTitle(doc, 'Fotodokumentation', S.top) + 2;

  groups.filter(g => g.photos.length).forEach(group => {
    y = ensureSpace(doc, y, boxH + 18);
    setFont(doc, 9.5, S.text, true);
    doc.text(group.title, S.left, y + 3);
    y += 6;

    for (let i = 0; i < group.photos.length; i += 2) {
      const pair = group.photos.slice(i, i + 2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const captions = pair.map((p, k) => doc.splitTextToSize(pdfText(p.desc) || `Foto ${i + k + 1}`, boxW));
      const rowH = boxH + 5 + Math.max(...captions.map(c => c.length)) * 3.8;
      y = ensureSpace(doc, y, rowH);
      pair.forEach((p, k) => {
        const x = S.left + k * (boxW + gap);
        doc.setFillColor(...S.panel);
        doc.rect(x, y, boxW, boxH, 'F');
        try {
          // Seitenverhältnis behalten, nicht verzerren
          const props = doc.getImageProperties(p.src);
          const f = Math.min(boxW / props.width, boxH / props.height);
          const w = props.width * f, h = props.height * f;
          doc.addImage(p.src, 'JPEG', x + (boxW - w) / 2, y + (boxH - h) / 2, w, h);
        } catch (e) {
          console.error("Foto konnte nicht im PDF platziert werden", e);
        }
        setFont(doc, 8.5, S.text);
        doc.text(captions[k], x, y + boxH + 4.5);
      });
      y += rowH + 3;
    }
    y += 3;
  });
}

// ---------- Kopf und Fuß auf jeder Seite ----------
function drawPageFrames(doc, title) {
  const S = PDF_STYLE;
  const total = doc.internal.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    if (loadedLogoDataUrl) {
      doc.addImage(loadedLogoDataUrl, 'PNG', S.left, 9, 13 * logoAspectRatio, 13, 'logo', 'FAST');
    } else {
      setFont(doc, 12, S.petrol, true);
      doc.text(APP_CONFIG.companyName, S.left, 18);
    }
    setFont(doc, 14, S.petrol, true);
    doc.text(title, S.right, 20.5, { align: 'right' });
    doc.setDrawColor(...S.orange);
    doc.setLineWidth(0.8);
    doc.line(S.left, 26, S.right, 26);

    doc.setDrawColor(...S.line);
    doc.setLineWidth(0.3);
    doc.line(S.left, 284, S.right, 284);
    setFont(doc, 7.5, S.muted);
    doc.text(APP_CONFIG.companyName, S.left, 288.5);
    doc.text(`Seite ${i} von ${total}`, S.right, 288.5, { align: 'right' });
  }
}

// ---------- Hauptfunktion ----------
function buildVectorPDF() {
  const isSwitchBox = currentProtocolType === 'switchbox';
  const units = isSwitchBox ? [] : completedUnits;
  if (!isSwitchBox && units.length === 0) {
    alert("Keine Einheiten zum Generieren des PDFs gefunden!");
    return null;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });
  const now = new Date();
  const dateStr = now.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
    + ', ' + now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
  const technician = fieldValue('inTechnician');
  let y = PDF_STYLE.top;

  if (isSwitchBox) {
    const cassettes = readSpliceTable();
    const hasSwitch = fieldValue('sw_switch_installed') === 'ja';

    y = drawSectionTitle(doc, 'Stammdaten', y);
    y = drawFieldGrid(doc, [
      { label: 'Einsatzort / Gebäudeadresse', value: fieldValue('sw_address'), span: 2 },
      { label: 'Datum', value: dateStr },
      { label: 'Schrank-Bezeichnung / ID', value: fieldValue('sw_box_id') },
      { label: 'Monteur(e)', value: technician },
      { label: 'Arbeitszeit', value: fieldValue('sw_work_duration') }
    ], y);

    y = drawSectionTitle(doc, 'Hardware und Netzwerk', y);
    y = drawFieldGrid(doc, [
      { label: 'Fabrikationsnummer', value: fieldValue('sw_fab_nr') },
      { label: 'Regleradresse', value: fieldValue('sw_regler_addr') },
      { label: 'Switch', value: hasSwitch ? `Verbaut, IP ${fieldValue('sw_ip') || 'nicht angegeben'}` : 'Nicht verbaut' }
    ], y);

    const material = getMaterialList();
    if (material.length) {
      y = drawSectionTitle(doc, 'Verwendetes Material', y);
      y = drawFieldGrid(doc, material, y);
    }

    y = ensureSpace(doc, y, 42);
    y = drawSectionTitle(doc, 'Spleißbelegung', y);
    cassettes.forEach(c => { y = drawSpliceTable(doc, c, y); });
  } else {
    const all = units.flatMap(u => u.cassettes);
    const splices = all.reduce((n, c) => n + c.rows.length, 0);

    y = drawSectionTitle(doc, 'Stammdaten', y);
    y = drawFieldGrid(doc, [
      { label: 'Einsatzort / Objektanschrift', value: fieldValue('inLocation'), span: 2 },
      { label: 'Datum', value: dateStr },
      { label: 'Projekt / Trasse', value: fieldValue('inProject'), span: 2 },
      { label: 'Monteur(e)', value: technician },
      { label: 'Einheiten', value: units.length },
      { label: 'Spleiße gesamt', value: splices },
      { label: 'Höchste Dämpfung', value: maxAttenuation(all) }
    ], y);

    units.forEach((unit, i) => {
      y = ensureSpace(doc, y, 42);
      y = drawSectionTitle(doc, `Einheit ${i + 1}: ${unit.name} (${unit.type})`, y);
      unit.cassettes.forEach(c => { y = drawSpliceTable(doc, c, y); });
      y += 2;
    });
  }

  const notes = fieldValue('finalNotes');
  if (notes) {
    setFont(doc, 9.5, PDF_STYLE.text);
    const lines = doc.splitTextToSize(pdfText(notes), PDF_STYLE.width);
    y = ensureSpace(doc, y, 10 + Math.min(lines.length, 50) * 4.4);
    y = drawSectionTitle(doc, 'Bemerkungen', y);
    setFont(doc, 9.5, PDF_STYLE.text);
    lines.forEach(line => {
      y = ensureSpace(doc, y, 5);
      setFont(doc, 9.5, PDF_STYLE.text);
      doc.text(line, PDF_STYLE.left, y + 3);
      y += 4.4;
    });
  }

  if (attachedLocationPhotos.length + attachedSplicePhotos.length > 0) {
    drawPhotos(doc, [
      { title: 'Standort und Umgebung', photos: attachedLocationPhotos },
      { title: 'Spleiß und Montage', photos: attachedSplicePhotos }
    ]);
  }

  drawPageFrames(doc, isSwitchBox ? 'LWL-Kasten- und Switch-Protokoll' : 'LWL-Spleißprotokoll');
  return doc;
}

function generateVectorPDF(isBlob = false) {
  const locRaw = currentProtocolType === 'switchbox'
    ? (fieldValue('sw_address') || fieldValue('sw_box_id'))
    : fieldValue('inLocation');
  const doc = buildVectorPDF();
  if (!doc) return null;

  // Nur unzulässige Zeichen entfernen, Umlaute und Leerzeichen bleiben
  const filename = `${locRaw.replace(/[/\\?%*:|"<>]/g, '') || 'Protokoll'}.pdf`;
  if (isBlob) return { blob: doc.output('blob'), filename };
  doc.save(filename);
}

preloadLocalLogo();
