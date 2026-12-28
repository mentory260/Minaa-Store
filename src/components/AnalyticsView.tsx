import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { convertCurrency, daysUntil, formatMoney } from '../lib/format';
import {
  LedgerTransaction,
  OBLIGATION_CATEGORY_LABELS,
  Obligation,
  ROLE_META,
  RoleType,
} from '../types';

interface Props {
  role: RoleType;
  baseCurrency: string;
  displayCurrency: string;
  iqdPerUsd: number;
  transactions: LedgerTransaction[];
  obligations: Obligation[];
  allTransactions: LedgerTransaction[];
  allObligations: Obligation[];
}

const CHART_COLORS = ['#0F766E', '#D97706', '#2563EB', '#DC2626', '#475569', '#059669', '#7C3AED'];

export const AnalyticsView: React.FC<Props> = ({
  role,
  baseCurrency,
  displayCurrency,
  iqdPerUsd,
  transactions,
  obligations,
  allTransactions,
  allObligations,
}) => {
  const toDisp = (val: number) => convertCurrency(val, baseCurrency, displayCurrency, iqdPerUsd);
  const analysis = useMemo(() => {
    const sales = transactions
      .filter((t) => t.txType === 'sale')
      .reduce((s, t) => s + t.totalAmount, 0);
    const salesCost = transactions
      .filter((t) => t.txType === 'sale')
      .reduce((s, t) => s + t.costTotal, 0);
    const purchases = transactions
      .filter((t) => t.txType === 'purchase')
      .reduce((s, t) => s + t.totalAmount, 0);
    const collected = transactions
      .filter((t) => t.txType === 'sale' || t.txType === 'debt_receivable')
      .reduce((s, t) => s + t.paidAmount, 0);
    const totalReceivableScope = transactions
      .filter((t) => t.txType === 'sale' || t.txType === 'debt_receivable')
      .reduce((s, t) => s + t.totalAmount, 0);
    const totalObligations = obligations.reduce((s, o) => s + o.totalAmount, 0);

    const grossProfit = sales - salesCost;
    const netProfit = grossProfit - totalObligations;
    const grossMarginPct = sales > 0 ? Math.round((grossProfit / sales) * 100) : 0;
    const collectionRate = totalReceivableScope > 0 ? Math.round((collected / totalReceivableScope) * 100) : 0;
    const breakEvenSales = grossMarginPct > 0 ? Math.round(totalObligations / (grossMarginPct / 100)) : 0;

    // Obligations by category
    const obMap = new Map<string, number>();
    obligations.forEach((o) => {
      const lbl = OBLIGATION_CATEGORY_LABELS[o.category];
      obMap.set(lbl, (obMap.get(lbl) || 0) + o.totalAmount);
    });
    const obligationChart = Array.from(obMap.entries())
      .map(([name, value]) => ({ name, value: toDisp(value) }))
      .sort((a, b) => b.value - a.value);

    // Cashflow comparison chart
    const cashflowData = [
      { name: 'المبيعات', amount: Math.round(toDisp(sales)) },
      { name: 'المشتريات', amount: Math.round(toDisp(purchases)) },
      { name: 'المستحقات', amount: Math.round(toDisp(totalObligations)) },
      { name: 'صافي الربح', amount: Math.round(Math.max(0, toDisp(netProfit))) },
    ];

    // Debt aging buckets (receivables)
    let overdue = 0;
    let dueWeek = 0;
    let dueLater = 0;
    transactions
      .filter((t) => (t.txType === 'sale' || t.txType === 'debt_receivable') && t.remainingAmount > 0)
      .forEach((t) => {
        const d = daysUntil(t.dueDate);
        if (d !== null && d < 0) overdue += t.remainingAmount;
        else if (d !== null && d <= 7) dueWeek += t.remainingAmount;
        else dueLater += t.remainingAmount;
      });

    // Top debtors
    const debtorMap = new Map<string, number>();
    transactions
      .filter((t) => (t.txType === 'sale' || t.txType === 'debt_receivable') && t.remainingAmount > 0)
      .forEach((t) => debtorMap.set(t.counterpartyName, (debtorMap.get(t.counterpartyName) || 0) + t.remainingAmount));
    const topDebtors = Array.from(debtorMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    // Top creditors
    const creditorMap = new Map<string, number>();
    transactions
      .filter((t) => (t.txType === 'purchase' || t.txType === 'debt_payable') && t.remainingAmount > 0)
      .forEach((t) => creditorMap.set(t.counterpartyName, (creditorMap.get(t.counterpartyName) || 0) + t.remainingAmount));
    const topCreditors = Array.from(creditorMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    // Cross-program summary
    const roleSummary = (['shop', 'rep', 'distributor'] as RoleType[]).map((r) => {
      const rSales = allTransactions
        .filter((t) => t.role === r && t.txType === 'sale')
        .reduce((s, t) => s + t.totalAmount, 0);
      const rOb = allObligations
        .filter((o) => o.role === r)
        .reduce((s, o) => s + o.totalAmount, 0);
      return { role: ROLE_META[r].shortLabel, sales: toDisp(rSales), obligations: toDisp(rOb) };
    });

    return {
      sales: toDisp(sales),
      grossProfit: toDisp(grossProfit),
      netProfit: toDisp(netProfit),
      grossMarginPct,
      collectionRate,
      breakEvenSales: toDisp(breakEvenSales),
      totalObligations: toDisp(totalObligations),
      obligationChart,
      cashflowData,
      overdue: toDisp(overdue),
      dueWeek: toDisp(dueWeek),
      dueLater: toDisp(dueLater),
      topDebtors: topDebtors.map((d) => ({ ...d, amount: toDisp(d.amount) })),
      topCreditors: topCreditors.map((c) => ({ ...c, amount: toDisp(c.amount) })),
      roleSummary,
    };
  }, [transactions, obligations, allTransactions, allObligations, baseCurrency, displayCurrency, iqdPerUsd]);

  const hasData = transactions.length > 0 || obligations.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          التحليلات المالية والوضع التجاري
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          مؤشرات تساعدك على فهم الربحية الحقيقية، سرعة تحصيل الديون، ونقطة التعادل في قسم {ROLE_META[role].shortLabel}.
        </p>
      </div>

      {/* Key Ratios */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">نسبة هامش الربح الإجمالي</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#0F766E] dark:text-teal-400 mt-1">
            {analysis.grossMarginPct}%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            إجمالي الربح: {formatMoney(analysis.grossProfit, displayCurrency)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">نسبة تحصيل الديون</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
            {analysis.collectionRate}%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            مقارنةً بإجمالي المبيعات والذمم لك
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">نقطة التعادل المطلوبة</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {formatMoney(analysis.breakEvenSales, displayCurrency)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            حجم المبيعات اللازم لتغطية المصاريف
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">ديون متأخرة تستلزم المتابعة</div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              analysis.overdue > 0
                ? 'text-red-700 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatMoney(analysis.overdue, displayCurrency)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            تستحق خلال أسبوع: {formatMoney(analysis.dueWeek, displayCurrency)}
          </div>
        </div>
      </div>

      {!hasData ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          أضف عمليات ومستحقات مالية لتظهر لك الرسوم البيانية وتحليل الربحية والديون هنا.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Bar Chart */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                مقارنة المبيعات والمشتريات والمستحقات
              </h2>
              <div className="h-[270px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analysis.cashflowData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.5} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(val) => formatMoney(Number(val), displayCurrency)}
                      contentStyle={{ borderRadius: 12, fontSize: 12 }}
                    />
                    <Bar dataKey="amount" fill="#0F766E" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Donut Chart */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                توزيع المستحقات والمصاريف التشغيلية
              </h2>
              {analysis.obligationChart.length === 0 ? (
                <div className="h-[270px] flex items-center justify-center text-sm text-slate-500">
                  لا توجد مصاريف مسجلة في هذا القسم.
                </div>
              ) : (
                <div className="h-[270px] w-full flex flex-col sm:flex-row items-center gap-4" dir="ltr">
                  <div className="w-full sm:w-1/2 h-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analysis.obligationChart}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={52}
                          outerRadius={88}
                          paddingAngle={2}
                        >
                          {analysis.obligationChart.map((entry, idx) => (
                            <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val) => formatMoney(Number(val), displayCurrency)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="w-full sm:w-1/2 space-y-2 text-xs" dir="rtl">
                    {analysis.obligationChart.slice(0, 6).map((item, idx) => (
                      <div key={item.name} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 truncate text-slate-700 dark:text-slate-300">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                          />
                          {item.name}
                        </span>
                        <span className="font-mono font-semibold tabular-nums shrink-0">
                          {formatMoney(item.value, displayCurrency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Top Debtors & Creditors */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                أعلى المدينين (لك عندهم)
              </h2>
              {analysis.topDebtors.length === 0 ? (
                <p className="text-sm text-slate-500">لا توجد ديون مفتوحة عند العملاء.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analysis.topDebtors.map((d) => (
                    <div key={d.name} className="py-2.5 flex items-center justify-between text-sm">
                      <span className="text-slate-800 dark:text-slate-200 truncate">{d.name}</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatMoney(d.amount, displayCurrency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                أعلى الدائنين (عليك لهم)
              </h2>
              {analysis.topCreditors.length === 0 ? (
                <p className="text-sm text-slate-500">لا توجد ذمم مفتوحة للموردين.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analysis.topCreditors.map((c) => (
                    <div key={c.name} className="py-2.5 flex items-center justify-between text-sm">
                      <span className="text-slate-800 dark:text-slate-200 truncate">{c.name}</span>
                      <span className="font-mono font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                        {formatMoney(c.amount, displayCurrency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* All 3 Programs Comparison */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
              ملخص موحد للأقسام الثلاثة في حسابك
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm tabular-nums">
              {analysis.roleSummary.map((r) => (
                <div
                  key={r.role}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5"
                >
                  <div className="font-bold text-slate-900 dark:text-white">{r.role}</div>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>المبيعات</span>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatMoney(r.sales, displayCurrency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>المستحقات</span>
                    <span className="font-mono font-semibold text-red-700 dark:text-red-400">
                      {formatMoney(r.obligations, displayCurrency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
