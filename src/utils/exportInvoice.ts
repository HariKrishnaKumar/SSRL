import { CompanySettings, DEFAULT_COMPANY_SETTINGS, InvoiceDraft } from '../types/invoice';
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
  const pad = 72;
  const contentW = width - pad * 2;

  // Estimate height dynamically
  const rowLineHeight = 40;
  let totalRows = 0;
  draft.vehicles.forEach((v) => {
    totalRows += Math.max(1, v.rows.length);
  });
  const extraChargesH = draft.otherCharges.length * 36;
  const gstH = draft.addGst ? 110 : 0;
  const height = Math.max(1100, 620 + draft.vehicles.length * 140 + totalRows * rowLineHeight + extraChargesH + gstH);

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

  let y = pad + 16;

  // Company Header (logo left of company name, height matched to header text block)
  let textStartX = pad;
  if (logoImg) {
    const logoH = 88;
    const logoW = logoH * (logoImg.naturalWidth / logoImg.naturalHeight);
    ctx.drawImage(logoImg, pad, y - 28, logoW, logoH);
    textStartX = pad + logoW + 20;
  }

  ctx.fillStyle = '#000000';
  ctx.font = 'bold 30px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(company.companyName, textStartX, y);

  ctx.fillStyle = '#000000';
  ctx.font = 'bold 18px Inter, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('INVOICE FOR TRIP STATEMENT', width - pad, y - 4);

  y += 34;
  ctx.fillStyle = '#000000';
  ctx.font = '21px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(company.address, textStartX, y);

  ctx.fillStyle = '#000000';
  ctx.font = 'bold 26px Inter, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(draft.invoiceNumber || '-', width - pad, y);

  y += 30;
  ctx.fillStyle = '#000000';
  ctx.font = '21px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(company.phone, textStartX, y);

  ctx.textAlign = 'right';
  ctx.fillText(formatIsoToDisplay(draft.invoiceDate), width - pad, y);

  y += 28;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();

  y += 34;

  // Billed to box (transparent so watermark shows through)
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, y, contentW, 92);

  ctx.fillStyle = '#000000';
  ctx.font = '600 18px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Billed to', pad + 24, y + 32);

  ctx.fillStyle = '#000000';
  ctx.font = 'bold 28px Inter, sans-serif';
  ctx.fillText(draft.customerName || '-', pad + 24, y + 70);

  y += 126;

  // Vehicle tables
  const showTrips = draft.showTripColumn;
  const colX = showTrips
    ? {
        sno: pad + 16,
        date: pad + 88,
        part: pad + 248,
        trips: pad + 690,
        rate: pad + 890,
        amount: width - pad - 16,
      }
    : {
        sno: pad + 16,
        date: pad + 92,
        part: pad + 260,
        trips: 0,
        rate: pad + 860,
        amount: width - pad - 16,
      };

  draft.vehicles.forEach((veh) => {
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 22px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Vehicle: ${veh.vehicleNumber || '-'}`, pad, y);
    y += 18;

    // Table header (transparent so watermark shows through)
    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(pad, y, contentW, 46);

    ctx.fillStyle = '#000000';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('S.No', colX.sno, y + 29);
    ctx.fillText('Date', colX.date, y + 29);
    ctx.fillText('Particulars', colX.part, y + 29);
    ctx.textAlign = 'right';
    if (showTrips) ctx.fillText('Trips', colX.trips, y + 29);
    ctx.fillText('Rate', colX.rate, y + 29);
    ctx.fillText('Amount', colX.amount, y + 29);
    y += 46;

    let vehTotal = 0;
    veh.rows.forEach((row, idx) => {
      vehTotal += row.amount;
      ctx.font = '20px Inter, sans-serif';
      const partMaxW = (showTrips ? colX.trips - 60 : colX.rate - 130) - colX.part;
      const lines = wrapText(ctx, row.particulars || '-', partMaxW);
      const rowH = Math.max(46, 20 + lines.length * 26);

      ctx.strokeStyle = '#CBD5E1';
      ctx.strokeRect(pad, y, contentW, rowH);

      ctx.fillStyle = '#000000';
      ctx.textAlign = 'left';
      ctx.fillText(String(idx + 1), colX.sno, y + 30);
      ctx.fillText(row.dateDisplay || '-', colX.date, y + 30);
      lines.forEach((ln, li) => {
        ctx.fillText(ln, colX.part, y + 30 + li * 26);
      });
      ctx.textAlign = 'right';
      if (showTrips) ctx.fillText(String(row.trips), colX.trips, y + 30);
      ctx.fillText(formatINR(row.rate), colX.rate, y + 30);
      ctx.fillText(formatINR(row.amount), colX.amount, y + 30);
      y += rowH;
    });

    // Vehicle subtotal row (transparent so watermark shows through)
    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(pad, y, contentW, 46);
    ctx.fillStyle = '#000000';
    ctx.font = '600 20px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Vehicle subtotal', colX.rate, y + 29);
    ctx.fillText(formatINR(round2(vehTotal)), colX.amount, y + 29);

    y += 74;
  });

  // Summary block
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  y += 38;

  const drawSummaryRow = (label: string, val: string, bold = false) => {
    ctx.fillStyle = '#000000';
    ctx.font = bold ? 'bold 26px Inter, sans-serif' : '22px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, pad, y);
    ctx.fillStyle = '#000000';
    ctx.font = bold ? 'bold 30px Inter, sans-serif' : '600 22px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(val, width - pad, y);
    y += bold ? 46 : 36;
  };

  drawSummaryRow('Total trips', String(draft.totalTrips));
  drawSummaryRow('Subtotal', formatINR(draft.subtotal));
  draft.otherCharges.forEach((ch) => {
    if (ch.label.trim() || ch.amount > 0) {
      drawSummaryRow(ch.label || 'Other charge', formatINR(ch.amount));
    }
  });

  if (draft.addGst) {
    const halfPct = round2(draft.gst.taxPercent / 2);
    const halfAmt = round2(draft.taxAmount / 2);
    drawSummaryRow(`CGST (${halfPct}%) + SGST (${halfPct}%)`, formatINR(draft.taxAmount));
    if (draft.gst.supplierGstin || draft.gst.customerGstin || draft.gst.sacHsn) {
      ctx.fillStyle = '#000000';
      ctx.font = '18px Inter, sans-serif';
      ctx.textAlign = 'left';
      const meta = [
        draft.gst.supplierGstin ? `Supplier GSTIN: ${draft.gst.supplierGstin}` : '',
        draft.gst.customerGstin ? `Customer GSTIN: ${draft.gst.customerGstin}` : '',
        draft.gst.sacHsn ? `SAC/HSN: ${draft.gst.sacHsn}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      ctx.fillText(meta, pad, y);
      y += 28;
    }
    void halfAmt;
  }

  y += 10;
  ctx.strokeStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  y += 42;

  drawSummaryRow('Total', formatINR(draft.total), true);

  // Convert to blob + dataURL
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to generate PNG image.'));
    }, 'image/png');
  });

  const dataUrl = canvas.toDataURL('image/png');
  return {
    dataUrl,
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
