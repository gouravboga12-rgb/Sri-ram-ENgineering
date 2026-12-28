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
