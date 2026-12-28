import React, { useMemo, useState } from 'react';
import {
  Download,
  Plus,
  Printer,
  Search,
  Trash2,
  Banknote,
} from 'lucide-react';
import { Modal } from './Modal';
import { PrintStatement } from './PrintStatement';
import {
  appendOriginNote,
  convertCurrency,
  daysUntil,
  exportCSV,
  formatConvertedHint,
  formatMoney,
  isDualCurrency,
  todayISO,
} from '../lib/format';
import {
  COUNTERPARTY_KIND_LABELS,
  Counterparty,
  CounterpartyKind,
  LedgerTransaction,
  METHOD_LABELS,
  PaymentMethod,
  ProductItem,
  PublicEntity,
  ROLE_META,
  RoleType,
  STATUS_LABELS,
  TX_TYPE_LABELS,
  TransactionType,
} from '../types';

interface Props {
  role: RoleType;
  baseCurrency: string;
  displayCurrency: string;
  iqdPerUsd: number;
  businessName: string;
  platformCode?: string;
  transactions: LedgerTransaction[];
  counterparties: Counterparty[];
  products: ProductItem[];
  directory: PublicEntity[];
  isCloudMode: boolean;
  openAddSignal: number;
  onAddTransaction: (
    data: Omit<LedgerTransaction, 'id' | 'ownerId' | 'remainingAmount' | 'status' | 'createdAt' | 'updatedAt'>
  ) => Promise<string>;
  onRecordPayment: (tx: LedgerTransaction, amount: number, method: PaymentMethod, note: string) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onSendShared?: (input: {
    senderRole: RoleType;
    receiver: PublicEntity;
    txType: 'sale' | 'purchase' | 'stock_dispatch';
    itemSummary: string;
    totalAmount: number;
    paidAmount: number;
    dueDate: string;
    senderNote: string;
  }) => Promise<string>;
}

export const TransactionsView: React.FC<Props> = ({
  role,
  baseCurrency,
  displayCurrency,
  iqdPerUsd,
  businessName,
  platformCode,
  transactions,
  counterparties,
  products,
  directory,
  isCloudMode,
  openAddSignal,
  onAddTransaction,
  onRecordPayment,
  onDeleteTransaction,
  onSendShared,
}) => {
  const showMoney = (val: number) =>
    formatMoney(convertCurrency(val, baseCurrency, displayCurrency, iqdPerUsd), displayCurrency);
  const canDual = isDualCurrency(baseCurrency);
  const defaultInputCurrency = isDualCurrency(displayCurrency) ? displayCurrency : baseCurrency;

  const [filterType, setFilterType] = useState<'all' | TransactionType>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'open' | 'overdue' | 'paid'>('all');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [payingTx, setPayingTx] = useState<LedgerTransaction | null>(null);
  const [printingTx, setPrintingTx] = useState<LedgerTransaction | null>(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  // Open modal when triggered from Overview / Top bar
  const [lastSignal, setLastSignal] = useState(openAddSignal);
  if (openAddSignal !== lastSignal) {
    setLastSignal(openAddSignal);
    setShowAdd(true);
  }

  // Add form state
  const [txType, setTxType] = useState<TransactionType>('sale');
  const [inputCurrency, setInputCurrency] = useState<string>(defaultInputCurrency);
  const [counterpartyId, setCounterpartyId] = useState('');
  const [counterpartyName, setCounterpartyName] = useState('');
  const [counterpartyKind, setCounterpartyKind] = useState<CounterpartyKind>('customer');
  const [linkedEntityCode, setLinkedEntityCode] = useState('');
  const [itemSummary, setItemSummary] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [costTotal, setCostTotal] = useState('');
  const [paidAmount, setPaidAmount] = useState('0');
  const [txDate, setTxDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [sendLinkedInvoice, setSendLinkedInvoice] = useState(false);

  // Payment form state
  const [payCurrency, setPayCurrency] = useState<string>(defaultInputCurrency);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payNote, setPayNote] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((t) => (filterType === 'all' ? true : t.txType === filterType))
      .filter((t) => {
        if (filterStatus === 'all') return true;
        if (filterStatus === 'paid') return t.status === 'paid';
        if (filterStatus === 'open') return t.remainingAmount > 0;
        if (filterStatus === 'overdue') {
          const d = daysUntil(t.dueDate);
          return t.remainingAmount > 0 && d !== null && d < 0;
        }
        return true;
      })
      .filter((t) => {
        if (!q) return true;
        return (
          t.counterpartyName.toLowerCase().includes(q) ||
          t.itemSummary.toLowerCase().includes(q) ||
          t.linkedEntityCode.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.txDate || '').localeCompare(a.txDate || ''));
  }, [transactions, filterType, filterStatus, search]);

  const computedTotal = Math.max(0, (Number(quantity) || 0) * (Number(unitPrice) || 0));

  const resetForm = () => {
    setTxType('sale');
    setInputCurrency(defaultInputCurrency);
    setCounterpartyId('');
    setCounterpartyName('');
    setCounterpartyKind('customer');
    setLinkedEntityCode('');
    setItemSummary('');
    setQuantity('1');
    setUnitPrice('');
    setCostTotal('');
    setPaidAmount('0');
    setTxDate(todayISO());
    setDueDate('');
    setNotes('');
    setSendLinkedInvoice(false);
    setFormError('');
  };

  const handleSelectCounterparty = (id: string) => {
    setCounterpartyId(id);
    const found = counterparties.find((c) => c.id === id);
    if (found) {
      setCounterpartyName(found.name);
      setCounterpartyKind(found.kind);
      setLinkedEntityCode(found.linkedEntityCode);
    }
  };

  const handleSelectProduct = (prodId: string) => {
    const p = products.find((item) => item.id === prodId);
    if (!p) return;
    setItemSummary(p.name);
    const qtyNum = Number(quantity) || 1;
    const rawUnit = txType === 'purchase' ? p.costPrice : p.salePrice;
    const rawCost = p.costPrice * qtyNum;
    setUnitPrice(String(convertCurrency(rawUnit, baseCurrency, inputCurrency, iqdPerUsd)));
    setCostTotal(String(convertCurrency(rawCost, baseCurrency, inputCurrency, iqdPerUsd)));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!counterpartyName.trim()) {
      setFormError('يرجى إدخال اسم العميل أو المورد.');
      return;
    }
    if (computedTotal <= 0) {
      setFormError('يرجى إدخال كمية وسعر صحيحين أكبر من صفر.');
      return;
    }
    const rawUnit = Number(unitPrice) || 0;
    const rawPaid = Math.min(Math.max(0, Number(paidAmount) || 0), computedTotal);
    const rawCost =
      txType === 'purchase' || txType === 'debt_payable'
        ? computedTotal
        : Math.max(0, Number(costTotal) || 0);

    // Convert into ledger baseCurrency so all totals stay unified and Firestore rules remain untouched
    const baseTotal = convertCurrency(computedTotal, inputCurrency, baseCurrency, iqdPerUsd);
    const baseUnit = convertCurrency(rawUnit, inputCurrency, baseCurrency, iqdPerUsd);
    const basePaid = Math.min(
      convertCurrency(rawPaid, inputCurrency, baseCurrency, iqdPerUsd),
      baseTotal
    );
    const baseCost = convertCurrency(rawCost, inputCurrency, baseCurrency, iqdPerUsd);
    const finalNotes = appendOriginNote(notes, inputCurrency, baseCurrency, computedTotal, iqdPerUsd);

    setBusy(true);
    try {
      let sharedTxId = '';
      if (sendLinkedInvoice && isCloudMode && linkedEntityCode && onSendShared) {
        const target = directory.find(
          (d) => d.platformCode.toUpperCase() === linkedEntityCode.toUpperCase()
        );
        if (target) {
          sharedTxId = await onSendShared({
            senderRole: role,
            receiver: target,
            txType: txType === 'purchase' || txType === 'debt_payable' ? 'purchase' : 'sale',
            itemSummary: itemSummary.trim() || TX_TYPE_LABELS[txType],
            totalAmount: baseTotal,
            paidAmount: basePaid,
            dueDate,
            senderNote: finalNotes,
          });
        }
      }

      await onAddTransaction({
        role,
        txType,
        counterpartyId,
        counterpartyName: counterpartyName.trim(),
        counterpartyKind,
        linkedEntityCode: linkedEntityCode.trim().toUpperCase(),
        sharedTxId,
        itemSummary: itemSummary.trim() || TX_TYPE_LABELS[txType],
        quantity: Number(quantity) || 1,
        unitPrice: baseUnit,
        costTotal: baseCost,
        totalAmount: baseTotal,
        paidAmount: basePaid,
        dueDate,
        txDate,
        notes: finalNotes,
      });

      resetForm();
      setShowAdd(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر حفظ العملية.');
    } finally {
      setBusy(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingTx) return;
    const rawAmt = Number(payAmount) || 0;
    if (rawAmt <= 0) return;
    const baseAmt = convertCurrency(rawAmt, payCurrency, baseCurrency, iqdPerUsd);
    const finalNote = appendOriginNote(payNote, payCurrency, baseCurrency, rawAmt, iqdPerUsd);
    setBusy(true);
    try {
      await onRecordPayment(payingTx, baseAmt, payMethod, finalNote);
      setPayingTx(null);
      setPayAmount('');
      setPayNote('');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    exportCSV(
      `mizan-${role}-transactions-${todayISO()}.csv`,
      [
        'التاريخ',
        'النوع',
        'الطرف المقابل',
        'صفة الطرف',
        'رمز المنصة',
        'البيان',
        `الإجمالي (${displayCurrency})`,
        `المدفوع (${displayCurrency})`,
        `المتبقي (${displayCurrency})`,
        'الحالة',
        'الاستحقاق',
        'ملاحظات',
      ],
      filtered.map((t) => [
        t.txDate,
        TX_TYPE_LABELS[t.txType],
        t.counterpartyName,
        COUNTERPARTY_KIND_LABELS[t.counterpartyKind],
        t.linkedEntityCode,
        t.itemSummary,
        convertCurrency(t.totalAmount, baseCurrency, displayCurrency, iqdPerUsd),
        convertCurrency(t.paidAmount, baseCurrency, displayCurrency, iqdPerUsd),
        convertCurrency(t.remainingAmount, baseCurrency, displayCurrency, iqdPerUsd),
        STATUS_LABELS[t.status],
        t.dueDate,
        t.notes,
      ])
    );
  };

  const matchedDirEntity = linkedEntityCode
    ? directory.find((d) => d.platformCode.toUpperCase() === linkedEntityCode.toUpperCase())
    : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            المبيعات والمشتريات والديون
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            سجل كل العمليات مع العملاء والموردين والمندوبين المستقلين أو التابعين لشركات والمستودعات.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            تصدير CSV
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowAdd(true);
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            عملية جديدة
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl overflow-x-auto">
          {(
            [
              ['all', 'الكل'],
              ['sale', 'مبيعات'],
              ['purchase', 'مشتريات'],
              ['debt_receivable', 'ديون لك'],
              ['debt_payable', 'ديون عليك'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterType(key)}
              className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterType === key
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'all' | 'open' | 'overdue' | 'paid')}
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100"
            aria-label="تصفية حسب حالة السداد"
          >
            <option value="all">جميع الحالات</option>
            <option value="open">رصيد متبقٍ</option>
            <option value="overdue">متأخر السداد</option>
            <option value="paid">مسدد بالكامل</option>
          </select>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم الطرف أو البضاعة أو الرمز..."
              className="w-full min-h-[42px] pr-9 pl-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
            />
          </div>
        </div>
      </div>

      {/* Table / Responsive Card List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              لا توجد عمليات مطابقة للبحث في قسم {ROLE_META[role].shortLabel}.
            </p>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowAdd(true);
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إضافة أول عملية
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                  <th className="py-3 px-4 font-semibold">الطرف المقابل والبيان</th>
                  <th className="py-3 px-4 font-semibold">النوع</th>
                  <th className="py-3 px-4 font-semibold">الإجمالي</th>
                  <th className="py-3 px-4 font-semibold">المتبقي</th>
                  <th className="py-3 px-4 font-semibold">الحالة / الاستحقاق</th>
                  <th className="py-3 px-4 font-semibold text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filtered.map((tx) => {
                  const d = daysUntil(tx.dueDate);
                  const isOverdue = tx.remainingAmount > 0 && d !== null && d < 0;
                  const isIn = tx.txType === 'sale' || tx.txType === 'debt_receivable';
                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3.5 px-4 max-w-[260px]">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {tx.counterpartyName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {tx.itemSummary}
                          {tx.linkedEntityCode ? ` · ${tx.linkedEntityCode}` : ''}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 font-mono">{tx.txDate}</div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            isIn
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {TX_TYPE_LABELS[tx.txType]}
                        </span>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {COUNTERPARTY_KIND_LABELS[tx.counterpartyKind]}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap font-semibold text-slate-900 dark:text-white">
                        {showMoney(tx.totalAmount)}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            tx.remainingAmount > 0
                              ? isOverdue
                                ? 'text-red-700 dark:text-red-400 font-bold'
                                : 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-slate-400'
                          }
                        >
                          {showMoney(tx.remainingAmount)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                        <div
                          className={`font-semibold ${
                            tx.status === 'paid'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : isOverdue
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {STATUS_LABELS[tx.status]}
                          {isOverdue ? ` · متأخر ${Math.abs(d!)} يوم` : ''}
                        </div>
                        {tx.dueDate && (
                          <div className="font-mono text-slate-400 mt-0.5">{tx.dueDate}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {tx.remainingAmount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayingTx(tx);
                                const targetCurr = isDualCurrency(displayCurrency) ? displayCurrency : baseCurrency;
                                setPayCurrency(targetCurr);
                                setPayAmount(String(convertCurrency(tx.remainingAmount, baseCurrency, targetCurr, iqdPerUsd)));
                              }}
                              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-[#0F766E] dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              دفعة
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPrintingTx(tx)}
                            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            aria-label="طباعة السند"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteTransaction(tx.id)}
                            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                            aria-label="حذف العملية"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Transaction Modal */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="تسجيل عملية بيع / شراء / دين"
        subtitle={`قسم ${ROLE_META[role].label}`}
        maxWidth="xl"
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs font-medium">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['sale', 'purchase', 'debt_receivable', 'debt_payable'] as TransactionType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTxType(t);
                  if (t === 'purchase' || t === 'debt_payable') setCounterpartyKind('supplier');
                  else setCounterpartyKind('customer');
                }}
                className={`min-h-[42px] px-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  txType === t
                    ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {TX_TYPE_LABELS[t]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {counterparties.length > 0 && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  اختيار سريع من جهات التعامل المحفوظة
                </label>
                <select
                  value={counterpartyId}
                  onChange={(e) => handleSelectCounterparty(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  <option value="">— إدخال طرف جديد يدوياً —</option>
                  {counterparties.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({COUNTERPARTY_KIND_LABELS[c.kind]})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                اسم العميل / المورد / المندوب *
              </label>
              <input
                type="text"
                required
                value={counterpartyName}
                onChange={(e) => setCounterpartyName(e.target.value)}
                placeholder="مثال: بقالة النور أو مستودع الوفاء"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                صفة الطرف
              </label>
              <select
                value={counterpartyKind}
                onChange={(e) => setCounterpartyKind(e.target.value as CounterpartyKind)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {Object.entries(COUNTERPARTY_KIND_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                رمز الطرف على المنصة (اختياري للربط)
              </label>
              <input
                type="text"
                value={linkedEntityCode}
                onChange={(e) => setLinkedEntityCode(e.target.value.toUpperCase())}
                placeholder="مثال: DS-70521 أو RP-18230"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>
            {products.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  اختيار صنف من المخزون (اختياري)
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => handleSelectProduct(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  <option value="">— بدون ربط بصنف —</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.stockQty} {p.unit})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              البيان / وصف البضاعة أو الخدمة
            </label>
            <input
              type="text"
              value={itemSummary}
              onChange={(e) => setItemSummary(e.target.value)}
              placeholder="مثال: 20 كرتون مشروبات أو تسليم طلبية صباحية"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>

          {canDual && (
            <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                عملة إدخال هذه العملية
              </span>
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setInputCurrency('د.ع')}
                  className={`min-h-[32px] px-3 rounded-md text-xs font-bold cursor-pointer ${
                    inputCurrency === 'د.ع' ? 'bg-[#0F766E] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  دينار (د.ع)
                </button>
                <button
                  type="button"
                  onClick={() => setInputCurrency('$')}
                  className={`min-h-[32px] px-3 rounded-md text-xs font-bold cursor-pointer ${
                    inputCurrency === '$' ? 'bg-[#0F766E] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  دولار ($)
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الكمية
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                سعر الوحدة ({inputCurrency})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                المدفوع حالياً ({inputCurrency})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
              />
            </div>
            {(txType === 'sale' || txType === 'debt_receivable') && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  تكلفة البضاعة ({inputCurrency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={costTotal}
                  onChange={(e) => setCostTotal(e.target.value)}
                  placeholder="لحساب الربح"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-sm tabular-nums">
            <span className="text-slate-600 dark:text-slate-300">
              الإجمالي: <strong className="font-mono">{formatMoney(computedTotal, inputCurrency)}</strong>
              {isDualCurrency(inputCurrency) && computedTotal > 0 && (
                <span className="text-xs font-mono text-slate-500 mr-1.5">
                  ({formatConvertedHint(computedTotal, inputCurrency, iqdPerUsd)})
                </span>
              )}
            </span>
            <span className="text-amber-700 dark:text-amber-400">
              المتبقي:{' '}
              <strong className="font-mono">
                {formatMoney(Math.max(0, computedTotal - (Number(paidAmount) || 0)), inputCurrency)}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                تاريخ العملية
              </label>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                تاريخ الاستحقاق (للدين / الآجل)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>
          </div>

          {matchedDirEntity && isCloudMode && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/60 dark:bg-teal-950/30 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={sendLinkedInvoice}
                onChange={(e) => setSendLinkedInvoice(e.target.checked)}
                className="mt-0.5 accent-[#0F766E]"
              />
              <span>
                إرسال نسخة مشتركة مباشرة إلى حساب <strong>{matchedDirEntity.businessName}</strong> ({matchedDirEntity.platformCode}) لتأكيد الاستلام والرصيد.
              </span>
            </label>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              ملاحظات
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-6 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'جارٍ الحفظ...' : 'حفظ العملية'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payingTx)}
        onClose={() => setPayingTx(null)}
        title="تسجيل دفعة / تسديد دين"
        subtitle={payingTx ? `${payingTx.counterpartyName} · المتبقي ${showMoney(payingTx.remainingAmount)}` : undefined}
        maxWidth="md"
      >
        <form onSubmit={(e) => void handlePaySubmit(e)} className="space-y-4">
          {canDual && (
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setPayCurrency('د.ع')}
                className={`min-h-[38px] rounded-lg text-xs font-bold cursor-pointer ${
                  payCurrency === 'د.ع' ? 'bg-[#0F766E] text-white' : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                دفع بالدينار (د.ع)
              </button>
              <button
                type="button"
                onClick={() => setPayCurrency('$')}
                className={`min-h-[38px] rounded-lg text-xs font-bold cursor-pointer ${
                  payCurrency === '$' ? 'bg-[#0F766E] text-white' : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                دفع بالدولار ($)
              </button>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              مبلغ الدفعة ({payCurrency})
            </label>
            <input
              type="number"
              required
              min="0.01"
              max={
                payingTx
                  ? convertCurrency(payingTx.remainingAmount, baseCurrency, payCurrency, iqdPerUsd) +
                    (payCurrency === 'د.ع' ? 10 : 0.05)
                  : undefined
              }
              step="any"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
            />
            {isDualCurrency(payCurrency) && (Number(payAmount) || 0) > 0 && (
              <div className="text-xs font-mono text-slate-500 mt-1 tabular-nums">
                {formatConvertedHint(Number(payAmount) || 0, payCurrency, iqdPerUsd)}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              طريقة الدفع
            </label>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              {Object.entries(METHOD_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              ملاحظة / رقم الحوالة
            </label>
            <input
              type="text"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayingTx(null)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] cursor-pointer"
            >
              تأكيد الدفعة
            </button>
          </div>
        </form>
      </Modal>

      <PrintStatement
        open={Boolean(printingTx)}
        onClose={() => setPrintingTx(null)}
        businessName={businessName}
        platformCode={platformCode}
        baseCurrency={baseCurrency}
        displayCurrency={displayCurrency}
        iqdPerUsd={iqdPerUsd}
        transaction={printingTx}
      />
    </div>
  );
};
