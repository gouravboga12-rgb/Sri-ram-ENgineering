import React from 'react';
import {
  LayoutGrid,
  Users,
  Truck,
  Boxes,
  FileText,
  HandCoins,
  TrendingUp,
  BookOpen,
  History,
  CalendarDays,
  ChevronRight,
  LogOut,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const MoreHub = ({ onNavigate }) => {
  const { logout } = useApp();

  const tiles = [
    {
      id: 'customers',
      title: 'Customers',
      desc: 'Add & manage customers',
      icon: Users,
      tone: 'bg-[#E8F2FC] border-[#C6DCF4] text-brand-navy',
    },
    {
      id: 'suppliers',
      title: 'Suppliers',
      desc: 'Add & manage suppliers',
      icon: Truck,
      tone: 'bg-[#EAF6E6] border-[#CBE7C3] text-[#3B871A]',
    },
    {
      id: 'inventory',
      title: 'Inventory',
      desc: 'Products, photos & stock',
      icon: Boxes,
      tone: 'bg-[#FFF5E8] border-[#F4DBBA] text-amber-600',
    },
    {
      id: 'invoices',
      title: 'Invoices',
      desc: 'Generate, download & share',
      icon: FileText,
      tone: 'bg-[#F4EEFC] border-[#DFCEF5] text-purple-600',
    },
    {
      id: 'payments',
      title: 'Advances & Payments',
      desc: 'Record & adjust balances',
      icon: HandCoins,
      tone: 'bg-[#FDECEC] border-[#F5C6C6] text-rose-600',
    },
    {
      id: 'profit-loss',
      title: 'Profit & Loss',
      desc: 'Income, cost & net P&L',
      icon: TrendingUp,
      tone: 'bg-[#E8F4FA] border-[#C2E0F2] text-sky-700',
    },
    {
      id: 'account-ledger',
      title: 'Account Ledger',
      desc: 'Party credit & repayments',
      icon: BookOpen,
      tone: 'bg-[#FFF5E8] border-[#F4DBBA] text-orange-600',
    },
    {
      id: 'transactions',
      title: 'Transaction History',
      desc: 'All sales & purchases',
      icon: History,
      tone: 'bg-[#E8F7F4] border-[#C2EAE2] text-teal-700',
    },
    {
      id: 'petty-cash',
      title: 'Petty Cash',
      desc: 'Daily operating expenses',
      icon: Wallet,
      tone: 'bg-[#FDECEC] border-[#F5C6C6] text-rose-600',
    },
    {
      id: 'reports',
      title: 'Reports',
      desc: 'Generate & download',
      icon: CalendarDays,
      tone: 'bg-[#EEF1FC] border-[#CCD5F5] text-indigo-600',
    },
  ];

  return (
    <div className="space-y-3">
      <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center gap-2.5 shadow">
        <LayoutGrid className="w-6 h-6" />
        <div>
          <h1 className="text-lg font-extrabold leading-tight">More</h1>
          <p className="text-[11px] text-blue-100">Manage business, data and transactions</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.id}
              onClick={() => onNavigate(tile.id)}
              className={`p-3 rounded-xl border ${tile.tone} flex items-center justify-between text-left hover:brightness-95 transition`}
            >
              <div className="min-w-0">
                <Icon className="w-6 h-6 mb-1.5" />
                <p className="text-xs font-extrabold text-brand-navy leading-tight">{tile.title}</p>
                <p className="text-[10px] text-slate-600 mt-0.5 leading-tight">{tile.desc}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          );
        })}
      </div>

      <button
        onClick={logout}
        className="w-full p-3.5 rounded-xl bg-[#FDECEC] hover:bg-rose-100/80 border border-[#F5C6C6] flex items-center justify-between text-left transition"
      >
        <div className="flex items-center gap-3">
          <LogOut className="w-5 h-5 text-rose-600" />
          <div>
            <p className="text-sm font-extrabold text-rose-700">Logout</p>
            <p className="text-[11px] text-slate-600">Sign out from your account</p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-rose-400" />
      </button>
    </div>
  );
};
