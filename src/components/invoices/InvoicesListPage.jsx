import React, { useState } from 'react';
import { FileText, Search, Eye } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';

export const InvoicesListPage = ({ onOpenInvoice }) => {
  const { sales } = useApp();
  const [search, setSearch] = useState('');

  const filtered = sales.filter(
    (s) =>
      s.invoiceNo.toLowerCase().includes(search.toLowerCase()) ||
      s.customerName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-brand-navy to-brand-navy-light p-4 sm:p-5 text-white flex items-center gap-3 shadow-md">
        <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
          <FileText className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold">Invoices</h1>
          <p className="text-xs text-blue-100">View, download PDF & share customer invoices</p>
        </div>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search invoice number or customer..."
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm"
        />
      </div>

      <div className="space-y-2.5">
        {filtered.map((sale) => (
          <div
            key={sale.id}
            className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold text-brand-navy">{sale.invoiceNo}</span>
                <StatusBadge status={sale.status} />
              </div>
              <p className="text-xs font-semibold text-slate-800 mt-1">{sale.customerName}</p>
              <p className="text-[11px] text-slate-500">
                {formatDate(sale.date)} • Balance: {formatCurrency(sale.balance)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                {formatCurrency(sale.total)}
              </span>
              <button
                onClick={() => onOpenInvoice(sale)}
                className="px-3 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                Open
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
