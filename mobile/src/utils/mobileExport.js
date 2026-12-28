import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Directory, File, Paths } from 'expo-file-system';
import { formatCurrency, formatDate } from './formatters';
import { BUSINESS_PROFILE } from '../theme/colors';

const SAVED_DIR_KEY = 'srirama_export_dir_uri';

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
    await localFile.copy(targetDir, { overwrite: true });
  } catch {
    // Fallback: create SAF document & write bytes directly
    const safFile = targetDir.createFile(cleanName, mimeType);
    const bytes = await localFile.bytes();
    await safFile.write(bytes);
  }

  return targetDir.uri;
}

/**
 * Generates an A4 PDF from an HTML string and presents Save to Phone / Open PDF / Share options.
 */
export async function exportHtmlToPdfAndShare(html, filename = 'document.pdf') {
  const { uri } = await Print.printToFileAsync({ html });
  const cleanName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;

  let pdfFile = new File(uri);
  try {
    const destFile = new File(Paths.cache, cleanName);
    await pdfFile.copy(destFile, { overwrite: true });
    pdfFile = destFile;
  } catch {
    // If copy to named cache fails, continue using the Print-generated File directly
  }

  Alert.alert(
    'PDF Ready',
    `${cleanName} has been generated.\n\nTap "Save to Phone" to save it in your Downloads/Documents folder so your device can view it anytime.`,
    [
      {
        text: 'Save to Phone',
        onPress: async () => {
          try {
            const dirUri = await saveFileToPhoneFolder(pdfFile, cleanName, 'application/pdf');
            if (dirUri) {
              Alert.alert(
                'PDF Downloaded!',
                `${cleanName} was saved to your selected phone folder. Open your Files / Downloads app to view it.`
              );
            }
          } catch (err) {
            // Clear cached folder URI in case permission expired and prompt user cleanly
            await AsyncStorage.removeItem(SAVED_DIR_KEY);
            Alert.alert('Save Failed', err?.message || 'Could not save PDF to folder.');
          }
        },
      },
      {
        text: 'Open / Print',
        onPress: async () => {
          try {
            const canPrev = await pdfFile.canPreview({ mimeType: 'application/pdf' });
            if (canPrev) {
              await pdfFile.preview({ mimeType: 'application/pdf', title: cleanName });
            } else {
              await Print.printAsync({ html });
            }
          } catch {
            try {
              await Print.printAsync({ html });
            } catch (e) {
              Alert.alert('Preview Error', e?.message || 'No PDF viewer found on device.');
            }
          }
        },
      },
      {
        text: 'Share',
        onPress: async () => {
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
        },
      },
      { text: 'Close', style: 'cancel' },
    ]
  );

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

  const cleanName = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  const csvFile = new File(Paths.cache, cleanName);
  csvFile.create({ overwrite: true });
  await csvFile.write(csvContent);

  Alert.alert(
    'Excel (CSV) Ready',
    `${cleanName} has been generated.`,
    [
      {
        text: 'Save to Phone',
        onPress: async () => {
          try {
            const dirUri = await saveFileToPhoneFolder(csvFile, cleanName, 'text/csv');
            if (dirUri) {
              Alert.alert('Saved!', `${cleanName} was saved to your selected phone folder.`);
            }
          } catch (err) {
            await AsyncStorage.removeItem(SAVED_DIR_KEY);
            Alert.alert('Save Failed', err?.message || 'Could not save file to folder.');
          }
        },
      },
      {
        text: 'Share',
        onPress: async () => {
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
        },
      },
      { text: 'Close', style: 'cancel' },
    ]
  );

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
 * Builds crisp A4 HTML table report for Sales/Purchase/P&L/Transaction History PDF exports.
 */
export function buildTableReportHtml({ title, subtitle, summaryCards = [], headers = [], rows = [] }) {
  const cardsHtml = summaryCards.length
    ? `<div style="display:flex;gap:10px;margin-bottom:16px;">
        ${summaryCards
          .map(
            (c) => `
          <div style="flex:1;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;">
            <div style="font-size:10px;color:#64748b;font-weight:700;">${c.label}</div>
            <div style="font-size:14px;font-weight:800;color:#0B3C78;margin-top:3px;">${c.value}</div>
          </div>`
          )
          .join('')}
      </div>`
    : '';

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: Arial, sans-serif; padding: 22px; color: #0f172a; font-size: 12px; }
      .top { border-bottom: 2px solid #0B3C78; padding-bottom: 10px; margin-bottom: 14px; }
      h1 { margin: 0; font-size: 18px; color: #0B3C78; }
      .sub { color: #475569; margin-top: 3px; font-size: 11px; }
      table { width: 100%; border-collapse: collapse; margin-top: 6px; }
      th { background: #0B3C78; color: #fff; padding: 7px 8px; text-align: left; font-size: 11px; }
      td { padding: 7px 8px; border-bottom: 1px solid #e2e8f0; font-size: 11px; vertical-align: top; }
    </style>
  </head>
  <body>
    <div class="top">
      <h1>${BUSINESS_PROFILE.storeName} — ${title}</h1>
      <div class="sub">${subtitle || ''}</div>
    </div>
    ${cardsHtml}
    <table>
      <thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.map((r) => `<tr>${r.map((cell) => `<td>${cell ?? ''}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  </body>
  </html>`;
}
