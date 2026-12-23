import React, { useState } from 'react';
import { FileText, Search, Eye, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';

export const InvoicesListPage = ({ onOpenInvoice, onGenerateNewInvoice }) => {
  const { sales } = useApp();
  const [search, setSearch] = useState('');

  const filtered = sales.filter(
    (s) =>
      s.invoiceNo.toLowerCase().includes(search.toLowerCase()) ||
      s.customerName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-3">
      <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-2 shadow">
        <div className="flex items-center gap-2.5">
          <FileText className="w-6 h-6" />
          <div>
            <h1 className="text-lg font-extrabold leading-tight">Invoices</h1>
            <p className="text-[11px] text-blue-100">Generate, download PDF & share</p>
          </div>
        </div>
        <button
          onClick={onGenerateNewInvoice}
          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#66B933] to-[#3B871A] text-white text-xs font-bold flex items-center gap-1 shadow-sm border border-white/25"
        >
          <Plus className="w-4 h-4" />
          Generate
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search invoice number or customer..."
          className="w-full pl-10 pr-4 py-2 rounded-full bg-white border border-slate-200 text-xs sm:text-sm"
        />
      </div>

      <div className="space-y-2">
        {filtered.map((sale) => (
          <div
            key={sale.id}
            className="bg-white rounded-xl p-3 border border-slate-200 shadow-sm flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-brand-navy">{sale.invoiceNo}</span>
                <StatusBadge status={sale.status} />
              </div>
              <p className="text-xs font-bold text-slate-800 mt-0.5 truncate">{sale.customerName}</p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {formatDate(sale.date)} • Bal: {formatCurrency(sale.balance)}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                {formatCurrency(sale.total)}
              </span>
              <button
                onClick={() => onOpenInvoice(sale)}
                className="px-3 py-1.5 rounded-xl bg-brand-navy text-white text-xs font-bold flex items-center gap-1"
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
