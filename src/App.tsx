import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  LayoutDashboard,
  Link2,
  Moon,
  Package,
  Receipt,
  Settings,
  Store,
  Sun,
  Truck,
  Warehouse,
  ArrowLeftRight,
  WifiOff,
  LogIn,
  LogOut,
  X,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { CurrencyModal } from './components/CurrencyModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InventoryView } from './components/InventoryView';
import { NetworkView } from './components/NetworkView';
import { ObligationsView } from './components/ObligationsView';
import { OverviewView } from './components/OverviewView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsView } from './components/SettingsView';
import { TransactionsView } from './components/TransactionsView';
import { WorkspaceGate } from './components/WorkspaceGate';
import { AccountUser, useAccountAuth } from './hooks/useAccountAuth';
import { useCommerceStore } from './hooks/useCommerceStore';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { DEFAULT_IQD_PER_USD, isDualCurrency, sanitizeRate } from './lib/format';
import { AppTab, DualCurrency, ROLE_META, RoleType } from './types';

const RATE_STORAGE_KEY = 'mizan_exchange_rate_iqd';
const DISPLAY_CURR_STORAGE_KEY = 'mizan_display_currency';
const SESSION_ROLE_KEY = 'mizan_active_session_role_v1';

function readSavedSessionRole(): RoleType | null {
  if (typeof window === 'undefined') return null;
  const saved = localStorage.getItem(SESSION_ROLE_KEY);
  if (saved === 'shop' || saved === 'rep' || saved === 'distributor') {
    return saved;
  }
  return null;
}

const ROLE_ICONS: Record<RoleType, React.FC<{ className?: string }>> = {
  shop: Store,
  rep: Truck,
  distributor: Warehouse,
};

const NAV_ITEMS: Array<{ id: AppTab; label: string; shortLabel: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'overview', label: 'الرئيسية', shortLabel: 'الرئيسية', icon: LayoutDashboard },
  { id: 'transactions', label: 'العمليات والديون', shortLabel: 'العمليات', icon: ArrowLeftRight },
  { id: 'obligations', label: 'المستحقات والفواتير', shortLabel: 'المستحقات', icon: Receipt },
  { id: 'network', label: 'الربط والشبكة', shortLabel: 'الربط', icon: Link2 },
  { id: 'inventory', label: 'الأصناف والمخزون', shortLabel: 'المخزون', icon: Package },
  { id: 'analytics', label: 'التحليلات المالية', shortLabel: 'التحليلات', icon: BarChart3 },
  { id: 'settings', label: 'الإعدادات والمزامنة', shortLabel: 'الإعدادات', icon: Settings },
];

function CommerceApp() {
  const store = useCommerceStore();
  const accountAuth = useAccountAuth();
  const isOnline = useOnlineStatus();

  const [activeSessionRole, setActiveSessionRole] = useState<RoleType | null>(readSavedSessionRole);
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [openTxSignal, setOpenTxSignal] = useState(0);
  const [openObSignal, setOpenObSignal] = useState(0);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);

  const activeRole: RoleType = activeSessionRole ?? 'shop';

  const [iqdPerUsd, setIqdPerUsd] = useState<number>(() => {
    if (typeof window === 'undefined') return DEFAULT_IQD_PER_USD;
    const saved = Number(localStorage.getItem(RATE_STORAGE_KEY));
    return Number.isFinite(saved) && saved >= 100 && saved <= 20000 ? saved : DEFAULT_IQD_PER_USD;
  });

  const [displayCurrency, setDisplayCurrency] = useState<DualCurrency>(() => {
    if (typeof window === 'undefined') return 'د.ع';
    const saved = localStorage.getItem(DISPLAY_CURR_STORAGE_KEY);
    return saved === '$' ? '$' : 'د.ع';
  });

  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('mizan_theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('mizan_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem(RATE_STORAGE_KEY, String(sanitizeRate(iqdPerUsd)));
  }, [iqdPerUsd]);

  useEffect(() => {
    localStorage.setItem(DISPLAY_CURR_STORAGE_KEY, displayCurrency);
  }, [displayCurrency]);

  const handleEnterWorkspace = (role: RoleType) => {
    setActiveSessionRole(role);
    setActiveTab('overview');
    localStorage.setItem(SESSION_ROLE_KEY, role);
  };

  const handleAccountAuthenticated = (user: AccountUser) => {
    handleEnterWorkspace(user.role);
  };

  const handleLogoutWorkspace = () => {
    void accountAuth.logout();
    setActiveSessionRole(null);
    setActiveTab('overview');
    localStorage.removeItem(SESSION_ROLE_KEY);
  };

  const roleTransactions = useMemo(
    () => store.transactions.filter((t) => t.role === activeRole),
    [store.transactions, activeRole]
  );
  const roleObligations = useMemo(
    () => store.obligations.filter((o) => o.role === activeRole),
    [store.obligations, activeRole]
  );
  const roleProducts = useMemo(
    () => store.products.filter((p) => p.role === activeRole),
    [store.products, activeRole]
  );
  const roleCounterparties = useMemo(
    () => store.counterparties.filter((c) => c.role === activeRole),
    [store.counterparties, activeRole]
  );
  const myEntity = useMemo(
    () => store.myEntities.find((e) => e.entityType === activeRole),
    [store.myEntities, activeRole]
  );

  const baseCurrency = store.profile.currency || 'د.ع';
  const activeDisplayCurrency: string = isDualCurrency(baseCurrency) ? displayCurrency : baseCurrency;

  const handleChangeRate = (nextRate: number) => {
    setIqdPerUsd(sanitizeRate(nextRate));
  };

  const handleQuickAddTx = () => {
    setActiveTab('transactions');
    setOpenTxSignal((n) => n + 1);
  };

  const handleQuickAddOb = () => {
    setActiveTab('obligations');
    setOpenObSignal((n) => n + 1);
  };

  const ActiveRoleIcon = ROLE_ICONS[activeRole];

  if (activeSessionRole === null) {
    return (
      <WorkspaceGate
        darkMode={darkMode}
        isOnline={isOnline}
        isCloudMode={store.isCloudMode}
        authLoading={store.authLoading}
        userDisplayName={store.profile.displayName}
        userEmail={store.profile.email}
        whatsappConfigured={accountAuth.whatsappConfigured}
        apiAvailable={accountAuth.apiAvailable}
        accountLoading={accountAuth.loading}
        accountError={accountAuth.error}
        onClearAccountError={accountAuth.clearError}
        onAccountLogin={accountAuth.login}
        onAccountRequestOtp={accountAuth.requestOtp}
        onAccountResendOtp={accountAuth.resendOtp}
        onAccountVerifyOtp={accountAuth.verifyOtp}
        onAccountAuthenticated={handleAccountAuthenticated}
        onSelectRole={handleEnterWorkspace}
        onToggleDark={() => setDarkMode((v) => !v)}
        onSignIn={store.signIn}
        onSignOut={store.signOut}
      />
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex">
      {/* Desktop Right-Hand RTL Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[264px] shrink-0 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 sticky top-0 h-screen no-print">
        <div className="px-5 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg" alt="ميزان التجارة" className="w-8 h-8 rounded-lg shrink-0" />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              ميزان التجارة
            </span>
          </div>
        </div>

        {/* Current Active Workspace Badge (single program only) */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-h-[44px] px-3 rounded-xl bg-[#0F766E]/10 dark:bg-teal-500/15 text-[#0F766E] dark:text-teal-300">
            <ActiveRoleIcon className="w-4 h-4 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-[#0F766E]/80 dark:text-teal-300/80">
                الواجهة الحالية
              </div>
              <div className="text-sm font-bold truncate">
                {ROLE_META[activeRole].label}
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 min-h-[42px] px-3 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 dark:bg-slate-800 text-[#0F766E] dark:text-teal-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Account / Workspace Logout Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          {accountAuth.accountUser && (
            <div className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-0.5">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate" dir="ltr">
                @{accountAuth.accountUser.username}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums" dir="ltr">
                {accountAuth.accountUser.phone}
              </div>
            </div>
          )}

          {!store.isCloudMode ? (
            <button
              type="button"
              onClick={() => void store.signIn()}
              disabled={store.authLoading}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-xl border border-[#0F766E] text-[#0F766E] dark:text-teal-400 text-xs font-semibold hover:bg-[#0F766E]/5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              مزامنة سحابية (Google)
            </button>
          ) : (
            <div className="px-2 py-1 text-xs text-slate-500 dark:text-slate-400 truncate">
              {store.profile.displayName}
              {store.hasPendingWrites ? ' · جارٍ المزامنة...' : ''}
            </div>
          )}

          <button
            type="button"
            onClick={handleLogoutWorkspace}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>خروج من {ROLE_META[activeRole].shortLabel}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Top Bar (<= 56px) */}
        <header className="sticky top-0 z-30 h-[56px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-2.5 sm:px-4 lg:px-6 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <img src="/icon.svg" alt="ميزان التجارة" className="w-7 h-7 rounded-lg lg:hidden shrink-0" />
            <ActiveRoleIcon className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0 hidden sm:block" />
            <span className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              {ROLE_META[activeRole].shortLabel}
            </span>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            {isDualCurrency(baseCurrency) && (
              <div className="flex items-center gap-1 shrink-0">
                <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setDisplayCurrency('د.ع')}
                    className={`min-h-[30px] px-2 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      displayCurrency === 'د.ع'
                        ? 'bg-[#0F766E] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                    aria-label="عرض بالدينار العراقي"
                  >
                    د.ع
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisplayCurrency('$')}
                    className={`min-h-[30px] px-2 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      displayCurrency === '$'
                        ? 'bg-[#0F766E] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                    aria-label="عرض بالدولار الأمريكي"
                  >
                    $
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCurrencyModal(true)}
                  className="hidden sm:inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                  aria-label="تعديل سعر الصرف وحاسبة التحويل"
                >
                  {Math.round(sanitizeRate(iqdPerUsd) * 100).toLocaleString('en-US')}
                </button>
              </div>
            )}
            <div className="hidden sm:flex">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`lg:hidden min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                activeTab === 'inventory'
                  ? 'bg-slate-100 dark:bg-slate-800 text-[#0F766E] dark:text-teal-400'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              aria-label="الأصناف والمخزون"
            >
              <Package className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`lg:hidden min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-slate-100 dark:bg-slate-800 text-[#0F766E] dark:text-teal-400'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              aria-label="الإعدادات والمزامنة"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={darkMode ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogoutWorkspace}
              className="min-w-[40px] min-h-[40px] px-2 rounded-xl flex items-center justify-center gap-1.5 text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors cursor-pointer"
              aria-label="تسجيل الخروج من البرنامج"
              title="تسجيل الخروج من البرنامج وتبديل الواجهة"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline text-xs font-semibold whitespace-nowrap">خروج</span>
            </button>
          </div>
        </header>

        {/* Sync Error Alert */}
        {store.syncError && (
          <div className="mx-4 lg:mx-6 mt-3 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-300 no-print">
            <span>{store.syncError}</span>
            <button
              type="button"
              onClick={store.clearSyncError}
              className="p-1 hover:bg-amber-100 rounded cursor-pointer"
              aria-label="إغلاق التنبيه"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active View Content */}
        <main className="flex-1 px-4 lg:px-8 py-5 pb-24 lg:pb-10 max-w-[1280px] w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewView
              role={activeRole}
              baseCurrency={baseCurrency}
              displayCurrency={activeDisplayCurrency}
              iqdPerUsd={iqdPerUsd}
              transactions={roleTransactions}
              obligations={roleObligations}
              products={roleProducts}
              sharedTransactions={store.sharedTransactions}
              myEntity={myEntity}
              isCloudMode={store.isCloudMode}
              onNavigate={setActiveTab}
              onQuickAddTx={handleQuickAddTx}
              onQuickAddObligation={handleQuickAddOb}
              onLoadSample={!store.isCloudMode ? store.loadSampleData : undefined}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              role={activeRole}
              baseCurrency={baseCurrency}
              displayCurrency={activeDisplayCurrency}
              iqdPerUsd={iqdPerUsd}
              businessName={myEntity?.businessName || store.profile.displayName}
              platformCode={myEntity?.platformCode}
              transactions={roleTransactions}
              counterparties={roleCounterparties}
              products={roleProducts}
              directory={store.directory}
              isCloudMode={store.isCloudMode}
              openAddSignal={openTxSignal}
              onAddTransaction={store.addTransaction}
              onRecordPayment={store.recordTransactionPayment}
              onDeleteTransaction={store.deleteTransaction}
              onSendShared={store.sendSharedTransaction}
            />
          )}

          {activeTab === 'obligations' && (
            <ObligationsView
              role={activeRole}
              baseCurrency={baseCurrency}
              displayCurrency={activeDisplayCurrency}
              iqdPerUsd={iqdPerUsd}
              obligations={roleObligations}
              openAddSignal={openObSignal}
              onAddObligation={store.addObligation}
              onRecordPayment={store.recordObligationPayment}
              onDeleteObligation={store.deleteObligation}
            />
          )}

          {activeTab === 'network' && (
            <NetworkView
              role={activeRole}
              baseCurrency={baseCurrency}
              displayCurrency={activeDisplayCurrency}
              iqdPerUsd={iqdPerUsd}
              currentUid={store.user?.uid || 'local_owner'}
              isCloudMode={store.isCloudMode}
              myEntity={myEntity}
              directory={store.directory}
              directoryLoading={store.directoryLoading}
              counterparties={roleCounterparties}
              sharedTransactions={store.sharedTransactions}
              onRefreshDirectory={store.refreshDirectory}
              onUpsertEntity={store.upsertPublicEntity}
              onAddCounterparty={store.addCounterparty}
              onDeleteCounterparty={store.deleteCounterparty}
              onSendShared={store.sendSharedTransaction}
              onRespondShared={store.respondSharedTransaction}
              onSignIn={store.signIn}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              role={activeRole}
              baseCurrency={baseCurrency}
              displayCurrency={activeDisplayCurrency}
              iqdPerUsd={iqdPerUsd}
              products={roleProducts}
              onAddProduct={store.addProduct}
              onAdjustStock={store.adjustProductStock}
              onDeleteProduct={store.deleteProduct}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              role={activeRole}
              baseCurrency={baseCurrency}
              displayCurrency={activeDisplayCurrency}
              iqdPerUsd={iqdPerUsd}
              transactions={roleTransactions}
              obligations={roleObligations}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              activeRole={activeRole}
              profile={store.profile}
              displayCurrency={displayCurrency}
              iqdPerUsd={iqdPerUsd}
              isCloudMode={store.isCloudMode}
              isOnline={isOnline}
              authLoading={store.authLoading}
              darkMode={darkMode}
              onToggleDark={() => setDarkMode((v) => !v)}
              onExitWorkspace={handleLogoutWorkspace}
              onChangeDisplayCurrency={setDisplayCurrency}
              onChangeRate={handleChangeRate}
              onOpenCurrencyModal={() => setShowCurrencyModal(true)}
              onSignIn={store.signIn}
              onSignOut={store.signOut}
              onUpdateProfile={store.updateProfile}
              onLoadSample={store.loadSampleData}
              onClearLocal={store.clearLocalData}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (58px -> combined with 56px header < 15% of 812px viewport!) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[58px] pb-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center no-print">
        {(
          [
            NAV_ITEMS[0],
            NAV_ITEMS[1],
            NAV_ITEMS[2],
            NAV_ITEMS[3],
            NAV_ITEMS[5],
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-[#0F766E] dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-[19px] h-[19px]" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Real Offline Status Toast (only rendered when actually offline) */}
      {!isOnline && (
        <div className="fixed bottom-[70px] lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-700 text-white px-3.5 py-2 text-xs font-medium no-print">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>أنت تعمل دون إنترنت — تُحفظ البيانات محلياً</span>
        </div>
      )}

      <CurrencyModal
        open={showCurrencyModal}
        onClose={() => setShowCurrencyModal(false)}
        displayCurrency={displayCurrency}
        iqdPerUsd={iqdPerUsd}
        onChangeDisplayCurrency={setDisplayCurrency}
        onChangeRate={handleChangeRate}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CommerceApp />
    </ErrorBoundary>
  );
}
