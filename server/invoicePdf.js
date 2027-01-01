import { LOGO_DATA_URI } from './logoBase64.js';

const STORE_PROFILE = {
  storeName: 'Sri Rama Engineering Stores',
  proprietor: 'Mummadi Prashanth Kumar',
  phone: '+91 7993998991',
  email: 'mpc567587@gmail.com',
  address: '4-503, Sagar Road, Haliya (V), Anumula (M), Nalgonda (D) - 508377',
  brands: ['MELGO', 'NESA Submersible Pumps', 'Lubi Pumps', 'Sudhakar Pipes and Fittings'],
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

const fmtDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export async function generateInvoicePdfBase64(sale, customer = null) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 14;

  // Logo + Store Header
  try {
    doc.addImage(LOGO_DATA_URI, 'PNG', margin, y, 28, 16);
  } catch {
    // Proceed even if image decode fails
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(11, 60, 120);
  doc.text(STORE_PROFILE.storeName, margin + 32, y + 5);

  doc.setFontSize(9.5);
  doc.setTextColor(46, 125, 50);
  doc.text(`Prop: ${STORE_PROFILE.proprietor}`, margin + 32, y + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  const addrLines = doc.splitTextToSize(STORE_PROFILE.address, 95);
  doc.text(addrLines, margin + 32, y + 14.5);
  doc.text(`${STORE_PROFILE.phone} | ${STORE_PROFILE.email}`, margin + 32, y + 14.5 + addrLines.length * 3.8);

  // Invoice Badge & No (Top Right)
  const gstPct = Number(sale.gstPercent) || 0;
  const badgeText = gstPct > 0 ? 'TAX INVOICE' : 'INVOICE';
  doc.setFillColor(11, 60, 120);
  doc.roundedRect(pageWidth - margin - 30, y, 30, 6.5, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(badgeText, pageWidth - margin - 15, y + 4.4, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(String(sale.invoiceNo || ''), pageWidth - margin, y + 12, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Date: ${fmtDate(sale.date)}${sale.time ? ` (${sale.time})` : ''}`,
    pageWidth - margin,
    y + 17,
    { align: 'right' }
  );

  y = Math.max(y + 23, y + 17 + addrLines.length * 3.8);
  doc.setDrawColor(11, 60, 120);
  doc.setLineWidth(0.6);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // Bill To Card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentWidth, customer ? 19 : 14, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('BILL TO', margin + 4, y + 5);

  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(String(sale.customerName || 'Walk-in Customer'), margin + 4, y + 10.5);

  if (customer) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const contact = `${customer.phone || ''}${customer.address ? ` | ${customer.address}` : ''}`;
    doc.text(contact, margin + 4, y + 15.5);
    y += 24;
  } else {
    y += 19;
  }

  // Items Breakdown Header
  const formatQtyNum = (n) => {
    const rounded = Math.round((Number(n) || 0) * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded);
  };
  const fmtQtyWithUnit = (qty, unit) => {
    const q = formatQtyNum(qty);
    const u = String(unit || '').trim();
    return u ? `${q} ${u}` : q;
  };

  const items = Array.isArray(sale.items) ? sale.items : [];
  const totalQty = items.reduce((s, i) => s + (Number(i.qty) || 0), 0);
  const nonEmptyUnits = [...new Set(items.map((i) => String(i.unit || '').trim()).filter(Boolean))];
  const sharedUnit = nonEmptyUnits.length === 1 && items.every((i) => String(i.unit || '').trim() === nonEmptyUnits[0])
    ? nonEmptyUnits[0]
    : '';
  const totalQtyLabel = fmtQtyWithUnit(totalQty, sharedUnit);
  const countLabel = `${items.length} ${items.length === 1 ? 'item' : 'items'} (Total Qty: ${totalQtyLabel})`;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(11, 60, 120);
  doc.text('Particulars / Items Breakdown', margin, y + 4);

  doc.setTextColor(38, 106, 21);
  doc.text(countLabel, pageWidth - margin, y + 4, { align: 'right' });
  y += 7;

  // Table Columns: # | Item Description | Qty | Rate | Total
  const colX = {
    num: margin + 2,
    desc: margin + 12,
    qty: margin + 122,
    rate: margin + 150,
    total: pageWidth - margin - 2,
  };

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('#', colX.num, y + 5.4);
  doc.text('Item Description', colX.desc, y + 5.4);
  doc.text('Qty', colX.qty, y + 5.4, { align: 'right' });
  doc.text('Rate', colX.rate, y + 5.4, { align: 'right' });
  doc.text('Total', colX.total, y + 5.4, { align: 'right' });
  y += 9;

  items.forEach((item, idx) => {
    if (y > 255) {
      doc.addPage();
      y = 18;
    }
    const qty = Number(item.qty) || 0;
    const rate = Number(item.rate) || 0;
    const lineTotal = Number(item.total) || qty * rate;
    const qtyLabel = fmtQtyWithUnit(qty, item.unit);
    const nameLines = doc.splitTextToSize(String(item.name || 'Item'), 76);
    const subText = `${qtyLabel} x ${fmtRs(rate)} = ${fmtRs(lineTotal)}`;
    const rowHeight = Math.max(10, nameLines.length * 4.2 + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(String(idx + 1), colX.num, y + 4.5);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(nameLines, colX.desc, y + 4.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(subText, colX.desc, y + 4.5 + nameLines.length * 4.2);

    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(qtyLabel, colX.qty, y + 4.5, { align: 'right' });
    doc.text(fmtRs(rate), colX.rate, y + 4.5, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.text(fmtRs(lineTotal), colX.total, y + 4.5, { align: 'right' });

    y += rowHeight;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, y, pageWidth - margin, y);
    y += 1.5;
  });

  // Table Footer Row
  const subtotal = items.reduce((s, i) => s + Number(i.total || 0), 0);
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, contentWidth, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(11, 60, 120);
  doc.text(`Total (${items.length} ${items.length === 1 ? 'item' : 'items'})`, colX.num, y + 5.4);
  doc.text(totalQtyLabel, colX.qty, y + 5.4, { align: 'right' });
  doc.text(fmtRs(subtotal), colX.total, y + 5.4, { align: 'right' });
  y += 14;

  // Totals Section (Right Aligned)
  if (y > 235) {
    doc.addPage();
    y = 20;
  }
  const gstAmt = Math.round(subtotal * (gstPct / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + gstAmt) * 100) / 100;
  const advAdj = Number(sale.advanceAdjusted || 0);
  const paidAmt = Number(sale.paidAmount || 0);
  const balanceDue = Math.max(0, grandTotal - advAdj - paidAmt);

  const labelX = pageWidth - margin - 65;
  const valX = pageWidth - margin;

  const drawTotalRow = (label, value, bold = false, rgb = [15, 23, 42]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10 : 9);
    doc.setTextColor(...rgb);
    doc.text(label, labelX, y);
    doc.text(value, valX, y, { align: 'right' });
    y += 5.5;
  };

  if (gstPct > 0) {
    drawTotalRow('Subtotal', fmtRs(subtotal));
    drawTotalRow(`CGST (${gstPct / 2}%)`, fmtRs(gstAmt / 2));
    drawTotalRow(`SGST (${gstPct / 2}%)`, fmtRs(gstAmt / 2));
  }
  drawTotalRow('Bill Total', fmtRs(grandTotal), true, [11, 60, 120]);
  drawTotalRow('Advance Adjusted', fmtRs(advAdj));
  drawTotalRow('Amount Paid', fmtRs(paidAmt), true, [46, 125, 50]);

  doc.setDrawColor(203, 213, 225);
  doc.line(labelX, y - 2, valX, y - 2);
  y += 2;
  drawTotalRow(
    'Balance Due',
    fmtRs(balanceDue),
    true,
    balanceDue > 0 ? [190, 18, 60] : [46, 125, 50]
  );

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, 278, pageWidth - margin, 278);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Authorized Dealers: ${STORE_PROFILE.brands.join(' | ')}`,
    pageWidth / 2,
    283,
    { align: 'center' }
  );

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer).toString('base64');
}
