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
    return {
      count: 0,
      totalQty: 0,
      summaryLabel: '0 items',
      text: '0 items',
      html: '<span style="color:#64748b;">0 items</span>',
    };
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
  const text = `${summaryLabel} — ${lineTexts.join('; ')}`;
  const html = `<div style="font-weight:700;color:#0B3C78;margin-bottom:2px;">${escapeHtmlText(summaryLabel)}</div>${list
    .map((i, idx) => {
      const qty = Number(i?.qty) || 0;
      const rate = Number(i?.rate) || 0;
      const lineTotal = Number(i?.total) || qty * rate;
      return `<div style="color:#334155;font-size:10.5px;line-height:1.35;">• ${escapeHtmlText(i?.name || 'Item')}: ${escapeHtmlText(formatQtyUnit(qty, units[idx]))} × ${escapeHtmlText(formatCurrency(rate))} = <strong>${escapeHtmlText(formatCurrency(lineTotal))}</strong></div>`;
    })
    .join('')}`;
  return { count, totalQty, summaryLabel, text, html };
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

export const buildInventoryReportData = ({
  items = [],
  purchases = [],
  sales = [],
  stockMovements = [],
  startDate = '2000-01-01',
  endDate = '2099-12-31',
} = {}) => {
  const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const inRange = (d) => Boolean(d) && d >= startDate && d <= endDate;
  const map = new Map();
  const byName = new Map();

  (items || []).forEach((it) => {
    const entry = {
      id: it.id,
      name: it.name || 'Item',
      brand: it.brand || '',
      sku: it.sku || '',
      unit: String(it.unit || '').trim(),
      imageUrl: it.imageUrl || '',
      stockQty: round2(it.stockQty),
      minStock: Number(it.minStock ?? 5),
      purchaseRate: Number(it.purchaseRate) || 0,
      saleRate: Number(it.saleRate) || 0,
      inQty: 0,
      inValue: 0,
      outQty: 0,
      outValue: 0,
      netChange: 0,
      logs: [],
    };
    map.set(it.id, entry);
    const key = String(it.name || '').trim().toLowerCase();
    if (key) byName.set(key, it.id);
  });

  const ensureEntry = (line) => {
    if (line?.itemId && map.has(line.itemId)) return map.get(line.itemId);
    const key = String(line?.name || '').trim().toLowerCase();
    if (key && byName.has(key)) return map.get(byName.get(key));
    const synthId = line?.itemId || `deleted-${key || Math.random()}`;
    if (!map.has(synthId)) {
      const entry = {
        id: synthId,
        name: line?.name || 'Item',
        brand: '',
        sku: '',
        unit: String(line?.unit || '').trim(),
        imageUrl: '',
        stockQty: 0,
        minStock: 0,
        purchaseRate: Number(line?.rate) || 0,
        saleRate: Number(line?.rate) || 0,
        inQty: 0,
        inValue: 0,
        outQty: 0,
        outValue: 0,
        netChange: 0,
        logs: [],
      };
      map.set(synthId, entry);
      if (key) byName.set(key, synthId);
    }
    return map.get(synthId);
  };

  (purchases || []).forEach((p) => {
    if (p?.isDeleted || !inRange(p?.date)) return;
    (p.items || []).forEach((line) => {
      const qty = Number(line?.qty) || 0;
      if (qty <= 0) return;
      const rate = Number(line?.rate) || 0;
      const amount = Number(line?.total) || qty * rate;
      const entry = ensureEntry(line);
      entry.inQty = round2(entry.inQty + qty);
      entry.inValue = round2(entry.inValue + amount);
      entry.logs.push({
        date: p.date,
        type: 'IN',
        ref: p.billNo || 'Purchase',
        party: p.supplierName || 'Supplier',
        productName: entry.name,
        qty,
        unit: entry.unit,
        rate,
        amount: round2(amount),
      });
    });
  });

  (sales || []).forEach((s) => {
    if (s?.isDeleted || !inRange(s?.date)) return;
    (s.items || []).forEach((line) => {
      const qty = Number(line?.qty) || 0;
      if (qty <= 0) return;
      const rate = Number(line?.rate) || 0;
      const amount = Number(line?.total) || qty * rate;
      const entry = ensureEntry(line);
      entry.outQty = round2(entry.outQty + qty);
      entry.outValue = round2(entry.outValue + amount);
      entry.logs.push({
        date: s.date,
        type: 'OUT',
        ref: s.invoiceNo || 'Sale',
        party: s.customerName || 'Customer',
        productName: entry.name,
        qty,
        unit: entry.unit,
        rate,
        amount: round2(amount),
      });
    });
  });

  (stockMovements || []).forEach((m) => {
    if (!inRange(m?.date)) return;
    const t = String(m?.type || '').toLowerCase();
    if (t.startsWith('purchase') || t.startsWith('sale') || t.includes('deleted')) return;
    const delta = Number(m?.delta) || 0;
    if (delta === 0) return;
    const entry = ensureEntry({ itemId: m.itemId, name: m.itemName, rate: m.rate });
    const qty = Math.abs(delta);
    const rate = Number(m.rate) || entry.purchaseRate || 0;
    const amount = round2(qty * rate);
    if (delta > 0) {
      entry.inQty = round2(entry.inQty + qty);
      entry.inValue = round2(entry.inValue + amount);
      entry.logs.push({
        date: m.date,
        type: 'IN',
        ref: m.ref || 'Manual',
        party: m.type || 'Stock In Adjustment',
        productName: entry.name,
        qty,
        unit: entry.unit,
        rate,
        amount,
      });
    } else {
      entry.outQty = round2(entry.outQty + qty);
      entry.outValue = round2(entry.outValue + amount);
      entry.logs.push({
        date: m.date,
        type: 'OUT',
        ref: m.ref || 'Manual',
        party: m.type || 'Stock Out Adjustment',
        productName: entry.name,
        qty,
        unit: entry.unit,
        rate,
        amount,
      });
    }
  });

  const rows = [...map.values()].map((e) => {
    e.netChange = round2(e.inQty - e.outQty);
    e.logs.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return e;
  });

  rows.sort((a, b) => {
    const aAct = a.inQty + a.outQty;
    const bAct = b.inQty + b.outQty;
    if ((aAct > 0) !== (bAct > 0)) return bAct > 0 ? 1 : -1;
    if (bAct !== aAct) return bAct - aAct;
    return String(a.name).localeCompare(String(b.name));
  });

  const flatLogs = rows
    .flatMap((r) => r.logs)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const closingStockValue = round2(
    (items || []).reduce(
      (sum, it) => sum + Math.max(0, Number(it?.stockQty) || 0) * (Number(it?.purchaseRate) || 0),
      0
    )
  );

  return {
    rows,
    flatLogs,
    summary: {
      totalProducts: (items || []).length,
      movedCount: rows.filter((r) => r.inQty > 0 || r.outQty > 0).length,
      inItemCount: rows.filter((r) => r.inQty > 0).length,
      outItemCount: rows.filter((r) => r.outQty > 0).length,
      totalInValue: round2(rows.reduce((s, r) => s + r.inValue, 0)),
      totalOutValue: round2(rows.reduce((s, r) => s + r.outValue, 0)),
      closingStockValue,
    },
  };
};
