export const formatCurrency = (amount) => {
  const num = Number(amount) || 0;
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return '₹' + num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  });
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

export const getNowTime = () => {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

export const computeBillStatus = (total, paid, advance = 0) => {
  const settled = (Number(paid) || 0) + (Number(advance) || 0);
  if (settled >= (Number(total) || 0) && total > 0) return 'Paid';
  if (settled > 0) return 'Partial';
  return 'Pending';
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

  if (preset === 'Today') {
    return dateStr === todayStr;
  }
  if (preset === 'Yesterday') {
    const y = new Date(ref);
    y.setDate(ref.getDate() - 1);
    return dateStr === y.toISOString().split('T')[0];
  }
  if (preset === 'This Week') {
    const weekAgo = new Date(ref);
    weekAgo.setDate(ref.getDate() - 7);
    return target >= weekAgo && target <= ref;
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

export const UNIT_SUGGESTIONS = ['pcs', 'meters', 'feet', 'kg', 'roll', 'coil', 'box', 'set', 'ltr'];

export const formatQtyNumber = (qty) => {
  const n = Math.round((Number(qty) || 0) * 100) / 100;
  return Number.isInteger(n) ? String(n) : String(n);
};

export const resolveItemUnit = (line, itemsList = []) => {
  if (!line) return '';
  if (Array.isArray(itemsList) && itemsList.length > 0) {
    if (line.itemId) {
      const byId = itemsList.find((it) => it?.id === line.itemId);
      if (byId && String(byId.unit || '').trim()) return String(byId.unit).trim();
    }
    const key = String(line.name || '').trim().toLowerCase();
    if (key) {
      const byName = itemsList.find((it) => String(it?.name || '').trim().toLowerCase() === key);
      if (byName && String(byName.unit || '').trim()) return String(byName.unit).trim();
    }
  }
  return String(line.unit || '').trim();
};

export const formatQtyUnit = (qty, unit = '') => {
  const q = formatQtyNumber(qty);
  const u = String(unit || '').trim();
  return u ? `${q} ${u}` : q;
};

export const formatItemsBreakdown = (items = [], itemsList = []) => {
  const list = Array.isArray(items) ? items : [];
  const count = list.length;
  const totalQty = list.reduce((sum, i) => sum + (Number(i?.qty) || 0), 0);
  if (count === 0) {
    return { count: 0, totalQty: 0, summaryLabel: '0 items', text: '0 items' };
  }
  const units = list.map((i) => resolveItemUnit(i, itemsList));
  const uniqueUnits = [...new Set(units.filter(Boolean))];
  const sharedUnit =
    uniqueUnits.length === 1 && units.every((u) => u === uniqueUnits[0]) ? uniqueUnits[0] : '';
  const qtyLabel = sharedUnit ? formatQtyUnit(totalQty, sharedUnit) : `Qty: ${formatQtyNumber(totalQty)}`;
  const summaryLabel = `${count} ${count === 1 ? 'item' : 'items'} (${qtyLabel})`;
  const lineTexts = list.map((i, idx) => {
    const qty = Number(i?.qty) || 0;
    const rate = Number(i?.rate) || 0;
    const lineTotal = Number(i?.total) || qty * rate;
    return `${i?.name || 'Item'}: ${formatQtyUnit(qty, units[idx])} × ${formatCurrency(rate)} = ${formatCurrency(lineTotal)}`;
  });
  return {
    count,
    totalQty,
    summaryLabel,
    text: `${summaryLabel} — ${lineTexts.join('; ')}`,
  };
};

export const computeTradingProfit = (salesList = [], itemsList = [], expensesList = []) => {
  const byId = new Map();
  const byName = new Map();
  (itemsList || []).forEach((it) => {
    const rate = Number(it?.purchaseRate) || 0;
    if (it?.id) byId.set(it.id, rate);
    const key = String(it?.name || '').trim().toLowerCase();
    if (key) byName.set(key, rate);
  });

  let revenue = 0;
  let soldGoodsCost = 0;
  (salesList || []).forEach((s) => {
    revenue += Number(s?.total) || 0;
    (s?.items || []).forEach((line) => {
      const qty = Number(line?.qty) || 0;
      const rate = byId.has(line?.itemId)
        ? byId.get(line.itemId)
        : byName.get(String(line?.name || '').trim().toLowerCase()) || 0;
      soldGoodsCost += qty * rate;
    });
  });

  revenue = Math.round(revenue * 100) / 100;
  soldGoodsCost = Math.round(soldGoodsCost * 100) / 100;
  const grossProfit = Math.round((revenue - soldGoodsCost) * 100) / 100;
  const marginPct = revenue > 0 ? Math.round((grossProfit / revenue) * 1000) / 10 : 0;
  const operatingExpenses =
    Math.round((expensesList || []).reduce((sum, e) => sum + (Number(e?.amount) || 0), 0) * 100) /
    100;
  const netProfit = Math.round((grossProfit - operatingExpenses) * 100) / 100;
  const inventoryValue =
    Math.round(
      (itemsList || []).reduce(
        (sum, it) => sum + Math.max(0, Number(it?.stockQty) || 0) * (Number(it?.purchaseRate) || 0),
        0
      ) * 100
    ) / 100;

  return {
    revenue,
    soldGoodsCost,
    grossProfit,
    marginPct,
    operatingExpenses,
    netProfit,
    inventoryValue,
  };
};
