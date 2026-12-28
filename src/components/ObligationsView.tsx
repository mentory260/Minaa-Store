import React, { useMemo, useState } from 'react';
import { Banknote, Download, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import {
  appendOriginNote,
  convertCurrency,
  currentMonthISO,
  daysUntil,
  exportCSV,
  formatConvertedHint,
  formatMoney,
  isDualCurrency,
  todayISO,
} from '../lib/format';
import {
  METHOD_LABELS,
  OBLIGATION_CATEGORY_LABELS,
  Obligation,
  ObligationCategory,
  PaymentMethod,
  ROLE_DEFAULT_OBLIGATION_CATEGORIES,
  ROLE_META,
  RoleType,
  STATUS_LABELS,
} from '../types';

interface Props {
  role: RoleType;
  baseCurrency: string;
  displayCurrency: string;
  iqdPerUsd: number;
  obligations: Obligation[];
  openAddSignal: number;
  onAddObligation: (
    data: Omit<Obligation, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>
  ) => Promise<string>;
  onRecordPayment: (ob: Obligation, amount: number, method: PaymentMethod, note: string) => Promise<void>;
  onDeleteObligation: (id: string) => Promise<void>;
}

export const ObligationsView: React.FC<Props> = ({
  role,
  baseCurrency,
  displayCurrency,
  iqdPerUsd,
  obligations,
  openAddSignal,
  onAddObligation,
  onRecordPayment,
  onDeleteObligation,
}) => {
  const showMoney = (val: number) =>
    formatMoney(convertCurrency(val, baseCurrency, displayCurrency, iqdPerUsd), displayCurrency);
  const canDual = isDualCurrency(baseCurrency);
  const defaultInputCurrency = isDualCurrency(displayCurrency) ? displayCurrency : baseCurrency;

  const [catFilter, setCatFilter] = useState<'all' | ObligationCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'paid'>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [payingOb, setPayingOb] = useState<Obligation | null>(null);
  const [busy, setBusy] = useState(false);

  const [lastSignal, setLastSignal] = useState(openAddSignal);
  if (openAddSignal !== lastSignal) {
    setLastSignal(openAddSignal);
    setShowAdd(true);
  }

  const defaultCats = ROLE_DEFAULT_OBLIGATION_CATEGORIES[role];

  const [inputCurrency, setInputCurrency] = useState<string>(defaultInputCurrency);
  const [category, setCategory] = useState<ObligationCategory>(defaultCats[0]);
  const [title, setTitle] = useState('');
  const [payeeName, setPayeeName] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState('0');
  const [dueDate, setDueDate] = useState(todayISO());
  const [isRecurring, setIsRecurring] = useState(true);
  const [periodMonth, setPeriodMonth] = useState(currentMonthISO());
  const [notes, setNotes] = useState('');

  const [payCurrency, setPayCurrency] = useState<string>(defaultInputCurrency);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payNote, setPayNote] = useState('');

  const filtered = useMemo(() => {
    return obligations
      .filter((o) => (catFilter === 'all' ? true : o.category === catFilter))
      .filter((o) => {
        if (statusFilter === 'all') return true;
        if (statusFilter === 'paid') return o.status === 'paid';
        return o.status !== 'paid';
      })
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  }, [obligations, catFilter, statusFilter]);

  const totals = useMemo(() => {
    const all = obligations.reduce((s, o) => s + o.totalAmount, 0);
    const paid = obligations.reduce((s, o) => s + o.paidAmount, 0);
    return { all, paid, unpaid: Math.max(0, all - paid) };
  }, [obligations]);

  const resetForm = () => {
    setInputCurrency(defaultInputCurrency);
    setCategory(ROLE_DEFAULT_OBLIGATION_CATEGORIES[role][0]);
    setTitle('');
    setPayeeName('');
    setTotalAmount('');
    setPaidAmount('0');
    setDueDate(todayISO());
    setIsRecurring(true);
    setPeriodMonth(currentMonthISO());
    setNotes('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawTotal = Number(totalAmount) || 0;
    if (rawTotal <= 0) return;
    const rawPaid = Math.min(Math.max(0, Number(paidAmount) || 0), rawTotal);
    const baseTotal = convertCurrency(rawTotal, inputCurrency, baseCurrency, iqdPerUsd);
    const basePaid = Math.min(
      convertCurrency(rawPaid, inputCurrency, baseCurrency, iqdPerUsd),
      baseTotal
    );
    const finalNotes = appendOriginNote(notes, inputCurrency, baseCurrency, rawTotal, iqdPerUsd);

    setBusy(true);
    try {
      await onAddObligation({
        role,
        category,
        title: title.trim() || OBLIGATION_CATEGORY_LABELS[category],
        payeeName: payeeName.trim(),
        totalAmount: baseTotal,
        paidAmount: basePaid,
        dueDate,
        isRecurring,
        periodMonth,
        notes: finalNotes,
      });
      resetForm();
      setShowAdd(false);
    } finally {
      setBusy(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingOb) return;
    const rawAmt = Number(payAmount) || 0;
    if (rawAmt <= 0) return;
    const baseAmt = convertCurrency(rawAmt, payCurrency, baseCurrency, iqdPerUsd);
    const finalNote = appendOriginNote(payNote, payCurrency, baseCurrency, rawAmt, iqdPerUsd);
    setBusy(true);
    try {
      await onRecordPayment(payingOb, baseAmt, payMethod, finalNote);
      setPayingOb(null);
      setPayAmount('');
      setPayNote('');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    exportCSV(
      `mizan-${role}-obligations-${todayISO()}.csv`,
      [
        'البند',
        'التصنيف',
        'الجهة المستحقة',
        'الشهر',
        `الإجمالي (${displayCurrency})`,
        `المدفوع (${displayCurrency})`,
        `المتبقي (${displayCurrency})`,
        'الاستحقاق',
        'الحالة',
        'متكرر',
      ],
      filtered.map((o) => [
        o.title,
        OBLIGATION_CATEGORY_LABELS[o.category],
        o.payeeName,
        o.periodMonth,
        convertCurrency(o.totalAmount, baseCurrency, displayCurrency, iqdPerUsd),
        convertCurrency(o.paidAmount, baseCurrency, displayCurrency, iqdPerUsd),
        convertCurrency(Math.max(0, o.totalAmount - o.paidAmount), baseCurrency, displayCurrency, iqdPerUsd),
        o.dueDate,
        STATUS_LABELS[o.status],
        o.isRecurring ? 'نعم' : 'لا',
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {role === 'rep'
              ? 'مصاريف السيارة والمستحقات المالية'
              : 'الإيجار والفواتير والضرائب والمستحقات'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {role === 'rep'
              ? 'تتبع إيجار السيارة أو حصة مالكها، الوقود، الصيانة، التأمين، الفواتير والضرائب.'
              : 'تتبع الإيجار، الكهرباء، الماء، الضرائب، الرواتب، الجمارك وجميع المستحقات الدورية.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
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
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            إضافة مستحق
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">إجمالي المستحقات</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {showMoney(totals.all)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">المسدّد</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
            {showMoney(totals.paid)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">المتبقي بذمتك</div>
          <div className="text-xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400 mt-1">
            {showMoney(totals.unpaid)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
          {(
            [
              ['all', 'الكل'],
              ['open', 'غير مسدد'],
              ['paid', 'مسدد'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setStatusFilter(k)}
              className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                statusFilter === k
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'all' | ObligationCategory)}
          className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          aria-label="تصفية حسب التصنيف"
        >
          <option value="all">جميع التصنيفات</option>
          {Object.entries(OBLIGATION_CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      {/* Quick Presets for Role */}
      <div className="flex flex-wrap gap-2">
        {defaultCats.slice(0, 6).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              resetForm();
              setCategory(cat);
              setTitle(OBLIGATION_CATEGORY_LABELS[cat]);
              setShowAdd(true);
            }}
            className="min-h-[36px] px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:border-[#0F766E] hover:text-[#0F766E] dark:hover:text-teal-400 transition-colors cursor-pointer"
          >
            + {OBLIGATION_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Obligations List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              لا توجد مستحقات مسجلة في قسم {ROLE_META[role].shortLabel}.
            </p>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowAdd(true);
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0F766E] text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إضافة أول مستحق
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((ob) => {
              const remaining = Math.max(0, ob.totalAmount - ob.paidAmount);
              const d = daysUntil(ob.dueDate);
              const isOverdue = remaining > 0 && d !== null && d < 0;
              return (
                <div
                  key={ob.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                      {ob.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {OBLIGATION_CATEGORY_LABELS[ob.category]}
                      {ob.payeeName ? ` · ${ob.payeeName}` : ''}
                      {ob.isRecurring ? ' · متكرر شهرياً' : ''}
                      {ob.dueDate ? ` · الاستحقاق ${ob.dueDate}` : ''}
                    </div>
                    {ob.notes && (
                      <div className="text-xs text-slate-400 mt-1 truncate">{ob.notes}</div>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="text-right sm:text-left tabular-nums">
                      <div className="font-mono font-bold text-slate-900 dark:text-white text-sm">
                        {showMoney(ob.totalAmount)}
                      </div>
                      <div
                        className={`text-xs font-medium ${
                          ob.status === 'paid'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isOverdue
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {STATUS_LABELS[ob.status]}
                        {remaining > 0 ? ` · متبقي ${showMoney(remaining)}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {remaining > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayingOb(ob);
                            const targetCurr = isDualCurrency(displayCurrency) ? displayCurrency : baseCurrency;
                            setPayCurrency(targetCurr);
                            setPayAmount(String(convertCurrency(remaining, baseCurrency, targetCurr, iqdPerUsd)));
                          }}
                          className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#0F766E] dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          سداد
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onDeleteObligation(ob.id)}
                        className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        aria-label="حذف المستحق"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Obligation Modal */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="إضافة مستحق أو مصروف تشغيلي"
        subtitle={ROLE_META[role].label}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                التصنيف
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ObligationCategory)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {Object.entries(OBLIGATION_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الجهة / صاحب الحق
              </label>
              <input
                type="text"
                value={payeeName}
                onChange={(e) => setPayeeName(e.target.value)}
                placeholder={role === 'rep' ? 'مثال: صاحب السيارة أو شركة التأمين' : 'مثال: المالك أو شركة الكهرباء'}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              عنوان المستحق *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: إيجار الشهر، حصة صاحب السيارة، ضريبة القيمة المضافة"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>

          {canDual && (
            <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                عملة إدخال المبلغ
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                المبلغ الإجمالي ({inputCurrency}) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
              />
              {isDualCurrency(inputCurrency) && (Number(totalAmount) || 0) > 0 && (
                <div className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  {formatConvertedHint(Number(totalAmount) || 0, inputCurrency, iqdPerUsd)}
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                المدفوع حتى الآن ({inputCurrency})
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
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                تاريخ الاستحقاق
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الشهر المالي
              </label>
              <input
                type="month"
                value={periodMonth}
                onChange={(e) => setPeriodMonth(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
              className="accent-[#0F766E] w-4 h-4"
            />
            <span>التزام دوري متكرر شهرياً</span>
          </label>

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

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-6 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] cursor-pointer"
            >
              {busy ? 'جارٍ الحفظ...' : 'حفظ المستحق'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Pay Obligation Modal */}
      <Modal
        open={Boolean(payingOb)}
        onClose={() => setPayingOb(null)}
        title="سداد مستحق مالي"
        subtitle={
          payingOb
            ? `${payingOb.title} · المتبقي ${showMoney(Math.max(0, payingOb.totalAmount - payingOb.paidAmount))}`
            : undefined
        }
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
                سداد بالدينار (د.ع)
              </button>
              <button
                type="button"
                onClick={() => setPayCurrency('$')}
                className={`min-h-[38px] rounded-lg text-xs font-bold cursor-pointer ${
                  payCurrency === '$' ? 'bg-[#0F766E] text-white' : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                سداد بالدولار ($)
              </button>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              المبلغ المسدّد ({payCurrency})
            </label>
            <input
              type="number"
              required
              min="0.01"
              max={
                payingOb
                  ? convertCurrency(Math.max(0, payingOb.totalAmount - payingOb.paidAmount), baseCurrency, payCurrency, iqdPerUsd) +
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
              ملاحظة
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
              onClick={() => setPayingOb(null)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-medium cursor-pointer"
            >
              تأكيد السداد
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
