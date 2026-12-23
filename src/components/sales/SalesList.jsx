import React, { useState, useMemo } from 'react';
import {
  ShoppingCart,
  Plus,
  Search,
  MoreVertical,
  FileText,
  IndianRupee,
  Edit3,
  Trash2,
  Hourglass,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';

export const SalesList = ({
  onOpenNewSale,
  onEditSale,
  onOpenInvoice,
  onRecordBillPayment,
}) => {
  const { sales, deleteSale } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [openMenuId, setOpenMenuId] = useState(null);
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const counts = useMemo(
    () => ({
      All: sales.length,
      Paid: sales.filter((s) => s.status === 'Paid').length,
      Partial: sales.filter((s) => s.status === 'Partial').length,
      Pending: sales.filter((s) => s.status === 'Pending').length,
    }),
    [sales]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      if (!q) return true;
      const itemMatch = s.items?.some((i) => i.name.toLowerCase().includes(q));
      return (
        s.invoiceNo.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        itemMatch
      );
    });
  }, [sales, search, statusFilter]);

  const totalSalesAmt = filtered.reduce((sum, s) => sum + Number(s.total || 0), 0);
  const receivedAmt = filtered.reduce(
    (sum, s) => sum + Number(s.paidAmount || 0) + Number(s.advanceAdjusted || 0),
    0
  );
  const pendingAmt = filtered.reduce((sum, s) => sum + Number(s.balance || 0), 0);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const badgeTone = (status) =>
    status === 'Paid'
      ? 'bg-emerald-50 border-emerald-200 text-brand-green'
      : status === 'Partial'
      ? 'bg-blue-50 border-blue-200 text-brand-navy'
      : 'bg-rose-50 border-rose-200 text-rose-700';

  return (
    <div className="space-y-3">
      {/* Banner Matching Reference Screen */}
      <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-3 shadow">
        <div className="flex items-center gap-2.5">
          <ShoppingCart className="w-6 h-6" />
          <h1 className="text-lg font-extrabold">Sales</h1>
        </div>
        <button
          onClick={onOpenNewSale}
          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#66B933] to-[#3B871A] text-white text-xs font-bold flex items-center gap-1 shadow-sm border border-white/25"
        >
          <Plus className="w-4 h-4" />
          Add Sale
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search by Invoice No, Customer or Item"
          className="w-full pl-10 pr-4 py-2 rounded-full bg-white border border-slate-200 text-xs sm:text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-navy/20"
        />
      </div>

      {/* 4 Status Filter Pills */}
      <div className="grid grid-cols-4 gap-1.5">
        {['All', 'Paid', 'Partial', 'Pending'].map((st) => (
          <button
            key={st}
            onClick={() => {
              setStatusFilter(st);
              setPage(1);
            }}
            className={`py-1.5 px-1 rounded-xl text-[11px] font-bold border transition truncate ${
              statusFilter === st
                ? 'bg-brand-navy text-white border-brand-navy shadow-sm'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {st === 'All' ? 'All Sales' : st} ({counts[st]})
          </button>
        ))}
      </div>

      {/* 3-Stat Summary Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3] flex items-center gap-2">
          <ShoppingCart className="w-5 h-5 text-[#3B871A] shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-slate-600 truncate">Total Sales</p>
            <p className="text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums truncate">
              {formatCurrency(totalSalesAmt)}
            </p>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3] flex items-center gap-2">
          <Wallet className="w-5 h-5 text-[#3B871A] shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-slate-600 truncate">Received</p>
            <p className="text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums truncate">
              {formatCurrency(receivedAmt)}
            </p>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-[#FFF6E5] border border-[#F3DFB4] flex items-center gap-2">
          <Hourglass className="w-5 h-5 text-amber-600 shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-slate-600 truncate">Pending</p>
            <p className="text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums truncate">
              {formatCurrency(pendingAmt)}
            </p>
          </div>
        </div>
      </div>

      {/* Sales Cards */}
      <div className="space-y-2">
        {paginated.map((sale) => (
          <div
            key={sale.id}
            className="bg-white rounded-xl p-3 border border-slate-200 shadow-sm flex items-center justify-between gap-2 relative"
          >
            <div
              onClick={() => onOpenInvoice(sale)}
              className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
            >
              <div
                className={`px-2 py-2 rounded-lg border text-center shrink-0 w-20 ${badgeTone(
                  sale.status
                )}`}
              >
                <FileText className="w-4 h-4 mx-auto mb-0.5" />
                <span className="block text-[10px] font-extrabold tracking-tight">
                  {sale.invoiceNo}
                </span>
              </div>

              <div className="min-w-0">
                <p className="text-[10px] text-slate-400 font-medium">
                  {formatDate(sale.date)}, {sale.time}
                </p>
                <p className="text-xs font-extrabold text-brand-navy truncate">
                  Customer: {sale.customerName}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  Items: {sale.items.map((i) => i.name).join(', ')} ({sale.items.length})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <div className="text-right">
                <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                  {formatCurrency(sale.total)}
                </p>
                <StatusBadge status={sale.status} />
              </div>

              <div className="relative">
                <button
                  onClick={() => setOpenMenuId(openMenuId === sale.id ? null : sale.id)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {openMenuId === sale.id && (
                  <div className="absolute right-0 top-7 w-40 bg-white rounded-xl shadow-xl border border-slate-200 p-1 z-30">
                    <button
                      onClick={() => {
                        setOpenMenuId(null);
                        onOpenInvoice(sale);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg"
                    >
                      <FileText className="w-3.5 h-3.5 text-brand-navy" />
                      View Invoice
                    </button>
                    {sale.balance > 0 && (
                      <button
                        onClick={() => {
                          setOpenMenuId(null);
                          onRecordBillPayment('Customer', sale);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-semibold text-brand-green hover:bg-emerald-50 rounded-lg"
                      >
                        <IndianRupee className="w-3.5 h-3.5" />
                        Record Payment
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setOpenMenuId(null);
                        onEditSale(sale);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit Sale
                    </button>
                    <button
                      onClick={() => {
                        setOpenMenuId(null);
                        if (window.confirm(`Delete ${sale.invoiceNo}?`)) deleteSale(sale.id);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
        <span>
          Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1} –{' '}
          {Math.min(page * pageSize, filtered.length)} of {filtered.length} Sales
        </span>
        <div className="flex items-center gap-1">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              onClick={() => setPage(p)}
              className={`w-6 h-6 rounded-md font-bold ${
                page === p
                  ? 'bg-brand-navy text-white'
                  : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
