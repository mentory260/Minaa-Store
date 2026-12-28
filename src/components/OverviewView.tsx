import React, { useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  AlertCircle,
  Plus,
  Receipt,
  Share2,
  Package,
  TrendingUp,
} from 'lucide-react';
import { convertCurrency, daysUntil, formatConvertedHint, formatMoney, isDualCurrency } from '../lib/format';
import {
  AppTab,
  LedgerTransaction,
  OBLIGATION_CATEGORY_LABELS,
  Obligation,
  ProductItem,
  PublicEntity,
  ROLE_META,
  RoleType,
  STATUS_LABELS,
  SharedTransaction,
  TX_TYPE_LABELS,
} from '../types';

interface Props {
  role: RoleType;
  baseCurrency: string;
  displayCurrency: string;
  iqdPerUsd: number;
  transactions: LedgerTransaction[];
  obligations: Obligation[];
  products: ProductItem[];
  sharedTransactions: SharedTransaction[];
  myEntity?: PublicEntity;
  isCloudMode: boolean;
  onNavigate: (tab: AppTab) => void;
  onQuickAddTx: () => void;
  onQuickAddObligation: () => void;
  onLoadSample?: () => void;
}

export const OverviewView: React.FC<Props> = ({
  role,
  baseCurrency,
  displayCurrency,
  iqdPerUsd,
  transactions,
  obligations,
  products,
  sharedTransactions,
  myEntity,
  isCloudMode,
  onNavigate,
  onQuickAddTx,
  onQuickAddObligation,
  onLoadSample,
}) => {
  const showMoney = (val: number) =>
    formatMoney(convertCurrency(val, baseCurrency, displayCurrency, iqdPerUsd), displayCurrency);
  const showHint = (val: number) =>
    isDualCurrency(displayCurrency)
      ? formatConvertedHint(convertCurrency(val, baseCurrency, displayCurrency, iqdPerUsd), displayCurrency, iqdPerUsd)
      : '';
  const stats = useMemo(() => {
    const sales = transactions
      .filter((t) => t.txType === 'sale')
      .reduce((acc, t) => acc + t.totalAmount, 0);
    const salesCost = transactions
      .filter((t) => t.txType === 'sale')
      .reduce((acc, t) => acc + t.costTotal, 0);
    const purchases = transactions
      .filter((t) => t.txType === 'purchase')
      .reduce((acc, t) => acc + t.totalAmount, 0);
    const receivables = transactions
      .filter((t) => (t.txType === 'sale' || t.txType === 'debt_receivable') && t.remainingAmount > 0)
      .reduce((acc, t) => acc + t.remainingAmount, 0);
    const payables = transactions
      .filter((t) => (t.txType === 'purchase' || t.txType === 'debt_payable') && t.remainingAmount > 0)
      .reduce((acc, t) => acc + t.remainingAmount, 0);

    const obligationsTotal = obligations.reduce((acc, o) => acc + o.totalAmount, 0);
    const obligationsUnpaid = obligations.reduce(
      (acc, o) => acc + Math.max(0, o.totalAmount - o.paidAmount),
      0
    );

    const grossProfit = sales - salesCost;
    const netProfit = grossProfit - obligationsTotal;
    const netPosition = receivables - payables - obligationsUnpaid;

    const overdueTx = transactions.filter((t) => {
      if (t.remainingAmount <= 0 || !t.dueDate) return false;
      const d = daysUntil(t.dueDate);
      return d !== null && d < 0;
    });

    const dueSoonObligations = obligations.filter((o) => {
      if (o.status === 'paid' || !o.dueDate) return false;
      const d = daysUntil(o.dueDate);
      return d !== null && d <= 7;
    });

    const lowStock = products.filter((p) => p.stockQty <= p.minStockAlert);
    const pendingShared = sharedTransactions.filter((s) => s.status === 'pending');

    return {
      sales,
      purchases,
      receivables,
      payables,
      obligationsTotal,
      obligationsUnpaid,
      grossProfit,
      netProfit,
      netPosition,
      overdueTx,
      dueSoonObligations,
      lowStock,
      pendingShared,
    };
  }, [transactions, obligations, products, sharedTransactions]);

  const hasAnyData = transactions.length > 0 || obligations.length > 0 || products.length > 0;

  return (
    <div className="space-y-6">
      {/* Program Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {ROLE_META[role].shortLabel}
            {myEntity ? ` · رمز المنصة ${myEntity.platformCode}` : ''}
            {myEntity?.entityType === 'rep'
              ? ` · ${myEntity.repMode === 'company_rep' ? 'تابع لشركة' : 'مستقل'}`
              : ''}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            {ROLE_META[role].label}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {ROLE_META[role].subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onQuickAddTx}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            تسجيل عملية / دين
          </button>
          <button
            type="button"
            onClick={onQuickAddObligation}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Receipt className="w-4 h-4" />
            {role === 'rep' ? 'إضافة مصروف / سيارة' : 'إضافة مستحق / فاتورة'}
          </button>
        </div>
      </div>

      {/* Empty State Helper */}
      {!hasAnyData && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              دفتر {ROLE_META[role].shortLabel} جاهز للبدء
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              ابدأ بتسجيل أول عملية بيع أو شراء أو دين أو مستحق مالي. جميع البيانات تُحفظ على جهازك وتعمل دون إنترنت.
            </p>
          </div>
          {!isCloudMode && onLoadSample && (
            <button
              type="button"
              onClick={onLoadSample}
              className="min-h-[44px] px-4 rounded-xl border border-[#0F766E] text-[#0F766E] dark:text-teal-400 dark:border-teal-500/60 text-sm font-medium hover:bg-[#0F766E]/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              تحميل بيانات تجريبية للاستكشاف
            </button>
          )}
        </div>
      )}

      {/* Primary 4 KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>الديون لك (عند الناس)</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-2">
            {showMoney(stats.receivables)}
          </div>
          {showHint(stats.receivables) && (
            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
              {showHint(stats.receivables)}
            </div>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            من إجمالي مبيعات {showMoney(stats.sales)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>الديون عليك (للموردين)</span>
            <ArrowUpRight className="w-4 h-4 text-amber-700 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-2">
            {showMoney(stats.payables)}
          </div>
          {showHint(stats.payables) && (
            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
              {showHint(stats.payables)}
            </div>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            مشتريات مسجلة {showMoney(stats.purchases)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {role === 'rep' ? 'مستحقات متبقية (سيارة وفواتير)' : 'مستحقات غير مسددة'}
            </span>
            <Receipt className="w-4 h-4 text-red-700 dark:text-red-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400 mt-2">
            {showMoney(stats.obligationsUnpaid)}
          </div>
          {showHint(stats.obligationsUnpaid) && (
            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
              {showHint(stats.obligationsUnpaid)}
            </div>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            إجمالي الالتزامات {showMoney(stats.obligationsTotal)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>صافي الربح بعد المصاريف</span>
            <TrendingUp className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />
          </div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums mt-2 ${
              stats.netProfit >= 0
                ? 'text-slate-900 dark:text-white'
                : 'text-red-700 dark:text-red-400'
            }`}
          >
            {showMoney(stats.netProfit)}
          </div>
          {showHint(stats.netProfit) && (
            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
              {showHint(stats.netProfit)}
            </div>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            صافي المركز المالي: {showMoney(stats.netPosition)}
          </p>
        </div>
      </div>

      {/* Attention Row + Recent Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              أحدث العمليات والديون
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-medium text-[#0F766E] dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              عرض الكل
            </button>
          </div>

          {transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              لا توجد عمليات مسجلة بعد في هذا القسم.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {transactions.slice(0, 6).map((tx) => {
                const isIn = tx.txType === 'sale' || tx.txType === 'debt_receivable';
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {tx.counterpartyName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {TX_TYPE_LABELS[tx.txType]} · {tx.itemSummary} ·{' '}
                        <span className="font-mono">{tx.txDate}</span>
                      </div>
                    </div>
                    <div className="text-left shrink-0 tabular-nums">
                      <div
                        className={`text-sm font-bold font-mono ${
                          isIn
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {showMoney(tx.totalAmount)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {STATUS_LABELS[tx.status]}
                        {tx.remainingAmount > 0
                          ? ` · متبقي ${showMoney(tx.remainingAmount)}`
                          : ''}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Alerts & Action Queue */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            متابعات ومستحقات قريبة
          </h2>

          {stats.overdueTx.length === 0 &&
          stats.dueSoonObligations.length === 0 &&
          stats.lowStock.length === 0 &&
          stats.pendingShared.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              لا توجد مستحقات متأخرة أو تنبيهات عاجلة حالياً.
            </p>
          ) : (
            <div className="space-y-4">
              {stats.pendingShared.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('network')}
                  className="w-full text-right flex items-start gap-3 p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900 hover:bg-teal-50 transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-[#0F766E] dark:text-teal-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {stats.pendingShared.length} فواتير مشتركة بانتظار التأكيد
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      افتح قسم الربط والشبكة للمراجعة والتأكيد
                    </div>
                  </div>
                </button>
              )}

              {stats.overdueTx.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('transactions')}
                  className="w-full text-right flex items-start gap-3 p-3 rounded-xl bg-red-50/70 dark:bg-red-950/25 border border-red-200/70 dark:border-red-900/60 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {stats.overdueTx.length} ديون/فواتير تجاوزت موعد السداد
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                      {stats.overdueTx.map((t) => t.counterpartyName).slice(0, 2).join(' · ')}
                    </div>
                  </div>
                </button>
              )}

              {stats.dueSoonObligations.slice(0, 3).map((ob) => {
                const d = daysUntil(ob.dueDate);
                return (
                  <button
                    key={ob.id}
                    type="button"
                    onClick={() => onNavigate('obligations')}
                    className="w-full text-right flex items-center justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-800 last:border-0 hover:text-[#0F766E] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {ob.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {OBLIGATION_CATEGORY_LABELS[ob.category]} ·{' '}
                        {d !== null && d < 0
                          ? `متأخر ${Math.abs(d)} يوم`
                          : d === 0
                          ? 'يستحق اليوم'
                          : `خلال ${d} أيام`}
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-amber-700 dark:text-amber-400 shrink-0 tabular-nums">
                      {showMoney(Math.max(0, ob.totalAmount - ob.paidAmount))}
                    </span>
                  </button>
                );
              })}

              {stats.lowStock.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('inventory')}
                  className="w-full text-right flex items-start gap-3 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-900/60 hover:bg-amber-50 transition-colors cursor-pointer"
                >
                  <Package className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {stats.lowStock.length} أصناف وصلت للحد الأدنى
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                      {stats.lowStock.map((p) => p.name).slice(0, 2).join(' · ')}
                    </div>
                  </div>
                </button>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-[#0F766E] dark:text-teal-400 hover:underline cursor-pointer"
            >
              فتح التحليلات المالية الكاملة
            </button>
            <button
              type="button"
              onClick={() => onNavigate('network')}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
            >
              دليل الموردين والمندوبين
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
