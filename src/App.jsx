import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { Toast } from './components/common/Toast';
import { LoginPage } from './components/auth/LoginPage';
import { ChangePasswordModal } from './components/auth/ChangePasswordModal';
import { Dashboard } from './components/dashboard/Dashboard';
import { SalesList } from './components/sales/SalesList';
import { SaleFormModal } from './components/sales/SaleFormModal';
import { PurchasesList } from './components/purchases/PurchasesList';
import { PurchaseFormModal } from './components/purchases/PurchaseFormModal';
import { ReportsPage } from './components/reports/ReportsPage';
import { ProfitLossPage } from './components/reports/ProfitLossPage';
import { MoreHub } from './components/more/MoreHub';
import { PartiesPage } from './components/parties/PartiesPage';
import { ItemsAndStockPage } from './components/items/ItemsAndStockPage';
import { AdvancesPaymentsPage } from './components/payments/AdvancesPaymentsPage';
import { RecordPaymentModal } from './components/payments/RecordPaymentModal';
import { InvoicesListPage } from './components/invoices/InvoicesListPage';
import { InvoicePreviewModal } from './components/invoices/InvoicePreviewModal';
import { TransactionHistoryPage } from './components/transactions/TransactionHistoryPage';

const MainRouter = () => {
  const { isAuthenticated } = useApp();
  const [route, setRoute] = useState('home');

  // Global Modals
  const [saleModal, setSaleModal] = useState({ open: false, editing: null });
  const [purModal, setPurModal] = useState({ open: false, editing: null });
  const [payModal, setPayModal] = useState({ open: false, partyType: 'Customer', bill: null });
  const [invoiceSale, setInvoiceSale] = useState(null);
  const [changePwdOpen, setChangePwdOpen] = useState(false);

  if (!isAuthenticated) {
    return (
      <>
        <LoginPage />
        <Toast />
      </>
    );
  }

  const openNewSale = () => setSaleModal({ open: true, editing: null });
  const openEditSale = (sale) => setSaleModal({ open: true, editing: sale });
  const openNewPurchase = () => setPurModal({ open: true, editing: null });
  const openEditPurchase = (pur) => setPurModal({ open: true, editing: pur });
  const openRecordPayment = () => setPayModal({ open: true, partyType: 'Customer', bill: null });
  const openBillPayment = (partyType, bill) => setPayModal({ open: true, partyType, bill });

  const renderPage = () => {
    switch (route) {
      case 'home':
        return (
          <Dashboard
            onNavigate={setRoute}
            onOpenNewSale={openNewSale}
            onOpenNewPurchase={openNewPurchase}
            onOpenRecordPayment={openRecordPayment}
            onOpenInvoice={setInvoiceSale}
          />
        );
      case 'sales':
        return (
          <SalesList
            onOpenNewSale={openNewSale}
            onEditSale={openEditSale}
            onOpenInvoice={setInvoiceSale}
            onRecordBillPayment={openBillPayment}
          />
        );
      case 'purchases':
        return (
          <PurchasesList
            onOpenNewPurchase={openNewPurchase}
            onEditPurchase={openEditPurchase}
            onRecordBillPayment={openBillPayment}
          />
        );
      case 'reports':
        return <ReportsPage onNavigate={setRoute} />;
      case 'more':
        return <MoreHub onNavigate={setRoute} />;
      case 'customers':
        return <PartiesPage kind="Customer" />;
      case 'suppliers':
        return <PartiesPage kind="Supplier" />;
      case 'items':
        return <ItemsAndStockPage mode="items" />;
      case 'stock':
        return <ItemsAndStockPage mode="stock" />;
      case 'invoices':
        return <InvoicesListPage onOpenInvoice={setInvoiceSale} />;
      case 'payments':
        return <AdvancesPaymentsPage onOpenRecordPayment={openRecordPayment} />;
      case 'profit-loss':
        return <ProfitLossPage />;
      case 'transactions':
        return <TransactionHistoryPage />;
      default:
        return (
          <Dashboard
            onNavigate={setRoute}
            onOpenNewSale={openNewSale}
            onOpenNewPurchase={openNewPurchase}
            onOpenRecordPayment={openRecordPayment}
            onOpenInvoice={setInvoiceSale}
          />
        );
    }
  };

  return (
    <>
      <AppShell
        activeRoute={route}
        onNavigate={setRoute}
        onOpenChangePassword={() => setChangePwdOpen(true)}
      >
        {renderPage()}
      </AppShell>

      <SaleFormModal
        isOpen={saleModal.open}
        editingSale={saleModal.editing}
        onClose={() => setSaleModal({ open: false, editing: null })}
      />
      <PurchaseFormModal
        isOpen={purModal.open}
        editingPurchase={purModal.editing}
        onClose={() => setPurModal({ open: false, editing: null })}
      />
      <RecordPaymentModal
        isOpen={payModal.open}
        presetPartyType={payModal.partyType}
        presetBill={payModal.bill}
        onClose={() => setPayModal({ open: false, partyType: 'Customer', bill: null })}
      />
      <InvoicePreviewModal
        isOpen={Boolean(invoiceSale)}
        sale={invoiceSale}
        onClose={() => setInvoiceSale(null)}
      />
      <ChangePasswordModal
        isOpen={changePwdOpen}
        onClose={() => setChangePwdOpen(false)}
      />
      <Toast />
    </>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}
