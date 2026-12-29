import React, { useState } from 'react';
import {
  Home,
  ShoppingCart,
  Package,
  BarChart3,
  LayoutGrid,
  Bell,
  User,
  ArrowLeft,
  KeyRound,
  RotateCcw,
  LogOut,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BrandLogo } from '../common/BrandLogo';
import { formatCurrency } from '../../utils/formatters';

const PRIMARY_TABS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'sales', label: 'Sales', icon: ShoppingCart },
  { id: 'purchases', label: 'Purchases', icon: Package },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'more', label: 'More', icon: LayoutGrid },
];

export const AppShell = ({
  activeRoute,
  onNavigate,
  onOpenChangePassword,
  children,
}) => {
  const { businessProfile, sales, purchases, dismissedAlerts = [], dismissAlerts, logout, resetDemoData } = useApp();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const dismissedSet = new Set(dismissedAlerts);
  const pendingSales = sales.filter((s) => s.status !== 'Paid' && !dismissedSet.has(`sale:${s.id}`));
  const pendingPurchases = purchases.filter((p) => p.status !== 'Paid' && !dismissedSet.has(`purchase:${p.id}`));
  const alertCount = pendingSales.length + pendingPurchases.length;
  const allAlertKeys = [
    ...pendingSales.map((s) => `sale:${s.id}`),
    ...pendingPurchases.map((p) => `purchase:${p.id}`),
  ];

  const isPrimaryTab = PRIMARY_TABS.some((t) => t.id === activeRoute);

  return (
    <div className="min-h-screen bg-slate-200/70 flex justify-center">
      {/* Mobile-first App Frame (faithful to reference screens) */}
      <div className="w-full max-w-[540px] min-h-screen bg-[#F5F8FC] shadow-2xl flex flex-col relative pb-20">
        {/* Top Header with Reference Curved Blue/Green Wave */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80 overflow-visible no-print">
          {/* Top-right decorative curved wave matching reference images */}
          <div className="absolute top-0 right-0 w-44 h-14 overflow-hidden pointer-events-none">
            <svg viewBox="0 0 200 70" className="w-full h-full" preserveAspectRatio="none">
              <path d="M25,0 Q95,42 200,18 L200,0 Z" fill="#4C9A2A" />
              <path d="M60,0 Q125,34 200,10 L200,0 Z" fill="#0B3C78" />
            </svg>
          </div>

          <div className="relative px-3.5 py-2.5 flex items-center justify-between gap-2">
            {/* Left: Back arrow (subpages) + Company Logo + Divider + Store Name */}
            <div className="flex items-center gap-2 min-w-0">
              {!isPrimaryTab && (
                <button
                  onClick={() => onNavigate('more')}
                  className="p-1 rounded-lg text-brand-navy hover:bg-slate-100 transition shrink-0"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <button
                onClick={() => onNavigate('home')}
                className="flex items-center gap-2 min-w-0 text-left"
              >
                <BrandLogo className="h-9 sm:h-10 w-auto shrink-0" />
                <span className="h-7 w-[1.5px] bg-slate-300 shrink-0" />
                <div className="leading-tight min-w-0">
                  <span className="block text-xs sm:text-sm font-extrabold text-brand-navy truncate">
                    Sri Rama
                  </span>
                  <span className="block text-xs sm:text-sm font-extrabold text-brand-navy truncate">
                    Engineering Stores
                  </span>
                </div>
              </button>
            </div>

            {/* Right: Notification Bell + Profile Circle */}
            <div className="flex items-center gap-2 relative shrink-0">
              <button
                onClick={() => {
                  setShowNotifications((v) => !v);
                  setShowProfileMenu(false);
                }}
                className="relative w-9 h-9 rounded-full bg-white/95 border border-slate-200 shadow-sm flex items-center justify-center text-brand-navy hover:bg-slate-50 transition"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 fill-brand-navy/15" />
                {alertCount > 0 && (
                  <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>

              <button
                onClick={() => {
                  setShowProfileMenu((v) => !v);
                  setShowNotifications(false);
                }}
                className="w-9 h-9 rounded-full bg-white/95 border border-slate-200 shadow-sm flex items-center justify-center text-brand-navy hover:bg-slate-50 transition"
                aria-label="Admin Profile"
              >
                <User className="w-4 h-4 fill-brand-navy/15" />
              </button>

              {/* Notifications Popover */}
              {showNotifications && (
                <div className="absolute right-0 top-11 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-800">
                      Pending Alerts ({alertCount})
                    </span>
                    <div className="flex items-center gap-2">
                      {alertCount > 0 && (
                        <button
                          onClick={() => dismissAlerts(allAlertKeys)}
                          className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-100"
                        >
                          Clear All
                        </button>
                      )}
                      <button
                        onClick={() => setShowNotifications(false)}
                        className="text-[11px] text-slate-400 hover:text-slate-600"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 mt-1">
                    {pendingSales.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2 py-2 hover:bg-slate-50 rounded-lg px-1.5"
                      >
                        <button
                          onClick={() => {
                            setShowNotifications(false);
                            onNavigate('sales');
                          }}
                          className="flex-1 min-w-0 text-left"
                        >
                          <div className="text-xs font-semibold text-slate-800 truncate">
                            {s.invoiceNo} • {s.customerName}
                          </div>
                          <div className="text-[11px] text-rose-600 tabular-nums">
                            Due: {formatCurrency(s.balance)}
                          </div>
                        </button>
                        <button
                          onClick={() => dismissAlerts([`sale:${s.id}`])}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0"
                          title="Delete Alert"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {pendingPurchases.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 py-2 hover:bg-slate-50 rounded-lg px-1.5"
                      >
                        <button
                          onClick={() => {
                            setShowNotifications(false);
                            onNavigate('purchases');
                          }}
                          className="flex-1 min-w-0 text-left"
                        >
                          <div className="text-xs font-semibold text-slate-800 truncate">
                            {p.billNo} • {p.supplierName}
                          </div>
                          <div className="text-[11px] text-amber-600 tabular-nums">
                            Payable: {formatCurrency(p.balance)}
                          </div>
                        </button>
                        <button
                          onClick={() => dismissAlerts([`purchase:${p.id}`])}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0"
                          title="Delete Alert"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {alertCount === 0 && (
                      <p className="text-xs text-slate-500 py-4 text-center">All caught up! No pending alerts.</p>
                    )}
                  </div>
                </div>
              )}

              {/* Profile Dropdown */}
              {showProfileMenu && (
                <div className="absolute right-0 top-11 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-xs font-bold text-slate-900">{businessProfile.proprietor}</p>
                    <p className="text-[11px] text-slate-500">{businessProfile.phone}</p>
                  </div>
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      onOpenChangePassword();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-xl mt-1"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                    Change Password
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      resetDemoData();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-xl"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    Reset Demo Data
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-3 py-3 space-y-3">{children}</main>

        {/* Fixed Dark-Navy Bottom Navigation Bar (Matches Reference Images) */}
        <nav className="fixed bottom-0 w-full max-w-[540px] z-30 bg-[#082F5E] text-white border-t border-white/10 shadow-[0_-4px_16px_rgba(8,47,94,0.2)] no-print">
          <div className="grid grid-cols-5 items-center h-[62px] px-1">
            {PRIMARY_TABS.map((tab, idx) => {
              const Icon = tab.icon;
              const active =
                activeRoute === tab.id || (!isPrimaryTab && tab.id === 'more');
              return (
                <button
                  key={tab.id}
                  onClick={() => onNavigate(tab.id)}
                  className={`relative flex flex-col items-center justify-center gap-1 h-[50px] mx-0.5 rounded-xl transition ${
                    active
                      ? 'bg-gradient-to-b from-[#66B933] to-[#3B871A] text-white font-bold shadow-md'
                      : 'text-blue-100/90 hover:text-white'
                  }`}
                >
                  {idx > 0 && !active && (
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-[1px] bg-white/15" />
                  )}
                  <Icon className="w-5 h-5" />
                  <span className="text-[11px] leading-none">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
};
