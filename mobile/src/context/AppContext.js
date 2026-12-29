import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../api/client';
import { BUSINESS_PROFILE } from '../theme/colors';

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const [data, setData] = useState({
    customers: [],
    suppliers: [],
    items: [],
    sales: [],
    purchases: [],
    payments: [],
    expenses: [],
    accountEntries: [],
    stockMovements: [],
    dismissedAlerts: [],
  });

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  const refreshAll = useCallback(async () => {
    const token = await getAuthToken();
    if (!token) return;
    try {
      setLoading(true);
      const boot = await apiRequest('/bootstrap');
      setData(boot);
    } catch (err) {
      const msg = err.message || '';
      if (msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('token')) {
        await setAuthToken('');
        setIsAuthenticated(false);
      } else {
        showToast(msg || 'Failed to sync with server', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    (async () => {
      const tok = await getAuthToken();
      if (tok) {
        setIsAuthenticated(true);
      }
      setBooting(false);
    })();
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      refreshAll();
    }
  }, [isAuthenticated, refreshAll]);

  const login = async (username, password) => {
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      await setAuthToken(res.token);
      setIsAuthenticated(true);
      showToast('Welcome back, Prashanth Kumar');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message || 'Login failed' };
    }
  };

  const logout = async () => {
    await setAuthToken('');
    setIsAuthenticated(false);
    showToast('Signed out successfully', 'info');
  };

  const changePassword = async (currentPassword, newPassword, recoveryEmail) => {
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, recoveryEmail }),
      });
      showToast('Admin password updated permanently');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const requestPasswordOtp = async (usernameOrEmail) => {
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ usernameOrEmail }),
      });
      return { ok: true, maskedEmail: res.maskedEmail };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const resetPasswordWithOtp = async (usernameOrEmail, otp, newPassword) => {
    try {
      await apiRequest('/auth/reset-password-otp', {
        method: 'POST',
        body: JSON.stringify({ usernameOrEmail, otp, newPassword }),
      });
      showToast('Password reset via OTP. Please sign in.');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  // --- Customers ---
  const saveCustomer = async (customer) => {
    const saved = await apiRequest('/customers', {
      method: 'POST',
      body: JSON.stringify(customer),
    });
    await refreshAll();
    showToast('Customer saved');
    return saved;
  };

  const deleteCustomer = async (id) => {
    await apiRequest(`/customers/${id}`, { method: 'DELETE' });
    setData((d) => ({ ...d, customers: d.customers.filter((c) => c.id !== id) }));
    showToast('Customer deleted', 'info');
  };

  // --- Suppliers ---
  const saveSupplier = async (supplier) => {
    const saved = await apiRequest('/suppliers', {
      method: 'POST',
      body: JSON.stringify(supplier),
    });
    await refreshAll();
    showToast('Supplier saved');
    return saved;
  };

  const deleteSupplier = async (id) => {
    await apiRequest(`/suppliers/${id}`, { method: 'DELETE' });
    setData((d) => ({ ...d, suppliers: d.suppliers.filter((s) => s.id !== id) }));
    showToast('Supplier deleted', 'info');
  };

  // --- Inventory Items ---
  const saveItem = async (item) => {
    const saved = await apiRequest('/items', {
      method: 'POST',
      body: JSON.stringify(item),
    });
    setData((d) => {
      const exists = d.items.some((i) => i.id === saved.id);
      return {
        ...d,
        items: exists
          ? d.items.map((i) => (i.id === saved.id ? saved : i))
          : [saved, ...d.items],
      };
    });
    showToast('Product saved to inventory');
    return saved;
  };

  const deleteItem = async (id) => {
    await apiRequest(`/items/${id}`, { method: 'DELETE' });
    setData((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }));
    showToast('Product removed', 'info');
  };

  const adjustStock = async (itemId, delta, reason = 'Manual Adjustment') => {
    await apiRequest(`/items/${itemId}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ delta, reason }),
    });
    await refreshAll();
    showToast('Inventory stock updated');
  };

  // --- Sales ---
  const saveSale = async (saleInput) => {
    const saved = await apiRequest('/sales', {
      method: 'POST',
      body: JSON.stringify(saleInput),
    });
    await refreshAll();
    showToast('Sale saved & inventory updated');
    return saved;
  };

  const deleteSale = async (id) => {
    await apiRequest(`/sales/${id}`, { method: 'DELETE' });
    await refreshAll();
    showToast('Sale deleted & stock/balance reversed', 'info');
  };

  // --- Purchases ---
  const savePurchase = async (purInput) => {
    const saved = await apiRequest('/purchases', {
      method: 'POST',
      body: JSON.stringify(purInput),
    });
    await refreshAll();
    showToast('Purchase saved & inventory updated');
    return saved;
  };

  const deletePurchase = async (id) => {
    await apiRequest(`/purchases/${id}`, { method: 'DELETE' });
    await refreshAll();
    showToast('Purchase deleted & stock/balance reversed', 'info');
  };

  // --- Payments & Advances ---
  const recordPayment = async (payInput) => {
    await apiRequest('/payments', {
      method: 'POST',
      body: JSON.stringify(payInput),
    });
    await refreshAll();
    showToast(`${payInput.type} of ₹${Number(payInput.amount).toLocaleString('en-IN')} recorded`);
  };

  const updatePayment = async (id, patch) => {
    await apiRequest(`/payments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    await refreshAll();
    showToast('Payment / Advance updated & ledgers synced');
  };

  const deletePayment = async (id) => {
    await apiRequest(`/payments/${id}`, { method: 'DELETE' });
    await refreshAll();
    showToast('Payment deleted & balance restored', 'info');
  };

  // --- Account Ledger ---
  const saveAccountEntry = async (entry) => {
    const saved = await apiRequest('/account-entries', {
      method: 'POST',
      body: JSON.stringify(entry),
    });
    setData((d) => {
      const exists = d.accountEntries.some((e) => e.id === saved.id);
      return {
        ...d,
        accountEntries: exists
          ? d.accountEntries.map((e) => (e.id === saved.id ? saved : e))
          : [saved, ...d.accountEntries],
      };
    });
    showToast('Account entry saved');
  };

  const recordAccountInstallment = async (entryId, payment) => {
    const updated = await apiRequest(`/account-entries/${entryId}/payments`, {
      method: 'POST',
      body: JSON.stringify(payment),
    });
    setData((d) => ({
      ...d,
      accountEntries: d.accountEntries.map((e) => (e.id === updated.id ? updated : e)),
    }));
    showToast(`Payment of ₹${Number(payment.amount).toLocaleString('en-IN')} recorded`);
  };

  const deleteAccountEntry = async (id) => {
    await apiRequest(`/account-entries/${id}`, { method: 'DELETE' });
    setData((d) => ({ ...d, accountEntries: d.accountEntries.filter((e) => e.id !== id) }));
    showToast('Account entry deleted', 'info');
  };

  // --- Expenses ---
  const addExpense = async (expense) => {
    const saved = await apiRequest('/expenses', {
      method: 'POST',
      body: JSON.stringify(expense),
    });
    setData((d) => ({ ...d, expenses: [saved, ...d.expenses] }));
    showToast('Expense recorded');
  };

  const updateExpense = async (id, patch) => {
    const updated = await apiRequest(`/expenses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    setData((d) => ({
      ...d,
      expenses: d.expenses.map((e) => (e.id === id ? updated : e)),
    }));
    showToast('Expense updated');
  };

  const deleteExpense = async (id) => {
    await apiRequest(`/expenses/${id}`, { method: 'DELETE' });
    setData((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== id) }));
    showToast('Expense deleted', 'info');
  };

  const dismissAlerts = async (keys = []) => {
    const cleanKeys = (Array.isArray(keys) ? keys : []).filter(Boolean);
    if (cleanKeys.length === 0) return;
    setData((d) => ({
      ...d,
      dismissedAlerts: Array.from(new Set([...(d.dismissedAlerts || []), ...cleanKeys])),
    }));
    const res = await apiRequest('/alerts/dismiss', {
      method: 'POST',
      body: JSON.stringify({ keys: cleanKeys }),
    });
    if (Array.isArray(res?.dismissedAlerts)) {
      setData((d) => ({ ...d, dismissedAlerts: res.dismissedAlerts }));
    }
    showToast(cleanKeys.length > 1 ? 'All notifications cleared' : 'Notification deleted', 'info');
  };

  const activeSales = data.sales.filter((s) => !s.isDeleted);
  const activePurchases = data.purchases.filter((p) => !p.isDeleted);
  const activePayments = data.payments.filter((p) => !p.isDeleted);

  return (
    <AppContext.Provider
      value={{
        businessProfile: BUSINESS_PROFILE,
        isAuthenticated,
        booting,
        loading,
        ...data,
        sales: activeSales,
        purchases: activePurchases,
        payments: activePayments,
        allSales: data.sales,
        allPurchases: data.purchases,
        allPayments: data.payments,
        toast,
        showToast,
        login,
        logout,
        changePassword,
        requestPasswordOtp,
        resetPasswordWithOtp,
        refreshAll,
        saveCustomer,
        deleteCustomer,
        saveSupplier,
        deleteSupplier,
        saveItem,
        deleteItem,
        adjustStock,
        saveSale,
        deleteSale,
        savePurchase,
        deletePurchase,
        recordPayment,
        updatePayment,
        deletePayment,
        saveAccountEntry,
        recordAccountInstallment,
        deleteAccountEntry,
        addExpense,
        updateExpense,
        deleteExpense,
        dismissAlerts,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
