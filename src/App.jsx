import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { Toast } from './components/common/Toast';
import { LoginPage } from './components/auth/LoginPage';
import { ChangePasswordModal } from './components/auth/ChangePasswordModal';
import { Dashboard } from './components/dashboard/Dashboard';
import { SalesList } from './components/sales/SalesList';
import { SaleDetailPage } from './components/sales/SaleDetailPage';
import { SaleFormModal } from './components/sales/SaleFormModal';
import { PurchasesList } from './components/purchases/PurchasesList';
import { PurchaseDetailPage } from './components/purchases/PurchaseDetailPage';
import { PurchaseFormModal } from './components/purchases/PurchaseFormModal';
import { ReportsPage } from './components/reports/ReportsPage';
import { ProfitLossPage } from './components/reports/ProfitLossPage';
import { MoreHub } from './components/more/MoreHub';
import { PartiesPage } from './components/parties/PartiesPage';
import { InventoryPage } from './components/inventory/InventoryPage';
import { AccountLedgerPage } from './components/accounts/AccountLedgerPage';
import { AdvancesPaymentsPage } from './components/payments/AdvancesPaymentsPage';
import { RecordPaymentModal } from './components/payments/RecordPaymentModal';
import { InvoicesListPage } from './components/invoices/InvoicesListPage';
import { InvoicePreviewModal } from './components/invoices/InvoicePreviewModal';
import { TransactionHistoryPage } from './components/transactions/TransactionHistoryPage';
import { PettyCashPage } from './components/expenses/PettyCashPage';

const MainRouter = () => {
  const { isAuthenticated } = useApp();
  const [route, setRoute] = useState('home');

  // Global Modals
  const [saleModal, setSaleModal] = useState({ open: false, editing: null, openInvoiceOnSave: false });
  const [purModal, setPurModal] = useState({ open: false, editing: null });
  const [payModal, setPayModal] = useState({ open: false, partyType: 'Customer', bill: null });
  const [invoiceSale, setInvoiceSale] = useState(null);
  const [selectedSaleId, setSelectedSaleId] = useState(null);
  const [selectedPurchaseId, setSelectedPurchaseId] = useState(null);
  const [selectedSupplierLedgerId, setSelectedSupplierLedgerId] = useState(null);
  const [selectedCustomerLedgerId, setSelectedCustomerLedgerId] = useState(null);
  const [changePwdOpen, setChangePwdOpen] = useState(false);

  if (!isAuthenticated) {
    return (
      <>
        <LoginPage />
        <Toast />
      </>
    );
  }

  const openNewSale = () => setSaleModal({ open: true, editing: null, openInvoiceOnSave: false });
  const openGenerateInvoice = () => setSaleModal({ open: true, editing: null, openInvoiceOnSave: true });
  const openEditSale = (sale) => setSaleModal({ open: true, editing: sale, openInvoiceOnSave: false });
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
            onOpenGenerateInvoice={openGenerateInvoice}
            onOpenInvoice={setInvoiceSale}
          />
        );
      case 'sales':
        if (selectedSaleId) {
          return (
            <SaleDetailPage
              saleId={selectedSaleId}
              onBack={() => setSelectedSaleId(null)}
              onOpenInvoice={setInvoiceSale}
            />
          );
        }
        return (
          <SalesList
            onOpenNewSale={openNewSale}
            onEditSale={openEditSale}
            onOpenSaleDetail={(id) => setSelectedSaleId(id)}
            onOpenInvoice={setInvoiceSale}
            onRecordBillPayment={openBillPayment}
          />
        );
      case 'purchases':
        if (selectedPurchaseId) {
          return (
            <PurchaseDetailPage
              purchaseId={selectedPurchaseId}
              onBack={() => setSelectedPurchaseId(null)}
              onOpenSupplierLedger={(supId) => {
                setSelectedPurchaseId(null);
                setSelectedSupplierLedgerId(supId);
                setRoute('suppliers');
              }}
            />
          );
        }
        return (
          <PurchasesList
            onOpenNewPurchase={openNewPurchase}
            onEditPurchase={openEditPurchase}
            onOpenPurchaseDetail={(id) => setSelectedPurchaseId(id)}
            onRecordBillPayment={openBillPayment}
          />
        );
      case 'reports':
        return (
          <ReportsPage
            onOpenSaleDetail={(id) => {
              setSelectedSaleId(id);
              setRoute('sales');
            }}
            onOpenPurchaseDetail={(id) => {
              setSelectedPurchaseId(id);
              setRoute('purchases');
            }}
            onOpenCustomerProfile={(custId) => {
              setSelectedCustomerLedgerId(custId);
              setRoute('customers');
            }}
            onOpenSupplierProfile={(supId) => {
              setSelectedSupplierLedgerId(supId);
              setRoute('suppliers');
            }}
          />
        );
      case 'more':
        return <MoreHub onNavigate={setRoute} />;
      case 'customers':
        return (
          <PartiesPage
            kind="Customer"
            initialPartyId={selectedCustomerLedgerId}
            onClearInitialParty={() => setSelectedCustomerLedgerId(null)}
          />
        );
      case 'suppliers':
        return (
          <PartiesPage
            kind="Supplier"
            initialPartyId={selectedSupplierLedgerId}
            onClearInitialParty={() => setSelectedSupplierLedgerId(null)}
          />
        );
      case 'inventory':
        return <InventoryPage />;
      case 'account-ledger':
        return <AccountLedgerPage />;
      case 'invoices':
        return (
          <InvoicesListPage
            onOpenInvoice={setInvoiceSale}
            onGenerateNewInvoice={openGenerateInvoice}
          />
        );
      case 'payments':
        return <AdvancesPaymentsPage onOpenRecordPayment={openRecordPayment} />;
      case 'profit-loss':
        return <ProfitLossPage />;
      case 'petty-cash':
        return <PettyCashPage />;
      case 'transactions':
        return (
          <TransactionHistoryPage
            onOpenSaleDetail={(id) => {
              setSelectedSaleId(id);
              setRoute('sales');
            }}
            onOpenPurchaseDetail={(id) => {
              setSelectedPurchaseId(id);
              setRoute('purchases');
            }}
          />
        );
      default:
        return (
          <Dashboard
            onNavigate={setRoute}
            onOpenNewSale={openNewSale}
            onOpenNewPurchase={openNewPurchase}
            onOpenRecordPayment={openRecordPayment}
            onOpenGenerateInvoice={openGenerateInvoice}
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
        openInvoiceOnSave={saleModal.openInvoiceOnSave}
        onInvoiceGenerated={(sale) => setInvoiceSale(sale)}
        onClose={() => setSaleModal({ open: false, editing: null, openInvoiceOnSave: false })}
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
