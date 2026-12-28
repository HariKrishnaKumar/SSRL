import {
  CompanySettings,
  DEFAULT_COMPANY_SETTINGS,
  FIXED_FROM_LOCATION,
  InvoiceDraft,
} from '../types/invoice';
import { formatINR, formatIsoToDisplay, getExportFilename, round2 } from './format';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export interface GeneratedInvoicePng {
  dataUrl: string;
  blob: Blob;
  filename: string;
  sizeLabel: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = Math.round(bytes / 1024);
  if (kb < 1024) return `${kb} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = (text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['-'];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Renders the verified invoice cleanly into a crisp A4-aspect PNG using HTML5 Canvas 2D.
 * Works 100% offline with zero external libraries or server calls.
 */
export async function generateInvoicePng(
  draft: InvoiceDraft,
  company: CompanySettings = DEFAULT_COMPANY_SETTINGS
): Promise<GeneratedInvoicePng> {
  const width = 1240;
  const pad = 64;
  const contentW = width - pad * 2;

  let totalRows = 0;
  draft.vehicles.forEach((v) => {
    totalRows += Math.max(1, v.rows.length);
  });
  const extraChargesH = draft.otherCharges.length * 32;
  const gstH = draft.addGst ? 90 : 0;
  const haltingH = draft.haltingEnabled ? 34 : 0;
  const height = Math.max(
    1450,
    1020 + draft.vehicles.length * 130 + totalRows * 46 + extraChargesH + gstH + haltingH
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas renderer.');
  }

  const [logoImg, watermarkImg] = await Promise.all([
    loadImage('./icons/ssrl_logo.webp'),
    loadImage('./icons/god_watermark.png'),
  ]);

  // White background matching printed invoice
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Subtle outer frame
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Centered watermark (~60% of invoice width, ~10% opacity, behind all text & tables)
  if (watermarkImg) {
    const wmW = contentW * 0.6;
    const wmH = wmW * (watermarkImg.naturalHeight / watermarkImg.naturalWidth);
    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.drawImage(watermarkImg, (width - wmW) / 2, (height - wmH) / 2, wmW, wmH);
    ctx.restore();
  }

  let y = pad + 18;

  // Header: logo left of company name
  let textStartX = pad;
  if (logoImg) {
    const logoH = 96;
    const logoW = logoH * (logoImg.naturalWidth / logoImg.naturalHeight);
    ctx.drawImage(logoImg, pad, y - 24, logoW, logoH);
    textStartX = pad + logoW + 20;
  }

  ctx.fillStyle = '#000000';
  ctx.textAlign = 'right';
  ctx.font = 'bold 17px Inter, sans-serif';
  ctx.fillText('INVOICE FOR TRIP STATEMENT', width - pad, y - 2);
  ctx.font = 'bold 26px Inter, sans-serif';
  ctx.fillText(draft.invoiceNumber || '-', width - pad, y + 32);
  ctx.font = '20px Inter, sans-serif';
  ctx.fillText(formatIsoToDisplay(draft.invoiceDate), width - pad, y + 60);

  const leftMaxW = width - pad - textStartX - 310;
  ctx.textAlign = 'left';
  ctx.font = 'bold 28px Inter, sans-serif';
  ctx.fillText(company.companyName, textStartX, y);
  y += 26;
  ctx.font = 'bold 16px Inter, sans-serif';
  ctx.fillText(company.subtitle, textStartX, y);
  y += 22;
  ctx.font = '15px Inter, sans-serif';
  for (const ln of wrapText(ctx, company.address, leftMaxW)) {
    ctx.fillText(ln, textStartX, y);
    y += 19;
  }
  for (const ln of wrapText(ctx, company.serviceLine, leftMaxW)) {
    ctx.fillText(ln, textStartX, y);
    y += 19;
  }
  ctx.font = '600 18px Inter, sans-serif';
  ctx.fillText(`Mobile: ${company.phone}`, textStartX, y + 4);
  y += 28;

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  y += 28;

  // Party & Owner Details box (transparent so watermark shows through)
  const boxTop = y;
  const colW = contentW / 3;
  const drawCell = (col: number, rowY: number, label: string, val?: string) => {
    const cx = pad + 20 + col * colW;
    const t = (val || '').trim();
    const out = !t ? '-' : t.toLowerCase() === 'nil' ? 'nil' : t.toUpperCase();
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'left';
    ctx.font = '600 14px Inter, sans-serif';
    ctx.fillText(label, cx, rowY);
    ctx.font = '500 18px Inter, sans-serif';
    ctx.fillText(out, cx, rowY + 24);
  };

  drawCell(0, boxTop + 28, 'Vehicle / Lorry No.', draft.vehicles[0]?.vehicleNumber || '-');
  drawCell(1, boxTop + 28, 'Date', formatIsoToDisplay(draft.invoiceDate));
  drawCell(2, boxTop + 28, 'From', FIXED_FROM_LOCATION);

  drawCell(0, boxTop + 82, 'To', draft.toLocation);
  drawCell(1, boxTop + 82, 'Party Name', draft.customerName);

  // Divider inside box
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad + 16, boxTop + 124);
  ctx.lineTo(width - pad - 16, boxTop + 124);
  ctx.stroke();

  drawCell(0, boxTop + 150, 'Owner Name', draft.ownerName);
  drawCell(1, boxTop + 150, 'Driver Name', draft.driverName);
  if (draft.totalWeightEnabled) {
    drawCell(2, boxTop + 150, 'Total Weight', draft.totalWeight?.trim() || 'nil');
  }

  drawCell(0, boxTop + 204, 'Owner Number', draft.ownerNumber);
  drawCell(1, boxTop + 204, 'Driver Number', draft.driverNumber);
  drawCell(2, boxTop + 204, 'Total Weight per Ton', draft.weightPerTon?.trim() || 'nil');

  const boxH = 248;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, boxTop, contentW, boxH);
  y = boxTop + boxH + 28;

  // Trip tables (transparent)
  const showTrips = draft.showTripColumn;
  const colX = showTrips
    ? { sno: pad + 16, date: pad + 88, part: pad + 248, trips: pad + 690, rate: pad + 890, amount: width - pad - 16 }
    : { sno: pad + 16, date: pad + 92, part: pad + 260, trips: 0, rate: pad + 860, amount: width - pad - 16 };

  draft.vehicles.forEach((veh) => {
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 18px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Vehicle: ${veh.vehicleNumber || '-'}`, pad, y);
    y += 14;

    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(pad, y, contentW, 42);
    ctx.font = '600 16px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('S.No', colX.sno, y + 27);
    ctx.fillText('Date', colX.date, y + 27);
    ctx.fillText('Particulars', colX.part, y + 27);
    ctx.textAlign = 'right';
    if (showTrips) ctx.fillText('Trips', colX.trips, y + 27);
    ctx.fillText('Rate', colX.rate, y + 27);
    ctx.fillText('Amount', colX.amount, y + 27);
    y += 42;

    let vehTotal = 0;
    veh.rows.forEach((row, idx) => {
      vehTotal += row.amount;
      ctx.font = '18px Inter, sans-serif';
      const partMaxW = (showTrips ? colX.trips - 60 : colX.rate - 130) - colX.part;
      const lines = wrapText(ctx, row.particulars?.trim() ? row.particulars.toUpperCase() : '-', partMaxW);
      const rowH = Math.max(42, 18 + lines.length * 24);
      ctx.strokeStyle = '#CBD5E1';
      ctx.strokeRect(pad, y, contentW, rowH);
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'left';
      ctx.fillText(String(idx + 1), colX.sno, y + 27);
      ctx.fillText(row.dateDisplay || '-', colX.date, y + 27);
      lines.forEach((ln, li) => ctx.fillText(ln, colX.part, y + 27 + li * 24));
      ctx.textAlign = 'right';
      if (showTrips) ctx.fillText(String(row.trips), colX.trips, y + 27);
      ctx.fillText(formatINR(row.rate), colX.rate, y + 27);
      ctx.fillText(formatINR(row.amount), colX.amount, y + 27);
      y += rowH;
    });

    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(pad, y, contentW, 42);
    ctx.fillStyle = '#000000';
    ctx.font = '600 17px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Vehicle subtotal (${veh.vehicleNumber || '-'})`, colX.rate, y + 27);
    ctx.fillText(formatINR(round2(vehTotal)), colX.amount, y + 27);
    y += 66;
  });

  // Totals block
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  y += 32;

  const drawSummaryRow = (label: string, val: string, bold = false) => {
    ctx.fillStyle = '#000000';
    ctx.font = bold ? 'bold 26px Inter, sans-serif' : '20px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, pad, y);
    ctx.font = bold ? 'bold 28px Inter, sans-serif' : '600 20px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(val, width - pad, y);
    y += bold ? 44 : 32;
  };

  drawSummaryRow('Total Trips', String(draft.totalTrips));
  drawSummaryRow('Subtotal', formatINR(draft.subtotal));
  if (draft.haltingEnabled) {
    const label = draft.haltingDescription?.trim() ? draft.haltingDescription.trim().toUpperCase() : '';
    drawSummaryRow(label, `+ ${formatINR(draft.haltingAmount)}`);
  }
  if (draft.advanceEnabled) drawSummaryRow('Advance', `- ${formatINR(draft.advance)}`);
  drawSummaryRow('Balance', formatINR(draft.balance));
  drawSummaryRow('Commission', `- ${formatINR(draft.commission)}`);
  if (draft.mamulEnabled) {
    const label = draft.mamulNote?.trim() ? `Mamul (${draft.mamulNote.trim().toUpperCase()})` : 'Mamul';
    drawSummaryRow(label, `- ${formatINR(draft.mamulAmount)}`);
  }

  ctx.strokeStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(pad, y - 6);
  ctx.lineTo(width - pad, y - 6);
  ctx.stroke();
  y += 28;
  drawSummaryRow('Total', formatINR(draft.total), true);

  if (draft.officeAdvance > 0) {
    drawSummaryRow('Note: OFFICE ADVANCE', formatINR(draft.officeAdvance));
  }

  // Footer
  y += 18;
  ctx.strokeStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  y += 34;

  ctx.fillStyle = '#000000';
  ctx.font = 'italic bold 20px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('We are Specialist in : Vegetable Express', width / 2, y);
  y += 42;

  ctx.font = '600 18px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Thanking', pad, y);
  ctx.textAlign = 'right';
  ctx.fillText('For S.S.S.R.L.', width - pad, y);
  y += 22;

  const nbText =
    "N.B. Goods Carriers Owner's risk only. The Carriers and Suppliers are not responsible for any leakages, breakages and damages";
  ctx.font = '15px Inter, sans-serif';
  const nbLines = wrapText(ctx, nbText, contentW - 36);
  const nbH = 26 + nbLines.length * 22;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, y, contentW, nbH);
  ctx.textAlign = 'left';
  nbLines.forEach((ln, li) => ctx.fillText(ln, pad + 18, y + 28 + li * 22));

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to generate PNG image.'));
    }, 'image/png');
  });

  return {
    dataUrl: canvas.toDataURL('image/png'),
    blob,
    filename: getExportFilename(draft, 'png'),
    sizeLabel: formatBytes(blob.size),
  };
}

export function triggerDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
