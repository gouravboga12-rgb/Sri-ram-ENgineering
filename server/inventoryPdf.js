import { LOGO_DATA_URI } from './logoBase64.js';

const STORE_PROFILE = {
  storeName: 'Sri Rama Engineering Stores',
  proprietor: 'Mummadi Prashanth Kumar',
  phone: '+91 7993998991',
  email: 'mpc567587@gmail.com',
  address: '4-503, Sagar Road, Haliya (V), Anumula (M), Nalgonda (D) - 508377',
};

const fmtRs = (amount) => {
  const num = Number(amount) || 0;
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return (
    'Rs. ' +
    num.toLocaleString('en-IN', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
};

const fmtQtyNum = (n) => {
  const rounded = Math.round((Number(n) || 0) * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
};

const fmtQtyUnit = (qty, unit) => {
  const q = fmtQtyNum(qty);
  const u = String(unit || '').trim();
  return u ? `${q} ${u}` : q;
};

const fmtDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(String(dateStr).length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const toCloudinaryThumb = (url) => {
  const s = String(url || '').trim();
  if (!s) return '';
  if (s.includes('res.cloudinary.com') && s.includes('/upload/')) {
    return s.replace('/upload/', '/upload/w_96,h_96,c_fill,f_jpg,q_80/');
  }
  return s;
};

async function fetchThumbDataUri(url) {
  const target = toCloudinaryThumb(url);
  if (!target || !/^https?:\/\//i.test(target)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(target, { signal: controller.signal });
    if (!res.ok) return null;
    const ct = String(res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('image/')) return null;
    const format = ct.includes('png') ? 'PNG' : 'JPEG';
    const mime = format === 'PNG' ? 'image/png' : 'image/jpeg';
    const ab = await res.arrayBuffer();
    if (!ab || ab.byteLength === 0 || ab.byteLength > 2 * 1024 * 1024) return null;
    const b64 = Buffer.from(ab).toString('base64');
    return { dataUri: `data:${mime};base64,${b64}`, format };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateInventoryReportPdfBase64({
  periodLabel = 'All Dates',
  rows = [],
  flatLogs = [],
  summary = {},
} = {}) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  let y = 12;

  // Fetch unique product thumbnails in parallel (safe 4s timeout each)
  const uniqueUrls = [...new Set(rows.map((r) => String(r?.imageUrl || '').trim()).filter(Boolean))];
  const thumbMap = new Map();
  await Promise.all(
    uniqueUrls.map(async (u) => {
      const t = await fetchThumbDataUri(u);
      if (t) thumbMap.set(u, t);
    })
  );

  // Header
  try {
    doc.addImage(LOGO_DATA_URI, 'PNG', margin, y, 26, 15);
  } catch {
    // Continue cleanly without logo if decode fails
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(11, 60, 120);
  doc.text(STORE_PROFILE.storeName, margin + 30, y + 4.5);

  doc.setFontSize(9);
  doc.setTextColor(46, 125, 50);
  doc.text(`Prop: ${STORE_PROFILE.proprietor}`, margin + 30, y + 9.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  const addrLines = doc.splitTextToSize(STORE_PROFILE.address, 90);
  doc.text(addrLines, margin + 30, y + 13.5);
  doc.text(`${STORE_PROFILE.phone} | ${STORE_PROFILE.email}`, margin + 30, y + 13.5 + addrLines.length * 3.5);

  // Right badge
  doc.setFillColor(11, 60, 120);
  doc.roundedRect(pageWidth - margin - 42, y, 42, 6.8, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(255, 255, 255);
  doc.text('INVENTORY REPORT', pageWidth - margin - 21, y + 4.6, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text(`Period: ${periodLabel}`, pageWidth - margin, y + 11.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${fmtDate(new Date().toISOString())}`, pageWidth - margin, y + 15.8, {
    align: 'right',
  });

  y += 22;
  doc.setDrawColor(11, 60, 120);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  // 4 KPI Summary Cards
  const kpiGap = 3;
  const kpiW = (contentWidth - kpiGap * 3) / 4;
  const kpis = [
    {
      label: 'Products Moved',
      value: `${summary.movedCount ?? rows.filter((r) => (r.inQty || 0) > 0 || (r.outQty || 0) > 0).length} / ${summary.totalProducts ?? rows.length}`,
      bg: [232, 242, 252],
      border: [198, 220, 244],
      color: [11, 60, 120],
    },
    {
      label: 'Stock In (Purchased)',
      value: fmtRs(summary.totalInValue ?? 0),
      bg: [234, 246, 230],
      border: [203, 231, 195],
      color: [38, 106, 21],
    },
    {
      label: 'Stock Out (Sold)',
      value: fmtRs(summary.totalOutValue ?? 0),
      bg: [253, 236, 236],
      border: [245, 198, 198],
      color: [185, 28, 28],
    },
    {
      label: 'Closing Stock Value',
      value: fmtRs(summary.closingStockValue ?? 0),
      bg: [248, 250, 252],
      border: [203, 213, 225],
      color: [15, 23, 42],
    },
  ];
  kpis.forEach((k, i) => {
    const x = margin + i * (kpiW + kpiGap);
    doc.setFillColor(...k.bg);
    doc.setDrawColor(...k.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, kpiW, 13, 1.8, 1.8, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    doc.text(k.label, x + 2.5, y + 4.8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...k.color);
    doc.text(k.value, x + 2.5, y + 10.2);
  });
  y += 18;

  // Section 1: Product Stock Movement Table (With Photos)
  const colX = {
    num: margin + 2,
    photo: margin + 9,
    desc: margin + 24,
    stockIn: margin + 118,
    stockOut: margin + 142,
    net: margin + 163,
    closing: pageWidth - margin - 2,
  };

  const drawMovementHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(51, 65, 85);
    doc.text('#', colX.num, y + 5);
    doc.text('Photo', colX.photo, y + 5);
    doc.text('Product & Day Details', colX.desc, y + 5);
    doc.text('Stock In', colX.stockIn, y + 5, { align: 'right' });
    doc.text('Stock Out', colX.stockOut, y + 5, { align: 'right' });
    doc.text('Net', colX.net, y + 5, { align: 'right' });
    doc.text('Closing', colX.closing, y + 5, { align: 'right' });
    y += 8.5;
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(11, 60, 120);
  doc.text('Product Stock Movement (With Photos)', margin, y + 3);
  doc.setFontSize(7.8);
  doc.setTextColor(38, 106, 21);
  doc.text(`${rows.length} product(s)`, pageWidth - margin, y + 3, { align: 'right' });
  y += 5.5;

  drawMovementHeader();

  if (rows.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No products match this filter for the selected period.', pageWidth / 2, y + 7, {
      align: 'center',
    });
    y += 14;
  }

  rows.forEach((row, idx) => {
    const prodLogs = Array.isArray(row.logs) ? row.logs.slice(0, 4) : [];
    const extraCount = Array.isArray(row.logs) && row.logs.length > 4 ? row.logs.length - 4 : 0;
    const nameLines = doc.splitTextToSize(String(row.name || 'Item'), 70);
    const meta = [row.brand, row.sku].filter(Boolean).join(' • ');
    const lineCount = nameLines.length + (meta ? 1 : 0) + prodLogs.length + (extraCount > 0 ? 1 : 0);
    const rowH = Math.max(16, lineCount * 3.5 + 5.5);

    if (y + rowH > pageHeight - 16) {
      doc.addPage();
      y = 14;
      drawMovementHeader();
    }

    // #
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    doc.text(String(idx + 1), colX.num, y + 5.5);

    // Photo thumbnail (12x12mm) or clean placeholder
    const thumb = row.imageUrl ? thumbMap.get(String(row.imageUrl).trim()) : null;
    if (thumb) {
      try {
        doc.addImage(thumb.dataUri, thumb.format, colX.photo, y + 1.5, 12, 12);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.2);
        doc.rect(colX.photo, y + 1.5, 12, 12);
      } catch {
        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(colX.photo, y + 1.5, 12, 12, 1, 1, 'FD');
        doc.setFontSize(5.5);
        doc.setTextColor(148, 163, 184);
        doc.text('No Img', colX.photo + 6, y + 8.3, { align: 'center' });
      }
    } else {
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.2);
      doc.roundedRect(colX.photo, y + 1.5, 12, 12, 1, 1, 'FD');
      doc.setFontSize(5.5);
      doc.setTextColor(148, 163, 184);
      doc.text('No Img', colX.photo + 6, y + 8.3, { align: 'center' });
    }

    // Description & sub-lines
    let ty = y + 4.3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(nameLines, colX.desc, ty);
    ty += nameLines.length * 3.5;

    if (meta) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(meta, colX.desc, ty);
      ty += 3.3;
    }

    prodLogs.forEach((l) => {
      const prefix = l.type === 'IN' ? 'IN:' : 'OUT:';
      const sign = l.type === 'IN' ? '+' : '-';
      const txt = doc.splitTextToSize(
        `${prefix} ${l.ref || ''}${l.party ? ` ${l.party}` : ''} (${sign}${fmtQtyUnit(l.qty, row.unit)})`,
        72
      )[0];
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.6);
      doc.setTextColor(l.type === 'IN' ? 38 : 185, l.type === 'IN' ? 106 : 28, l.type === 'IN' ? 21 : 28);
      doc.text(txt, colX.desc, ty);
      ty += 3.2;
    });
    if (extraCount > 0) {
      doc.setFontSize(6.4);
      doc.setTextColor(100, 116, 139);
      doc.text(`+${extraCount} more movement(s)`, colX.desc, ty);
    }

    // Stock In
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    if ((Number(row.inQty) || 0) > 0) {
      doc.setTextColor(38, 106, 21);
      doc.text(`+${fmtQtyUnit(row.inQty, row.unit)}`, colX.stockIn, y + 4.8, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(fmtRs(row.inValue), colX.stockIn, y + 8.3, { align: 'right' });
    } else {
      doc.setTextColor(148, 163, 184);
      doc.text('-', colX.stockIn, y + 5.2, { align: 'right' });
    }

    // Stock Out
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    if ((Number(row.outQty) || 0) > 0) {
      doc.setTextColor(185, 28, 28);
      doc.text(`-${fmtQtyUnit(row.outQty, row.unit)}`, colX.stockOut, y + 4.8, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(fmtRs(row.outValue), colX.stockOut, y + 8.3, { align: 'right' });
    } else {
      doc.setTextColor(148, 163, 184);
      doc.text('-', colX.stockOut, y + 5.2, { align: 'right' });
    }

    // Net
    const net = Math.round(((Number(row.inQty) || 0) - (Number(row.outQty) || 0)) * 100) / 100;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(net >= 0 ? 38 : 185, net >= 0 ? 106 : 28, net >= 0 ? 21 : 28);
    doc.text(`${net >= 0 ? '+' : ''}${fmtQtyUnit(net, row.unit)}`, colX.net, y + 5.2, {
      align: 'right',
    });

    // Closing Stock
    const low = Number(row.stockQty || 0) <= Number(row.minStock ?? 5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(11, 60, 120);
    doc.text(fmtQtyUnit(row.stockQty, row.unit), colX.closing, y + 4.8, { align: 'right' });
    if (low) {
      doc.setFontSize(6.4);
      doc.setTextColor(185, 28, 28);
      doc.text('Low Stock', colX.closing, y + 8.3, { align: 'right' });
    }

    y += rowH;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, y, pageWidth - margin, y);
    y += 1.5;
  });

  // Section 2: Day-Wise In / Out Ledger
  if (Array.isArray(flatLogs) && flatLogs.length > 0) {
    y += 6;
    if (y > pageHeight - 30) {
      doc.addPage();
      y = 14;
    }

    const logX = {
      date: margin + 2,
      type: margin + 24,
      ref: margin + 42,
      prod: margin + 96,
      qty: margin + 158,
      amt: pageWidth - margin - 2,
    };

    const drawLogHeader = () => {
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y, contentWidth, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.3);
      doc.setTextColor(51, 65, 85);
      doc.text('Date', logX.date, y + 4.7);
      doc.text('Type', logX.type, y + 4.7);
      doc.text('Reference & Party', logX.ref, y + 4.7);
      doc.text('Product', logX.prod, y + 4.7);
      doc.text('Qty', logX.qty, y + 4.7, { align: 'right' });
      doc.text('Amount', logX.amt, y + 4.7, { align: 'right' });
      y += 8;
    };

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(11, 60, 120);
    doc.text(`Day-Wise In / Out Ledger (${flatLogs.length})`, margin, y + 3);
    y += 5.5;
    drawLogHeader();

    flatLogs.forEach((l) => {
      if (y > pageHeight - 16) {
        doc.addPage();
        y = 14;
        drawLogHeader();
      }
      const isIn = l.type === 'IN';
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(71, 85, 105);
      doc.text(fmtDate(l.date), logX.date, y + 3.8);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(isIn ? 38 : 185, isIn ? 106 : 28, isIn ? 21 : 28);
      doc.text(isIn ? 'Stock In' : 'Stock Out', logX.type, y + 3.8);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      const refParty = `${l.ref || ''}${l.party ? ` • ${l.party}` : ''}`;
      doc.text(doc.splitTextToSize(refParty, 52)[0] || '-', logX.ref, y + 3.8);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(doc.splitTextToSize(String(l.productName || 'Item'), 42)[0] || '-', logX.prod, y + 3.8);

      doc.setTextColor(isIn ? 38 : 185, isIn ? 106 : 28, isIn ? 21 : 28);
      doc.text(`${isIn ? '+' : '-'}${fmtQtyUnit(l.qty, l.unit)}`, logX.qty, y + 3.8, {
        align: 'right',
      });

      doc.setTextColor(15, 23, 42);
      doc.text(fmtRs(l.amount), logX.amt, y + 3.8, { align: 'right' });

      y += 6;
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.2);
      doc.line(margin, y - 0.8, pageWidth - margin, y - 0.8);
    });
  }

  // Page Numbers & Footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, pageHeight - 10, pageWidth - margin, pageHeight - 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(`${STORE_PROFILE.storeName} — Inventory Audit Printout`, margin, pageHeight - 6);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: 'right' });
  }

  const dataUri = doc.output('datauristring');
  const idx = dataUri.indexOf('base64,');
  return idx >= 0 ? dataUri.slice(idx + 7) : doc.output('base64');
}
