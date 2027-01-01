import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Directory, File, Paths } from 'expo-file-system';
import { apiRequest } from '../api/client';
import { showExportReadyDialog } from '../components/ExportReadyModal';
import {
  escapeHtmlText,
  formatCurrency,
  formatDate,
  formatItemsBreakdown,
  formatQtyUnit,
  resolveItemUnit,
} from './formatters';
import { BUSINESS_PROFILE } from '../theme/colors';
import { LOGO_DATA_URI } from '../theme/logoBase64';

const SAVED_DIR_KEY = 'srirama_export_dir_uri';

function sanitizeFilename(filename, ext) {
  const raw = String(filename || 'document').trim();
  const base = raw.toLowerCase().endsWith(ext) ? raw.slice(0, -ext.length) : raw;
  const safe = base.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'document';
  return `${safe}${ext}`;
}

async function writeLocalFileToDir(targetDir, localFile, cleanName, mimeType) {
  try {
    await localFile.copy(targetDir, { overwrite: true });
  } catch {
    const safFile = targetDir.createFile(cleanName, mimeType);
    const bytes = await localFile.bytes();
    await safFile.write(bytes);
  }
}

/**
 * Copies a local File into a user-selected public phone folder (e.g. Downloads / Documents)
 * via Android Storage Access Framework so the device's Files/Downloads app can see & open it.
 */
async function saveFileToPhoneFolder(localFile, cleanName, mimeType) {
  let targetDir = null;
  const savedUri = await AsyncStorage.getItem(SAVED_DIR_KEY);
  if (savedUri) {
    try {
      const candidate = new Directory(savedUri);
      if (candidate.exists) {
        targetDir = candidate;
      }
    } catch {
      targetDir = null;
    }
  }

  if (!targetDir) {
    targetDir = await Directory.pickDirectoryAsync();
    if (targetDir?.uri) {
      await AsyncStorage.setItem(SAVED_DIR_KEY, targetDir.uri);
    }
  }

  if (!targetDir) return null;

  try {
    await writeLocalFileToDir(targetDir, localFile, cleanName, mimeType);
    return targetDir.uri;
  } catch (err) {
    // Saved SAF folder permission may have been revoked; clear cache and prompt once more cleanly
    if (savedUri) {
      await AsyncStorage.removeItem(SAVED_DIR_KEY);
      const repickedDir = await Directory.pickDirectoryAsync();
      if (!repickedDir) return null;
      if (repickedDir.uri) {
        await AsyncStorage.setItem(SAVED_DIR_KEY, repickedDir.uri);
      }
      await writeLocalFileToDir(repickedDir, localFile, cleanName, mimeType);
      return repickedDir.uri;
    }
    throw err;
  }
}

function presentPdfActions(pdfFile, cleanName, htmlForPrintFallback = null) {
  const onSave = async () => {
    try {
      const dirUri = await saveFileToPhoneFolder(pdfFile, cleanName, 'application/pdf');
      if (dirUri) {
        Alert.alert(
          'PDF Downloaded!',
          `${cleanName} was saved to your selected phone folder. Open your Files / Downloads app to view it.`
        );
      }
    } catch (err) {
      await AsyncStorage.removeItem(SAVED_DIR_KEY);
      Alert.alert('Save Failed', err?.message || 'Could not save PDF to folder.');
    }
  };

  const onOpenPrint = async () => {
    try {
      const canPrev = await pdfFile.canPreview({ mimeType: 'application/pdf' });
      if (canPrev) {
        await pdfFile.preview({ mimeType: 'application/pdf', title: cleanName });
      } else if (htmlForPrintFallback) {
        await Print.printAsync({ html: htmlForPrintFallback });
      } else if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(pdfFile.uri, {
          mimeType: 'application/pdf',
          dialogTitle: cleanName,
          UTI: 'com.adobe.pdf',
        });
      }
    } catch {
      try {
        if (htmlForPrintFallback) {
          await Print.printAsync({ html: htmlForPrintFallback });
        } else if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(pdfFile.uri, {
            mimeType: 'application/pdf',
            dialogTitle: cleanName,
            UTI: 'com.adobe.pdf',
          });
        }
      } catch (e) {
        Alert.alert('Preview Error', e?.message || 'No PDF viewer found on device.');
      }
    }
  };

  const onShare = async () => {
    try {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(pdfFile.uri, {
          mimeType: 'application/pdf',
          dialogTitle: cleanName,
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert('Unavailable', 'Sharing is not available on this device.');
      }
    } catch (err) {
      Alert.alert('Share Failed', err?.message || 'Could not share PDF.');
    }
  };

  const shown = showExportReadyDialog({
    kind: 'pdf',
    title: 'PDF Ready',
    filename: cleanName,
    message: 'Tap "Save to Phone" to save it in your Downloads/Documents folder so your device can view it anytime.',
    onSave,
    onOpenPrint,
    onShare,
  });

  if (!shown) {
    Alert.alert('PDF Ready', `${cleanName} has been generated.`, [
      { text: 'Save to Phone', onPress: onSave },
      { text: 'Open / Print', onPress: onOpenPrint },
      { text: 'Share', onPress: onShare },
    ]);
  }
}

/**
 * Generates Invoice PDF on Vercel backend (jsPDF) for instant, hang-free download on Android,
 * falling back to local expo-print only if offline.
 */
export async function downloadInvoicePdfViaBackend(sale, customer = null, itemsList = []) {
  const cleanName = sanitizeFilename(`Invoice_${sale?.invoiceNo || 'bill'}`, '.pdf');
  try {
    const res = await apiRequest('/export/invoice-pdf', {
      method: 'POST',
      body: JSON.stringify({ sale, customer }),
    });
    if (!res?.base64) {
      throw new Error('Empty PDF returned from server');
    }
    const pdfFile = new File(Paths.cache, cleanName);
    pdfFile.create({ overwrite: true });
    await pdfFile.write(res.base64, { encoding: 'base64' });
    presentPdfActions(pdfFile, cleanName, null);
    return pdfFile.uri;
  } catch {
    const html = buildInvoiceHtml(sale, customer, itemsList);
    return exportHtmlToPdfAndShare(html, cleanName);
  }
}

/**
 * Generates an A4 PDF from an HTML string and presents Save to Phone / Open PDF / Share options.
 */
export async function exportHtmlToPdfAndShare(html, filename = 'document.pdf') {
  const cleanName = sanitizeFilename(filename, '.pdf');
  const printPromise = Print.printToFileAsync({ html });
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('PDF generator timed out. Please try again.')), 12000)
  );
  const { uri } = await Promise.race([printPromise, timeoutPromise]);

  let pdfFile = new File(uri);
  try {
    const destFile = new File(Paths.cache, cleanName);
    await pdfFile.copy(destFile, { overwrite: true });
    pdfFile = destFile;
  } catch {
    // If copy to named cache fails, continue using the Print-generated File directly
  }

  presentPdfActions(pdfFile, cleanName, html);
  return pdfFile.uri;
}

/**
 * Generates a CSV file compatible with Excel and presents Save to Phone / Share options.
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

  const cleanName = sanitizeFilename(filename, '.csv');
  const csvFile = new File(Paths.cache, cleanName);
  csvFile.create({ overwrite: true });
  await csvFile.write(csvContent);

  const onSave = async () => {
    try {
      const dirUri = await saveFileToPhoneFolder(csvFile, cleanName, 'text/csv');
      if (dirUri) {
        Alert.alert('Saved!', `${cleanName} was saved to your selected phone folder.`);
      }
    } catch (err) {
      await AsyncStorage.removeItem(SAVED_DIR_KEY);
      Alert.alert('Save Failed', err?.message || 'Could not save file to folder.');
    }
  };

  const onShare = async () => {
    try {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(csvFile.uri, {
          mimeType: 'text/csv',
          dialogTitle: cleanName,
        });
      }
    } catch (err) {
      Alert.alert('Share Failed', err?.message || 'Could not share CSV.');
    }
  };

  const shown = showExportReadyDialog({
    kind: 'csv',
    title: 'Excel (CSV) Ready',
    filename: cleanName,
    message: 'Tap "Save to Phone" to save this spreadsheet file to your Downloads/Documents folder.',
    onSave,
    onShare,
  });

  if (!shown) {
    Alert.alert('Excel (CSV) Ready', `${cleanName} has been generated.`, [
      { text: 'Save to Phone', onPress: onSave },
      { text: 'Share', onPress: onShare },
      { text: 'Close', style: 'cancel' },
    ]);
  }

  return csvFile.uri;
}

/**
 * Builds crisp A4 HTML for Sri Rama Engineering Stores Customer Invoice (supports optional GST).
 */
export function buildInvoiceHtml(sale, customer, itemsList = []) {
  const items = sale.items || [];
  const breakdown = formatItemsBreakdown(items, itemsList);
  const subtotal = items.reduce((s, i) => s + Number(i.total || 0), 0);
  const gstPct = Number(sale.gstPercent) || 0;
  const gstAmt = Math.round(subtotal * (gstPct / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + gstAmt) * 100) / 100;
  const balanceDue = Math.max(
    0,
    grandTotal - Number(sale.advanceAdjusted || 0) - Number(sale.paidAmount || 0)
  );

  const itemRows = items
    .map((item, idx) => {
      const qty = Number(item.qty) || 0;
      const rate = Number(item.rate) || 0;
      const lineTotal = Number(item.total) || qty * rate;
      const qtyLabel = formatQtyUnit(qty, resolveItemUnit(item, itemsList));
      return `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">${idx + 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">
          <div style="font-weight:700;color:#0f172a;">${escapeHtmlText(item.name)}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtmlText(qtyLabel)} × ${escapeHtmlText(formatCurrency(rate))} = ${escapeHtmlText(formatCurrency(lineTotal))}</div>
        </td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;white-space:nowrap;">${escapeHtmlText(qtyLabel)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${escapeHtmlText(formatCurrency(rate))}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">${escapeHtmlText(formatCurrency(lineTotal))}</td>
      </tr>`;
    })
    .join('');

  const gstRows =
    gstPct > 0
      ? `
      <div class="row"><span>Subtotal</span><span>${escapeHtmlText(formatCurrency(subtotal))}</span></div>
      <div class="row"><span>CGST (${gstPct / 2}%)</span><span>${escapeHtmlText(formatCurrency(gstAmt / 2))}</span></div>
      <div class="row"><span>SGST (${gstPct / 2}%)</span><span>${escapeHtmlText(formatCurrency(gstAmt / 2))}</span></div>`
      : '';

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; font-size: 13px; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0B3C78; padding-bottom: 14px; margin-bottom: 16px; gap: 16px; }
      .brand { display: flex; align-items: flex-start; gap: 12px; }
      .logo { height: 52px; width: auto; object-fit: contain; }
      .store { font-size: 19px; font-weight: 800; color: #0B3C78; margin: 0; }
      .prop { color: #2E7D32; font-weight: 700; margin: 3px 0; font-size: 12px; }
      .meta { font-size: 11px; color: #475569; line-height: 1.4; }
      .badge { display: inline-block; background: #0B3C78; color: #fff; padding: 4px 10px; border-radius: 6px; font-weight: 800; font-size: 11px; }
      .billto { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 16px; }
      .items-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
      .pill { font-size: 11px; font-weight: 700; color: #266A15; background: #EAF6E6; border: 1px solid #CBE7C3; padding: 3px 10px; border-radius: 999px; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
      th { background: #f1f5f9; text-align: left; padding: 8px; font-size: 12px; color: #334155; }
      .tfoot td { padding: 8px; background: #f8fafc; border-top: 2px solid #cbd5e1; font-weight: 800; color: #0B3C78; }
      .totals { width: 270px; margin-left: auto; border-top: 1px solid #cbd5e1; padding-top: 10px; }
      .row { display: flex; justify-content: space-between; margin-bottom: 6px; }
      .grand { font-size: 15px; font-weight: 800; border-top: 1px solid #cbd5e1; padding-top: 8px; margin-top: 6px; }
      .footer { margin-top: 28px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 10px; }
    </style>
  </head>
  <body>
    <div class="header">
      <div class="brand">
        <img src="${LOGO_DATA_URI}" class="logo" alt="Logo" />
        <div>
          <h1 class="store">${escapeHtmlText(BUSINESS_PROFILE.storeName)}</h1>
          <p class="prop">Prop: ${escapeHtmlText(BUSINESS_PROFILE.proprietor)}</p>
          <div class="meta">${escapeHtmlText(BUSINESS_PROFILE.address)}</div>
          <div class="meta">${escapeHtmlText(BUSINESS_PROFILE.phone)} • ${escapeHtmlText(BUSINESS_PROFILE.email)}</div>
        </div>
      </div>
      <div style="text-align:right;flex-shrink:0;">
        <span class="badge">${gstPct > 0 ? 'TAX INVOICE' : 'INVOICE'}</span>
        <div style="font-size:15px;font-weight:800;margin-top:6px;">${escapeHtmlText(sale.invoiceNo)}</div>
        <div style="color:#64748b;font-size:11px;margin-top:2px;">Date: ${escapeHtmlText(formatDate(sale.date))}${sale.time ? ` (${escapeHtmlText(sale.time)})` : ''}</div>
      </div>
    </div>
    <div class="billto">
      <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;">Bill To</div>
      <div style="font-size:14px;font-weight:700;margin-top:3px;">${escapeHtmlText(sale.customerName)}</div>
      ${customer ? `<div style="color:#475569;margin-top:2px;">${escapeHtmlText(customer.phone)}${customer.address ? ` • ${escapeHtmlText(customer.address)}` : ''}</div>` : ''}
    </div>
    <div class="items-head">
      <strong style="font-size:12px;color:#0B3C78;">Particulars / Items Breakdown</strong>
      <span class="pill">${escapeHtmlText(breakdown.summaryLabel)}</span>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width:28px;">#</th>
          <th>Item Description</th>
          <th style="text-align:right;width:54px;">Qty</th>
          <th style="text-align:right;width:84px;">Rate</th>
          <th style="text-align:right;width:94px;">Total</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
      <tfoot>
        <tr class="tfoot">
          <td colspan="2">Total (${breakdown.count} ${breakdown.count === 1 ? 'item' : 'items'})</td>
          <td style="text-align:right;">${breakdown.totalQty}</td>
          <td></td>
          <td style="text-align:right;">${escapeHtmlText(formatCurrency(subtotal))}</td>
        </tr>
      </tfoot>
    </table>
    <div class="totals">
      ${gstRows}
      <div class="row"><span>Bill Total</span><strong>${escapeHtmlText(formatCurrency(grandTotal))}</strong></div>
      <div class="row"><span>Advance Adjusted</span><span>${escapeHtmlText(formatCurrency(sale.advanceAdjusted))}</span></div>
      <div class="row"><span>Amount Paid</span><span style="color:#2E7D32;font-weight:700;">${escapeHtmlText(formatCurrency(sale.paidAmount))}</span></div>
      <div class="row grand"><span>Balance Due</span><span style="color:${balanceDue > 0 ? '#be123c' : '#2E7D32'};">${escapeHtmlText(formatCurrency(balanceDue))}</span></div>
    </div>
    <div class="footer">Authorized Dealers: ${escapeHtmlText(BUSINESS_PROFILE.brands.join(' • '))}</div>
  </body>
  </html>`;
}

/**
 * Builds crisp A4 HTML table report for Sales/Purchase/P&L/Transaction History PDF exports.
 */
export function buildTableReportHtml({ title, subtitle, summaryCards = [], headers = [], rows = [] }) {
  const cardsHtml = summaryCards.length
    ? `<div style="display:flex;gap:10px;margin-bottom:16px;">
        ${summaryCards
          .map(
            (c) => `
          <div style="flex:1;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;">
            <div style="font-size:10px;color:#64748b;font-weight:700;">${escapeHtmlText(c.label)}</div>
            <div style="font-size:14px;font-weight:800;color:#0B3C78;margin-top:3px;">${escapeHtmlText(c.value)}</div>
          </div>`
          )
          .join('')}
      </div>`
    : '';

  const renderCell = (cell) => {
    if (cell && typeof cell === 'object' && '__html' in cell) {
      return cell.__html || '';
    }
    return escapeHtmlText(cell ?? '');
  };

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: Arial, sans-serif; padding: 22px; color: #0f172a; font-size: 12px; }
      .top { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0B3C78; padding-bottom: 12px; margin-bottom: 14px; gap: 12px; }
      .brand { display: flex; align-items: center; gap: 12px; }
      .logo { height: 44px; width: auto; object-fit: contain; }
      h1 { margin: 0; font-size: 17px; color: #0B3C78; }
      .meta { font-size: 10.5px; color: #475569; margin-top: 2px; }
      .sub { color: #0B3C78; font-weight: 700; font-size: 11px; text-align: right; }
      table { width: 100%; border-collapse: collapse; margin-top: 6px; }
      th { background: #0B3C78; color: #fff; padding: 7px 8px; text-align: left; font-size: 11px; }
      td { padding: 7px 8px; border-bottom: 1px solid #e2e8f0; font-size: 11px; vertical-align: top; }
    </style>
  </head>
  <body>
    <div class="top">
      <div class="brand">
        <img src="${LOGO_DATA_URI}" class="logo" alt="Logo" />
        <div>
          <h1>${escapeHtmlText(BUSINESS_PROFILE.storeName)} — ${escapeHtmlText(title)}</h1>
          <div class="meta">Prop: ${escapeHtmlText(BUSINESS_PROFILE.proprietor)} • ${escapeHtmlText(BUSINESS_PROFILE.phone)}</div>
        </div>
      </div>
      <div class="sub">${escapeHtmlText(subtitle || '')}</div>
    </div>
    ${cardsHtml}
    <table>
      <thead><tr>${headers.map((h) => `<th>${escapeHtmlText(h)}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.map((r) => `<tr>${r.map((cell) => `<td>${renderCell(cell)}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  </body>
  </html>`;
}

/**
 * Generates crisp A4 HTML fallback for Inventory Report (with product photo thumbnails).
 */
export function buildInventoryReportHtml({
  periodLabel = 'All Dates',
  rows = [],
  flatLogs = [],
  summary = {},
}) {
  const movedRows = rows.map((r, i) => {
    const net = Math.round(((Number(r.inQty) || 0) - (Number(r.outQty) || 0)) * 100) / 100;
    const u = String(r.unit || '').trim();
    const imgHtml = r.imageUrl
      ? `<img src="${escapeHtmlText(r.imageUrl)}" style="width:38px;height:38px;object-fit:cover;border-radius:6px;border:1px solid #cbd5e1;" />`
      : `<div style="width:38px;height:38px;border-radius:6px;border:1px solid #cbd5e1;background:#f1f5f9;color:#94a3b8;font-size:8px;display:flex;align-items:center;justify-content:center;">No Img</div>`;
    const logsHtml = (r.logs || [])
      .slice(0, 4)
      .map(
        (l) =>
          `<div style="font-size:9.5px;color:${l.type === 'IN' ? '#266A15' : '#b91c1c'};margin-top:2px;">• ${l.type}: ${escapeHtmlText(l.ref)} ${escapeHtmlText(l.party)} (${l.type === 'IN' ? '+' : '-'}${escapeHtmlText(formatQtyUnit(l.qty, u))})</div>`
      )
      .join('');
    return `
      <tr>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;color:#64748b;">${i + 1}</td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;">${imgHtml}</td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;">
          <div style="font-weight:700;color:#0f172a;">${escapeHtmlText(r.name)}</div>
          <div style="font-size:10px;color:#64748b;">${escapeHtmlText([r.brand, r.sku].filter(Boolean).join(' • '))}</div>
          ${logsHtml}
        </td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;color:#266A15;font-weight:700;white-space:nowrap;">${Number(r.inQty) > 0 ? `+${escapeHtmlText(formatQtyUnit(r.inQty, u))}<div style="font-size:9.5px;color:#64748b;font-weight:400;">${escapeHtmlText(formatCurrency(r.inValue))}</div>` : '-'}</td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;color:#b91c1c;font-weight:700;white-space:nowrap;">${Number(r.outQty) > 0 ? `-${escapeHtmlText(formatQtyUnit(r.outQty, u))}<div style="font-size:9.5px;color:#64748b;font-weight:400;">${escapeHtmlText(formatCurrency(r.outValue))}</div>` : '-'}</td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:800;color:${net >= 0 ? '#266A15' : '#b91c1c'};white-space:nowrap;">${net >= 0 ? '+' : ''}${escapeHtmlText(formatQtyUnit(net, u))}</td>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:800;color:#0B3C78;white-space:nowrap;">${escapeHtmlText(formatQtyUnit(r.stockQty, u))}</td>
      </tr>`;
  }).join('');

  const logRows = (flatLogs || [])
    .map((l) => {
      const isIn = l.type === 'IN';
      return `
      <tr>
        <td style="padding:5px 6px;border-bottom:1px solid #f1f5f9;white-space:nowrap;">${escapeHtmlText(formatDate(l.date))}</td>
        <td style="padding:5px 6px;border-bottom:1px solid #f1f5f9;font-weight:700;color:${isIn ? '#266A15' : '#b91c1c'};">${isIn ? 'Stock In' : 'Stock Out'}</td>
        <td style="padding:5px 6px;border-bottom:1px solid #f1f5f9;">${escapeHtmlText(l.ref)}${l.party ? ` • ${escapeHtmlText(l.party)}` : ''}</td>
        <td style="padding:5px 6px;border-bottom:1px solid #f1f5f9;font-weight:600;">${escapeHtmlText(l.productName)}</td>
        <td style="padding:5px 6px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:700;color:${isIn ? '#266A15' : '#b91c1c'};white-space:nowrap;">${isIn ? '+' : '-'}${escapeHtmlText(formatQtyUnit(l.qty, l.unit))}</td>
        <td style="padding:5px 6px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:700;white-space:nowrap;">${escapeHtmlText(formatCurrency(l.amount))}</td>
      </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
  <html><head><meta charset="utf-8" /><style>
    body { font-family: Arial, sans-serif; padding: 20px; color: #0f172a; font-size: 11px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0B3C78; padding-bottom: 10px; margin-bottom: 12px; gap: 12px; }
    .brand { display: flex; align-items: center; gap: 10px; }
    .logo { height: 42px; width: auto; }
    .badge { display: inline-block; background: #0B3C78; color: #fff; padding: 3px 9px; border-radius: 5px; font-weight: 800; font-size: 10px; }
    .cards { display: flex; gap: 8px; margin-bottom: 14px; }
    .card { flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 7px; padding: 7px 9px; }
    .clbl { font-size: 9px; color: #64748b; font-weight: 700; }
    .cval { font-size: 12.5px; color: #0B3C78; font-weight: 800; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th { background: #f1f5f9; color: #334155; padding: 6px; text-align: left; font-size: 10px; border-bottom: 1px solid #cbd5e1; }
    h2 { font-size: 11px; color: #0B3C78; text-transform: uppercase; margin: 12px 0 6px; }
  </style></head>
  <body>
    <div class="top">
      <div class="brand">
        <img src="${LOGO_DATA_URI}" class="logo" alt="Logo" />
        <div>
          <div style="font-size:16px;font-weight:800;color:#0B3C78;">${escapeHtmlText(BUSINESS_PROFILE.storeName)}</div>
          <div style="font-size:10px;color:#2E7D32;font-weight:700;">Prop: ${escapeHtmlText(BUSINESS_PROFILE.proprietor)}</div>
          <div style="font-size:9.5px;color:#475569;">${escapeHtmlText(BUSINESS_PROFILE.phone)} • ${escapeHtmlText(BUSINESS_PROFILE.email)}</div>
        </div>
      </div>
      <div style="text-align:right;">
        <span class="badge">INVENTORY REPORT</span>
        <div style="font-weight:700;margin-top:5px;">Period: ${escapeHtmlText(periodLabel)}</div>
      </div>
    </div>
    <div class="cards">
      <div class="card"><div class="clbl">Products Moved</div><div class="cval">${summary.movedCount ?? 0} / ${summary.totalProducts ?? rows.length}</div></div>
      <div class="card"><div class="clbl">Stock In (Purchased)</div><div class="cval" style="color:#266A15;">${escapeHtmlText(formatCurrency(summary.totalInValue ?? 0))}</div></div>
      <div class="card"><div class="clbl">Stock Out (Sold)</div><div class="cval" style="color:#b91c1c;">${escapeHtmlText(formatCurrency(summary.totalOutValue ?? 0))}</div></div>
      <div class="card"><div class="clbl">Closing Stock Value</div><div class="cval">${escapeHtmlText(formatCurrency(summary.closingStockValue ?? 0))}</div></div>
    </div>
    <h2>Product Stock Movement (With Photos)</h2>
    <table>
      <thead><tr><th>#</th><th>Photo</th><th>Product &amp; Day Details</th><th style="text-align:right;">Stock In</th><th style="text-align:right;">Stock Out</th><th style="text-align:right;">Net</th><th style="text-align:right;">Closing</th></tr></thead>
      <tbody>${movedRows || '<tr><td colspan="7" style="padding:12px;text-align:center;color:#64748b;">No movements in this period.</td></tr>'}</tbody>
    </table>
    ${logRows ? `<h2>Day-Wise In / Out Ledger</h2><table><thead><tr><th>Date</th><th>Type</th><th>Ref &amp; Party</th><th>Product</th><th style="text-align:right;">Qty</th><th style="text-align:right;">Amount</th></tr></thead><tbody>${logRows}</tbody></table>` : ''}
  </body></html>`;
}

/**
 * Generates Inventory Report PDF (with product photos) on Vercel backend (open-source jsPDF),
 * falling back to local HTML PDF if offline.
 */
export async function downloadInventoryPdfViaBackend({
  periodLabel = 'All Dates',
  rows = [],
  flatLogs = [],
  summary = {},
  filename = 'Inventory_Report.pdf',
}) {
  const cleanName = sanitizeFilename(filename, '.pdf');
  try {
    const res = await apiRequest('/export/inventory-pdf', {
      method: 'POST',
      body: JSON.stringify({ periodLabel, rows, flatLogs, summary }),
    });
    if (!res?.base64) {
      throw new Error('Empty PDF returned from server');
    }
    const pdfFile = new File(Paths.cache, cleanName);
    pdfFile.create({ overwrite: true });
    await pdfFile.write(res.base64, { encoding: 'base64' });
    presentPdfActions(pdfFile, cleanName, null);
    return pdfFile.uri;
  } catch {
    const html = buildInventoryReportHtml({ periodLabel, rows, flatLogs, summary });
    return exportHtmlToPdfAndShare(html, cleanName);
  }
}
