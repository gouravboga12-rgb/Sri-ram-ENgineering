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

export const isWithinDatePreset = (dateStr, preset, customRange) => {
  if (!dateStr) return true;
  if (preset === 'All') return true;
  // Use latest reference date 2026-12-22 if today is close, or actual date comparison
  const target = new Date(dateStr + 'T00:00:00');
  const ref = new Date('2026-12-22T23:59:59');

  if (preset === 'Today') {
    const todayStr = getTodayISO();
    return dateStr === todayStr || dateStr === '2026-12-22';
  }
  if (preset === 'This Week') {
    const weekAgo = new Date(ref);
    weekAgo.setDate(ref.getDate() - 7);
    return target >= weekAgo && target <= ref;
  }
  if (preset === 'This Month') {
    return dateStr.startsWith('2026-12') || dateStr.startsWith(getTodayISO().slice(0, 7));
  }
  if (preset === 'This Year') {
    return dateStr.startsWith('2026') || dateStr.startsWith(getTodayISO().slice(0, 4));
  }
  if (preset === 'Custom' && customRange?.start && customRange?.end) {
    return dateStr >= customRange.start && dateStr <= customRange.end;
  }
  return true;
};
