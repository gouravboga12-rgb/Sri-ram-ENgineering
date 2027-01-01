import React, { useState } from 'react';
import { Lock, Phone, Eye, EyeOff, ArrowRight, KeyRound, Mail, ArrowLeft } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BrandLogo } from '../common/BrandLogo';

export const LoginPage = () => {
  const { login, requestPasswordOtp, resetPasswordWithOtp, businessProfile } = useApp();
  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'verify'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const [resetIdentifier, setResetIdentifier] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPwd, setNewPwd] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await login(username, password);
      if (!res?.ok) {
        setError(res?.error || 'Invalid credentials');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const res = await requestPasswordOtp(resetIdentifier);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setMaskedEmail(res.maskedEmail || 'your recovery email');
      setInfo(`6-digit OTP sent to ${res.maskedEmail || 'your recovery email'}.`);
      setMode('verify');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyReset = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await resetPasswordWithOtp(resetIdentifier, otp, newPwd);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setPassword('');
      setOtp('');
      setNewPwd('');
      setInfo('Password updated permanently. Sign in with your new password.');
      setMode('login');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-blue-50/40 to-emerald-50/40 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/80 overflow-hidden">
        <div className="bg-gradient-to-r from-brand-navy via-brand-navy-light to-brand-green px-6 py-7 text-white relative">
          <div className="flex items-center gap-3.5">
            <div className="bg-white px-2.5 py-1.5 rounded-2xl shadow-md">
              <BrandLogo className="h-11 w-auto" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight leading-tight">
                {businessProfile.storeName}
              </h1>
              <p className="text-xs text-blue-100 mt-1">
                Admin Sales, Purchase & Billing Portal
              </p>
            </div>
          </div>
        </div>

        {mode === 'login' && (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Admin Sign In</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Proprietor: {businessProfile.proprietor}
              </p>
            </div>

            {info && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700">
                {info}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username, Email or Phone
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-navy/20 focus:border-brand-navy"
                  placeholder="Enter username, email or phone"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setInfo('');
                    setMode('forgot');
                  }}
                  className="text-[11px] font-bold text-brand-navy hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-navy/20 focus:border-brand-navy"
                  placeholder="Enter admin password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-brand-navy hover:bg-brand-navy-dark text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-60"
            >
              {busy ? 'Signing In...' : 'Sign In to Dashboard'}
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="pt-2 border-t border-slate-100 text-center">
              <p className="text-[11px] text-slate-500">
                Secured Admin Access • OTP Reset Supported
              </p>
            </div>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleSendOtp} className="p-6 space-y-4">
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('login');
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-brand-navy"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
            </button>

            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Mail className="w-5 h-5 text-brand-navy" /> Reset Password via OTP
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                We will send a 6-digit OTP to your configured recovery email.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Admin Username, Email or Phone
              </label>
              <input
                type="text"
                value={resetIdentifier}
                onChange={(e) => setResetIdentifier(e.target.value)}
                placeholder="Enter username, email or phone"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-navy/20"
                required
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-brand-navy hover:bg-brand-navy-dark text-white font-semibold text-sm disabled:opacity-60"
            >
              {busy ? 'Sending OTP...' : 'Send Verification OTP'}
            </button>
          </form>
        )}

        {mode === 'verify' && (
          <form onSubmit={handleVerifyReset} className="p-6 space-y-4">
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('forgot');
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-brand-navy"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Change Username / Resend
            </button>

            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#3B871A]" /> Verify OTP & Set Password
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter the 6-digit OTP sent to {maskedEmail}.
              </p>
            </div>

            {info && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700">
                {info}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                6-Digit OTP *
              </label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                maxLength={6}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tracking-widest font-bold"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Permanent Password *
              </label>
              <input
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                minLength={4}
                placeholder="Minimum 4 characters"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-[#3B871A] hover:bg-[#266A15] text-white font-semibold text-sm disabled:opacity-60"
            >
              {busy ? 'Resetting...' : 'Reset Password Permanently'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
