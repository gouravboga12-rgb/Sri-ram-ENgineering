import React, { createContext, useContext, useState, useEffect } from 'react';
import businessProfileData from '../data/businessProfile.json';
import customersData from '../data/customers.json';
import suppliersData from '../data/suppliers.json';
import itemsData from '../data/items.json';
import salesData from '../data/sales.json';
import purchasesData from '../data/purchases.json';
import paymentsData from '../data/payments.json';
import expensesData from '../data/expenses.json';
import accountEntriesData from '../data/accountEntries.json';
import { computeBillStatus, getTodayISO, getNowTime } from '../utils/formatters';

const AppContext = createContext(null);

const STORAGE_KEY = 'srirama_stores_prototype_v2';

const loadInitialState = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('Failed to parse saved state:', e);
  }
  return {
    isAuthenticated: true,
    adminPassword: 'admin123',
    customers: customersData,
    suppliers: suppliersData,
    items: itemsData,
    sales: salesData,
    purchases: purchasesData,
    payments: paymentsData,
    expenses: expensesData,
    accountEntries: accountEntriesData,
    stockMovements: [
      {
        id: 'sm-1',
        itemId: 'item-1',
        itemName: 'NESA 5HP Submersible Pump',
        date: '2026-12-22',
        type: 'Purchase Inward',
        ref: 'PUR-000186',
        delta: 4,
        rate: 16500,
      },
      {
        id: 'sm-2',
        itemId: 'item-1',
        itemName: 'NESA 5HP Submersible Pump',
        date: '2026-12-21',
        type: 'Sale Outward',
        ref: 'INV-000320',
        delta: -1,
        rate: 19500,
      },
    ],
  };
};

export const AppProvider = ({ children }) => {
  const [state, setState] = useState(loadInitialState);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to persist state:', e);
    }
  }, [state]);

  const showToast = (message, type = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  };

  const login = (username, password) => {
    if (
      (username.trim().toLowerCase() === 'admin' || username.trim() === '7993998991') &&
      password === state.adminPassword
    ) {
      setState((s) => ({ ...s, isAuthenticated: true }));
      showToast('Welcome back, Prashanth Kumar');
      return true;
    }
    return false;
  };

  const logout = () => {
    setState((s) => ({ ...s, isAuthenticated: false }));
    showToast('Signed out successfully', 'info');
  };

  const changePassword = (currentPwd, newPwd) => {
    if (currentPwd !== state.adminPassword)
      return { ok: false, error: 'Current password is incorrect.' };
    if (newPwd.length < 4)
      return { ok: false, error: 'New password must be at least 4 characters.' };
    setState((s) => ({ ...s, adminPassword: newPwd }));
    showToast('Admin password updated');
    return { ok: true };
  };

  const resetDemoData = () => {
    const fresh = {
      isAuthenticated: true,
      adminPassword: 'admin123',
      customers: customersData,
      suppliers: suppliersData,
      items: itemsData,
      sales: salesData,
      purchases: purchasesData,
      payments: paymentsData,
      expenses: expensesData,
      accountEntries: accountEntriesData,
      stockMovements: [],
    };
    setState(fresh);
    showToast('Demo data reset to defaults', 'info');
  };

  // --- Customers ---
  const saveCustomer = (customer) => {
    let saved = customer;
    setState((s) => {
      const exists = s.customers.some((c) => c.id === customer.id);
      if (exists) {
        return { ...s, customers: s.customers.map((c) => (c.id === customer.id ? customer : c)) };
      }
      const nextNum = s.customers.length + 1;
      const created = {
        ...customer,
        id: `cust-${Date.now()}`,
        code: `CUST-${String(nextNum).padStart(3, '0')}`,
        advanceBalance: Number(customer.advanceBalance) || 0,
      };
      saved = created;
      return { ...s, customers: [created, ...s.customers] };
    });
    showToast('Customer saved');
    return saved;
  };

  const deleteCustomer = (id) => {
    setState((s) => ({ ...s, customers: s.customers.filter((c) => c.id !== id) }));
    showToast('Customer deleted', 'info');
  };

  // --- Suppliers ---
  const saveSupplier = (supplier) => {
    let saved = supplier;
    setState((s) => {
      const exists = s.suppliers.some((sup) => sup.id === supplier.id);
      if (exists) {
        return {
          ...s,
          suppliers: s.suppliers.map((sup) => (sup.id === supplier.id ? supplier : sup)),
        };
      }
      const nextNum = s.suppliers.length + 1;
      const created = {
        ...supplier,
        id: `sup-${Date.now()}`,
        code: `SUP-${String(nextNum).padStart(3, '0')}`,
        advancePaid: Number(supplier.advancePaid) || 0,
      };
      saved = created;
      return { ...s, suppliers: [created, ...s.suppliers] };
    });
    showToast('Supplier saved');
    return saved;
  };

  const deleteSupplier = (id) => {
    setState((s) => ({ ...s, suppliers: s.suppliers.filter((sup) => sup.id !== id) }));
    showToast('Supplier deleted', 'info');
  };

  // --- Inventory Items ---
  const saveItem = (item) => {
    let saved = item;
    setState((s) => {
      const exists = s.items.some((i) => i.id === item.id);
      if (exists) {
        return { ...s, items: s.items.map((i) => (i.id === item.id ? item : i)) };
      }
      const created = { ...item, id: `item-${Date.now()}` };
      saved = created;
      return { ...s, items: [created, ...s.items] };
    });
    showToast('Product saved to inventory');
    return saved;
  };

  const deleteItem = (id) => {
    setState((s) => ({ ...s, items: s.items.filter((i) => i.id !== id) }));
    showToast('Product removed', 'info');
  };

  const adjustStock = (itemId, delta, reason = 'Manual Adjustment') => {
    const d = Number(delta) || 0;
    if (d === 0) return;
    setState((s) => {
      const target = s.items.find((i) => i.id === itemId);
      if (!target) return s;
      const newQty = Math.max(0, (Number(target.stockQty) || 0) + d);
      const movement = {
        id: `sm-${Date.now()}`,
        itemId,
        itemName: target.name,
        date: getTodayISO(),
        type: reason,
        ref: 'ADJ',
        delta: d,
        rate: target.purchaseRate,
      };
      return {
        ...s,
        items: s.items.map((i) => (i.id === itemId ? { ...i, stockQty: newQty } : i)),
        stockMovements: [movement, ...(s.stockMovements || [])],
      };
    });
    showToast('Inventory stock updated');
  };

  // --- Sales (returns created/updated sale for immediate invoice preview) ---
  const saveSale = (saleInput) => {
    let resultSale = null;
    setState((s) => {
      const exists = s.sales.some((x) => x.id === saleInput.id);
      const total = saleInput.items.reduce((sum, i) => sum + Number(i.total || 0), 0);
      const adv = Number(saleInput.advanceAdjusted) || 0;
      const paid = Number(saleInput.paidAmount) || 0;
      const balance = Math.max(0, total - adv - paid);
      const status = computeBillStatus(total, paid, adv);

      if (exists) {
        const updated = { ...saleInput, total, advanceAdjusted: adv, paidAmount: paid, balance, status };
        resultSale = updated;
        return { ...s, sales: s.sales.map((x) => (x.id === saleInput.id ? updated : x)) };
      }

      const nextInvNo = `INV-${String(322 + s.sales.length - 5).padStart(6, '0')}`;
      const created = {
        ...saleInput,
        id: `sale-${Date.now()}`,
        invoiceNo: saleInput.invoiceNo || nextInvNo,
        date: saleInput.date || getTodayISO(),
        time: saleInput.time || getNowTime(),
        total,
        advanceAdjusted: adv,
        paidAmount: paid,
        balance,
        status,
      };
      resultSale = created;

      // Deduct stock & log stock movements
      const newMovements = [];
      const updatedItems = s.items.map((item) => {
        const line = created.items.find((li) => li.itemId === item.id);
        if (!line) return item;
        newMovements.push({
          id: `sm-${Date.now()}-${item.id}`,
          itemId: item.id,
          itemName: item.name,
          date: created.date,
          type: `Sale to ${created.customerName}`,
          ref: created.invoiceNo,
          delta: -Number(line.qty || 0),
          rate: Number(line.rate || item.saleRate),
        });
        return {
          ...item,
          stockQty: Math.max(0, item.stockQty - Number(line.qty || 0)),
          saleRate: Number(line.rate || item.saleRate),
        };
      });

      const updatedCustomers = s.customers.map((c) =>
        c.id === created.customerId
          ? { ...c, advanceBalance: Math.max(0, (c.advanceBalance || 0) - adv) }
          : c
      );

      const initialPayments = [];
      if (paid > 0) {
        initialPayments.push({
          id: `pay-${Date.now()}`,
          date: created.date,
          time: created.time,
          partyType: 'Customer',
          partyId: created.customerId,
          partyName: created.customerName,
          type: 'Bill Payment',
          refBillId: created.id,
          refBillNo: created.invoiceNo,
          amount: paid,
          mode: saleInput.paymentMode || 'Cash',
          notes: adv > 0 ? `Initial payment + ₹${adv} advance adjusted` : 'Initial bill payment',
        });
      }

      return {
        ...s,
        sales: [created, ...s.sales],
        items: updatedItems,
        customers: updatedCustomers,
        payments: [...initialPayments, ...s.payments],
        stockMovements: [...newMovements, ...(s.stockMovements || [])],
      };
    });
    showToast('Sale saved & inventory updated');
    return resultSale;
  };

  const deleteSale = (id) => {
    setState((s) => ({ ...s, sales: s.sales.filter((x) => x.id !== id) }));
    showToast('Sale deleted', 'info');
  };

  // --- Purchases ---
  const savePurchase = (purInput) => {
    setState((s) => {
      const exists = s.purchases.some((x) => x.id === purInput.id);
      const total = purInput.items.reduce((sum, i) => sum + Number(i.total || 0), 0);
      const adv = Number(purInput.advanceAdjusted) || 0;
      const paid = Number(purInput.paidAmount) || 0;
      const balance = Math.max(0, total - adv - paid);
      const status = computeBillStatus(total, paid, adv);

      if (exists) {
        const updated = { ...purInput, total, advanceAdjusted: adv, paidAmount: paid, balance, status };
        return { ...s, purchases: s.purchases.map((x) => (x.id === purInput.id ? updated : x)) };
      }

      const nextBillNo = `PUR-${String(187 + s.purchases.length - 4).padStart(6, '0')}`;
      const created = {
        ...purInput,
        id: `pur-${Date.now()}`,
        billNo: purInput.billNo || nextBillNo,
        date: purInput.date || getTodayISO(),
        time: purInput.time || getNowTime(),
        total,
        advanceAdjusted: adv,
        paidAmount: paid,
        balance,
        status,
      };

      // Add stock, update latest admin-entered purchaseRate & log stock movements
      const newMovements = [];
      const updatedItems = s.items.map((item) => {
        const line = created.items.find((li) => li.itemId === item.id);
        if (!line) return item;
        newMovements.push({
          id: `sm-${Date.now()}-${item.id}`,
          itemId: item.id,
          itemName: item.name,
          date: created.date,
          type: `Purchase from ${created.supplierName}`,
          ref: created.billNo,
          delta: Number(line.qty || 0),
          rate: Number(line.rate || item.purchaseRate),
        });
        return {
          ...item,
          stockQty: item.stockQty + Number(line.qty || 0),
          purchaseRate: Number(line.rate || item.purchaseRate),
        };
      });

      const updatedSuppliers = s.suppliers.map((sup) =>
        sup.id === created.supplierId
          ? { ...sup, advancePaid: Math.max(0, (sup.advancePaid || 0) - adv) }
          : sup
      );

      return {
        ...s,
        purchases: [created, ...s.purchases],
        items: updatedItems,
        suppliers: updatedSuppliers,
        stockMovements: [...newMovements, ...(s.stockMovements || [])],
      };
    });
    showToast('Purchase saved & inventory updated');
  };

  const deletePurchase = (id) => {
    setState((s) => ({ ...s, purchases: s.purchases.filter((x) => x.id !== id) }));
    showToast('Purchase deleted', 'info');
  };

  // --- Payments & Advances ---
  const recordPayment = (payInput) => {
    const amt = Number(payInput.amount) || 0;
    if (amt <= 0) return;

    setState((s) => {
      const created = {
        ...payInput,
        id: `pay-${Date.now()}`,
        date: payInput.date || getTodayISO(),
        time: getNowTime(),
        amount: amt,
      };

      let updatedSales = s.sales;
      let updatedPurchases = s.purchases;
      let updatedCustomers = s.customers;
      let updatedSuppliers = s.suppliers;

      if (payInput.type === 'Advance') {
        if (payInput.partyType === 'Customer') {
          updatedCustomers = s.customers.map((c) =>
            c.id === payInput.partyId ? { ...c, advanceBalance: (c.advanceBalance || 0) + amt } : c
          );
        } else {
          updatedSuppliers = s.suppliers.map((sup) =>
            sup.id === payInput.partyId ? { ...sup, advancePaid: (sup.advancePaid || 0) + amt } : sup
          );
        }
      } else if (payInput.type === 'Bill Payment' && payInput.refBillId) {
        if (payInput.partyType === 'Customer') {
          updatedSales = s.sales.map((sale) => {
            if (sale.id !== payInput.refBillId) return sale;
            const newPaid = sale.paidAmount + amt;
            const newBal = Math.max(0, sale.total - sale.advanceAdjusted - newPaid);
            return {
              ...sale,
              paidAmount: newPaid,
              balance: newBal,
              status: computeBillStatus(sale.total, newPaid, sale.advanceAdjusted),
            };
          });
        } else {
          updatedPurchases = s.purchases.map((pur) => {
            if (pur.id !== payInput.refBillId) return pur;
            const newPaid = pur.paidAmount + amt;
            const newBal = Math.max(0, pur.total - pur.advanceAdjusted - newPaid);
            return {
              ...pur,
              paidAmount: newPaid,
              balance: newBal,
              status: computeBillStatus(pur.total, newPaid, pur.advanceAdjusted),
            };
          });
        }
      }

      return {
        ...s,
        payments: [created, ...s.payments],
        sales: updatedSales,
        purchases: updatedPurchases,
        customers: updatedCustomers,
        suppliers: updatedSuppliers,
      };
    });
    showToast(`${payInput.type} of ₹${amt.toLocaleString('en-IN')} recorded`);
  };

  // --- Account Ledger (External Credits & Repayments) ---
  const saveAccountEntry = (entry) => {
    setState((s) => {
      const list = s.accountEntries || [];
      const exists = list.some((e) => e.id === entry.id);
      if (exists) {
        return { ...s, accountEntries: list.map((e) => (e.id === entry.id ? entry : e)) };
      }
      const created = {
        ...entry,
        id: `acc-${Date.now()}`,
        amountTaken: Number(entry.amountTaken) || 0,
        payments: entry.payments || [],
      };
      return { ...s, accountEntries: [created, ...list] };
    });
    showToast('Account entry saved');
  };

  const recordAccountInstallment = (entryId, payment) => {
    const amt = Number(payment.amount) || 0;
    if (amt <= 0) return;
    setState((s) => ({
      ...s,
      accountEntries: (s.accountEntries || []).map((e) =>
        e.id === entryId
          ? {
              ...e,
              payments: [
                { ...payment, id: `apay-${Date.now()}`, amount: amt },
                ...(e.payments || []),
              ],
            }
          : e
      ),
    }));
    showToast(`Payment of ₹${amt.toLocaleString('en-IN')} recorded`);
  };

  const deleteAccountEntry = (id) => {
    setState((s) => ({
      ...s,
      accountEntries: (s.accountEntries || []).filter((e) => e.id !== id),
    }));
    showToast('Account entry deleted', 'info');
  };

  // --- Expenses ---
  const addExpense = (expense) => {
    setState((s) => ({
      ...s,
      expenses: [
        { ...expense, id: `exp-${Date.now()}`, amount: Number(expense.amount) || 0 },
        ...s.expenses,
      ],
    }));
    showToast('Expense recorded');
  };

  const deleteExpense = (id) => {
    setState((s) => ({ ...s, expenses: s.expenses.filter((e) => e.id !== id) }));
    showToast('Expense deleted', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        businessProfile: businessProfileData,
        ...state,
        toast,
        showToast,
        login,
        logout,
        changePassword,
        resetDemoData,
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
        saveAccountEntry,
        recordAccountInstallment,
        deleteAccountEntry,
        addExpense,
        deleteExpense,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
