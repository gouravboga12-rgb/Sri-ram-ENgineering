export const formatCurrency = (amount) => {
  const num = Number(amount) || 0;
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return (
    '₹' +
    num.toLocaleString('en-IN', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const getTodayISO = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const compareNewestFirst = (a, b) => {
  const da = a?.date || '';
  const db = b?.date || '';
  if (da !== db) return da < db ? 1 : -1;
  const ca = a?.createdAt || a?.id || '';
  const cb = b?.createdAt || b?.id || '';
  if (ca !== cb) return ca < cb ? 1 : -1;
  return 0;
};

export const isWithinDatePreset = (dateStr, preset, customRange) => {
  if (!dateStr) return true;
  if (preset === 'All') return true;
  const todayStr = getTodayISO();
  const target = new Date(dateStr + 'T00:00:00');
  const ref = new Date(todayStr + 'T23:59:59');

  if (preset === 'Today') return dateStr === todayStr;
  if (preset === 'Yesterday') {
    const y = new Date(ref);
    y.setDate(ref.getDate() - 1);
    return dateStr === y.toISOString().split('T')[0];
  }
  if (preset === 'This Week') {
    const w = new Date(ref);
    w.setDate(ref.getDate() - 7);
    return target >= w && target <= ref;
  }
  if (preset === 'This Month') {
    return dateStr.startsWith(todayStr.slice(0, 7));
  }
  if (preset === 'This Year') {
    return dateStr.startsWith(todayStr.slice(0, 4));
  }
  if (preset === 'Custom' && customRange?.start && customRange?.end) {
    return dateStr >= customRange.start && dateStr <= customRange.end;
  }
  return true;
};

export const escapeHtmlText = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const formatItemsBreakdown = (items = []) => {
  const list = Array.isArray(items) ? items : [];
  const count = list.length;
  const totalQty = list.reduce((sum, i) => sum + (Number(i?.qty) || 0), 0);
  if (count === 0) {
    return {
      count: 0,
      totalQty: 0,
      summaryLabel: '0 items',
      text: '0 items',
      html: '<span style="color:#64748b;">0 items</span>',
    };
  }
  const summaryLabel = `${count} ${count === 1 ? 'item' : 'items'} (Qty: ${totalQty})`;
  const lineTexts = list.map((i) => {
    const qty = Number(i?.qty) || 0;
    const rate = Number(i?.rate) || 0;
    const lineTotal = Number(i?.total) || qty * rate;
    return `${i?.name || 'Item'}: ${qty} × ${formatCurrency(rate)} = ${formatCurrency(lineTotal)}`;
  });
  const text = `${summaryLabel} — ${lineTexts.join('; ')}`;
  const html = `<div style="font-weight:700;color:#0B3C78;margin-bottom:2px;">${escapeHtmlText(summaryLabel)}</div>${list
    .map((i) => {
      const qty = Number(i?.qty) || 0;
      const rate = Number(i?.rate) || 0;
      const lineTotal = Number(i?.total) || qty * rate;
      return `<div style="color:#334155;font-size:10.5px;line-height:1.35;">• ${escapeHtmlText(i?.name || 'Item')}: ${qty} × ${escapeHtmlText(formatCurrency(rate))} = <strong>${escapeHtmlText(formatCurrency(lineTotal))}</strong></div>`;
    })
    .join('')}`;
  return { count, totalQty, summaryLabel, text, html };
};
