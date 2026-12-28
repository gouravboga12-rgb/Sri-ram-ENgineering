import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { formatCurrency, formatDate } from './formatters';
import { BUSINESS_PROFILE } from '../theme/colors';

/**
 * Generates an A4 PDF from an HTML string and opens the Android Save / Share sheet.
 */
export async function exportHtmlToPdfAndShare(html, filename = 'document.pdf') {
  const { uri } = await Print.printToFileAsync({ html });
  const cleanName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  const srcFile = new File(uri);
  const destFile = new File(Paths.cache, cleanName);
  if (destFile.exists) {
    destFile.delete();
  }
  await srcFile.copy(destFile);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(destFile.uri, {
      mimeType: 'application/pdf',
      dialogTitle: cleanName,
      UTI: 'com.adobe.pdf',
    });
  }
  return destFile.uri;
}

/**
 * Generates a CSV file compatible with Excel and opens the Android Save / Share sheet.
 */
export async function exportCsvAndShare(filename, headers, rows) {
  const escape = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent =
    '\uFEFF' +
    [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');

  const cleanName = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  const csvFile = new File(Paths.cache, cleanName);
  csvFile.create({ overwrite: true });
  csvFile.writeSync(csvContent);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(csvFile.uri, {
      mimeType: 'text/csv',
      dialogTitle: cleanName,
    });
  }
  return csvFile.uri;
}

/**
 * Builds crisp A4 HTML for Sri Rama Engineering Stores Customer Invoice (supports optional GST).
 */
export function buildInvoiceHtml(sale, customer) {
  const subtotal = (sale.items || []).reduce((s, i) => s + Number(i.total || 0), 0);
  const gstPct = Number(sale.gstPercent) || 0;
  const gstAmt = Math.round(subtotal * (gstPct / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + gstAmt) * 100) / 100;
  const balanceDue = Math.max(
    0,
    grandTotal - Number(sale.advanceAdjusted || 0) - Number(sale.paidAmount || 0)
  );

  const itemRows = (sale.items || [])
    .map(
      (item, idx) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">${idx + 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-weight:600;">${item.name}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${item.qty}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatCurrency(item.rate)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">${formatCurrency(item.total)}</td>
      </tr>`
    )
    .join('');

  const gstRows =
    gstPct > 0
      ? `
      <div class="row"><span>Subtotal</span><span>${formatCurrency(subtotal)}</span></div>
      <div class="row"><span>CGST (${gstPct / 2}%)</span><span>${formatCurrency(gstAmt / 2)}</span></div>
      <div class="row"><span>SGST (${gstPct / 2}%)</span><span>${formatCurrency(gstAmt / 2)}</span></div>`
      : '';

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; font-size: 13px; }
      .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0B3C78; padding-bottom: 14px; margin-bottom: 16px; }
      .store { font-size: 20px; font-weight: 800; color: #0B3C78; margin: 0; }
      .prop { color: #2E7D32; font-weight: 700; margin: 3px 0; }
      .badge { display: inline-block; background: #0B3C78; color: #fff; padding: 4px 10px; border-radius: 6px; font-weight: 800; font-size: 11px; }
      .billto { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 16px; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
      th { background: #f1f5f9; text-align: left; padding: 8px; font-size: 12px; }
      .totals { width: 260px; margin-left: auto; border-top: 1px solid #cbd5e1; padding-top: 10px; }
      .row { display: flex; justify-content: space-between; margin-bottom: 6px; }
      .grand { font-size: 15px; font-weight: 800; border-top: 1px solid #cbd5e1; padding-top: 8px; margin-top: 6px; }
      .footer { margin-top: 28px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 10px; }
    </style>
  </head>
  <body>
    <div class="header">
      <div>
        <h1 class="store">${BUSINESS_PROFILE.storeName}</h1>
        <p class="prop">Prop: ${BUSINESS_PROFILE.proprietor}</p>
        <div>${BUSINESS_PROFILE.address}</div>
        <div>${BUSINESS_PROFILE.phone} • ${BUSINESS_PROFILE.email}</div>
      </div>
      <div style="text-align:right;">
        <span class="badge">${gstPct > 0 ? 'TAX INVOICE' : 'INVOICE'}</span>
        <div style="font-size:15px;font-weight:800;margin-top:6px;">${sale.invoiceNo}</div>
        <div style="color:#64748b;font-size:12px;">Date: ${formatDate(sale.date)} (${sale.time || ''})</div>
      </div>
    </div>
    <div class="billto">
      <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;">Bill To</div>
      <div style="font-size:14px;font-weight:700;margin-top:3px;">${sale.customerName}</div>
      ${customer ? `<div style="color:#475569;">${customer.phone} • ${customer.address || ''}</div>` : ''}
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Item Description</th>
          <th style="text-align:right;">Qty</th>
          <th style="text-align:right;">Rate</th>
          <th style="text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>
    <div class="totals">
      ${gstRows}
      <div class="row"><span>Bill Total</span><strong>${formatCurrency(grandTotal)}</strong></div>
      <div class="row"><span>Advance Adjusted</span><span>${formatCurrency(sale.advanceAdjusted)}</span></div>
      <div class="row"><span>Amount Paid</span><span style="color:#2E7D32;font-weight:700;">${formatCurrency(sale.paidAmount)}</span></div>
      <div class="row grand"><span>Balance Due</span><span style="color:${balanceDue > 0 ? '#be123c' : '#2E7D32'};">${formatCurrency(balanceDue)}</span></div>
    </div>
    <div class="footer">Authorized Dealers: ${BUSINESS_PROFILE.brands.join(' • ')}</div>
  </body>
  </html>`;
}

/**
 * Builds crisp A4 HTML for Reports & Transaction History PDF export.
 */
export function buildTableReportHtml({ title, subtitle, summaryCards = [], headers = [], rows = [] }) {
  const cardsHtml = summaryCards
    .map(
      (c) => `
      <div style="flex:1;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;">
        <div style="font-size:11px;color:#64748b;">${c.label}</div>
        <div style="font-size:15px;font-weight:800;color:#0B3C78;margin-top:3px;">${c.value}</div>
      </div>`
    )
    .join('');

  const ths = headers.map((h) => `<th style="padding:8px;background:#f1f5f9;text-align:left;font-size:11px;">${h}</th>`).join('');
  const trs = rows
    .map(
      (r) =>
        `<tr>${r
          .map((cell) => `<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;">${cell}</td>`)
          .join('')}</tr>`
    )
    .join('');

  return `
  <!DOCTYPE html>
  <html>
  <head><meta charset="utf-8" /></head>
  <body style="font-family:Arial,sans-serif;padding:24px;color:#0f172a;">
    <div style="border-bottom:2px solid #0B3C78;padding-bottom:10px;margin-bottom:14px;">
      <div style="font-size:18px;font-weight:800;color:#0B3C78;">${BUSINESS_PROFILE.storeName}</div>
      <div style="font-size:14px;font-weight:700;margin-top:4px;">${title}</div>
      <div style="font-size:11px;color:#64748b;">${subtitle || ''}</div>
    </div>
    ${cardsHtml ? `<div style="display:flex;gap:10px;margin-bottom:16px;">${cardsHtml}</div>` : ''}
    <table style="width:100%;border-collapse:collapse;">
      <thead><tr>${ths}</tr></thead>
      <tbody>${trs}</tbody>
    </table>
  </body>
  </html>`;
}
