import React from 'react';
import { CheckCircle2, Info, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const Toast = () => {
  const { toast } = useApp();
  if (!toast) return null;

  const styles =
    toast.type === 'error'
      ? 'bg-rose-900 text-white border-rose-700'
      : toast.type === 'info'
      ? 'bg-slate-800 text-white border-slate-700'
      : 'bg-brand-green-dark text-white border-emerald-600';

  const Icon =
    toast.type === 'error' ? AlertCircle : toast.type === 'info' ? Info : CheckCircle2;

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto z-[60] flex justify-center md:justify-end pointer-events-none no-print">
      <div
        className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl shadow-lg border text-sm font-medium ${styles}`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span>{toast.message}</span>
      </div>
    </div>
  );
};
