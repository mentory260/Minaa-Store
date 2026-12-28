import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Building2,
  Users,
  Link2,
} from 'lucide-react';
import { Modal } from './Modal';
import { appendOriginNote, convertCurrency, formatMoney, isDualCurrency } from '../lib/format';
import {
  COUNTERPARTY_KIND_LABELS,
  Counterparty,
  CounterpartyKind,
  PublicEntity,
  ROLE_META,
  RepMode,
  RoleType,
  SHARED_STATUS_LABELS,
  SharedTransaction,
} from '../types';

interface Props {
  role: RoleType;
  baseCurrency: string;
  displayCurrency: string;
  iqdPerUsd: number;
  currentUid: string;
  isCloudMode: boolean;
  myEntity?: PublicEntity;
  directory: PublicEntity[];
  directoryLoading: boolean;
  counterparties: Counterparty[];
  sharedTransactions: SharedTransaction[];
  onRefreshDirectory: () => Promise<void>;
  onUpsertEntity: (input: {
    role: RoleType;
    businessName: string;
    repMode: RepMode;
    parentEntityCode: string;
    city: string;
    isListed: boolean;
  }) => Promise<string>;
  onAddCounterparty: (
    data: Omit<Counterparty, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<string>;
  onDeleteCounterparty: (id: string) => Promise<void>;
  onSendShared: (input: {
    senderRole: RoleType;
    receiver: PublicEntity;
    txType: 'sale' | 'purchase' | 'stock_dispatch';
    itemSummary: string;
    totalAmount: number;
    paidAmount: number;
    dueDate: string;
    senderNote: string;
  }) => Promise<string>;
  onRespondShared: (
    tx: SharedTransaction,
    action: 'confirm' | 'dispute' | 'cancel' | 'settle',
    note: string,
    addPaid?: number
  ) => Promise<void>;
  onSignIn: () => Promise<void>;
}

export const NetworkView: React.FC<Props> = ({
  role,
  baseCurrency,
  displayCurrency,
  iqdPerUsd,
  currentUid,
  isCloudMode,
  myEntity,
  directory,
  directoryLoading,
  counterparties,
  sharedTransactions,
  onRefreshDirectory,
  onUpsertEntity,
  onAddCounterparty,
  onDeleteCounterparty,
  onSendShared,
  onRespondShared,
  onSignIn,
}) => {
  const showMoney = (val: number) =>
    formatMoney(convertCurrency(val, baseCurrency, displayCurrency, iqdPerUsd), displayCurrency);
  const canDual = isDualCurrency(baseCurrency);
  const defaultInputCurrency = isDualCurrency(displayCurrency) ? displayCurrency : baseCurrency;
  const [subTab, setSubTab] = useState<'shared' | 'directory' | 'contacts'>('shared');
  const [businessName, setBusinessName] = useState(myEntity?.businessName || '');
  const [city, setCity] = useState(myEntity?.city || '');
  const [repMode, setRepMode] = useState<RepMode>(
    myEntity?.repMode || (role === 'rep' ? 'independent' : 'none')
  );
  const [parentEntityCode, setParentEntityCode] = useState(myEntity?.parentEntityCode || '');
  const [isListed, setIsListed] = useState(myEntity?.isListed ?? true);
  const [copied, setCopied] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Contact modal
  const [showAddContact, setShowAddContact] = useState(false);
  const [cName, setCName] = useState('');
  const [cKind, setCKind] = useState<CounterpartyKind>('customer');
  const [cPhone, setCPhone] = useState('');
  const [cCode, setCCode] = useState('');
  const [cNotes, setCNotes] = useState('');

  // Send shared modal
  const [targetEntity, setTargetEntity] = useState<PublicEntity | null>(null);
  const [sCurrency, setSCurrency] = useState<string>(defaultInputCurrency);
  const [sSummary, setSSummary] = useState('');
  const [sTotal, setSTotal] = useState('');
  const [sPaid, setSPaid] = useState('0');
  const [sDue, setSDue] = useState('');
  const [sNote, setSNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBusinessName(myEntity?.businessName || '');
    setCity(myEntity?.city || '');
    setRepMode(myEntity?.repMode || (role === 'rep' ? 'independent' : 'none'));
    setParentEntityCode(myEntity?.parentEntityCode || '');
    setIsListed(myEntity?.isListed ?? true);
  }, [myEntity, role]);

  useEffect(() => {
    if (isCloudMode && subTab === 'directory') {
      void onRefreshDirectory();
    }
  }, [isCloudMode, subTab, onRefreshDirectory]);

  const handleSaveEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSaveMsg('');
    setBusy(true);
    try {
      const code = await onUpsertEntity({
        role,
        businessName,
        repMode: role === 'rep' ? repMode : 'none',
        parentEntityCode,
        city,
        isListed,
      });
      setSaveMsg(`تم حفظ بطاقة النشاط بنجاح · رمزك: ${code}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ البطاقة.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCode = () => {
    if (!myEntity?.platformCode) return;
    void navigator.clipboard.writeText(myEntity.platformCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleAddContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    setBusy(true);
    try {
      await onAddCounterparty({
        role,
        name: cName.trim(),
        kind: cKind,
        phone: cPhone.trim(),
        linkedEntityCode: cCode.trim().toUpperCase(),
        linkedEntityUid: '',
        notes: cNotes.trim(),
      });
      setCName('');
      setCPhone('');
      setCCode('');
      setCNotes('');
      setShowAddContact(false);
    } finally {
      setBusy(false);
    }
  };

  const handleSendSharedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetEntity) return;
    setErrorMsg('');
    setBusy(true);
    const rawTotal = Number(sTotal) || 0;
    const rawPaid = Number(sPaid) || 0;
    const baseTotal = convertCurrency(rawTotal, sCurrency, baseCurrency, iqdPerUsd);
    const basePaid = Math.min(convertCurrency(rawPaid, sCurrency, baseCurrency, iqdPerUsd), baseTotal);
    const finalNote = appendOriginNote(sNote, sCurrency, baseCurrency, rawTotal, iqdPerUsd);
    try {
      await onSendShared({
        senderRole: role,
        receiver: targetEntity,
        txType: role === 'distributor' ? 'stock_dispatch' : 'sale',
        itemSummary: sSummary.trim(),
        totalAmount: baseTotal,
        paidAmount: basePaid,
        dueDate: sDue,
        senderNote: finalNote,
      });
      setTargetEntity(null);
      setSSummary('');
      setSTotal('');
      setSPaid('0');
      setSNote('');
      setSubTab('shared');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إرسال الفاتورة المشتركة.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          الربط بين أطراف المنصة وجهات التعامل
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          اربط المحل التجاري بمندوبي التوصيل والمستودعات المسجلة على نفس المنصة عبر رمز موحد وفواتير مشتركة يؤكدها الطرفان.
        </p>
      </div>

      {/* Business Identity Card */}
      <form
        onSubmit={(e) => void handleSaveEntity(e)}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              بطاقة نشاطك في قسم {ROLE_META[role].shortLabel}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              لا تُعرض أي بيانات اتصال شخصية (البريد أو الهاتف) في الدليل العام — فقط الاسم التجاري والمدينة ورمز المنصة.
            </p>
          </div>
          {myEntity?.platformCode && (
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[#0F766E] dark:text-teal-300 font-mono text-sm font-bold shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {myEntity.platformCode}
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs">
            {errorMsg}
          </div>
        )}
        {saveMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs">
            {saveMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              الاسم التجاري *
            </label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="مثال: سوبرماركت الهدى"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              المدينة / المنطقة
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="مثال: الرياض"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          {role === 'rep' ? (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                نوع عمل المندوب
              </label>
              <select
                value={repMode}
                onChange={(e) => setRepMode(e.target.value as RepMode)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="independent">مندوب توصيل ومبيعات مستقل</option>
                <option value="company_rep">مندوب تابع لشركة أو مستودع</option>
              </select>
            </div>
          ) : (
            <div className="flex items-end">
              <label className="flex items-center gap-2 min-h-[44px] text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isListed}
                  onChange={(e) => setIsListed(e.target.checked)}
                  className="accent-[#0F766E] w-4 h-4"
                />
                <span>إظهار نشاطي في دليل المنصة</span>
              </label>
            </div>
          )}
        </div>

        {role === 'rep' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {repMode === 'company_rep' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  رمز الشركة / المستودع التابع له
                </label>
                <input
                  type="text"
                  value={parentEntityCode}
                  onChange={(e) => setParentEntityCode(e.target.value.toUpperCase())}
                  placeholder="مثال: DS-70521"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
                />
              </div>
            )}
            <div className="flex items-end">
              <label className="flex items-center gap-2 min-h-[44px] text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isListed}
                  onChange={(e) => setIsListed(e.target.checked)}
                  className="accent-[#0F766E] w-4 h-4"
                />
                <span>إظهار حسابي في دليل المنصة لتسهيل الربط</span>
              </label>
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] cursor-pointer"
          >
            {myEntity ? 'تحديث بطاقة النشاط' : 'تفعيل البطاقة وإصدار رمز المنصة'}
          </button>
        </div>
      </form>

      {/* Sub Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setSubTab('shared')}
          className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'shared'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
          الفواتير المشتركة
        </button>
        <button
          type="button"
          onClick={() => setSubTab('directory')}
          className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'directory'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          دليل المنصة
        </button>
        <button
          type="button"
          onClick={() => setSubTab('contacts')}
          className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'contacts'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          جهات التعامل ({counterparties.length})
        </button>
      </div>

      {/* Shared Cross-Entity Invoices */}
      {subTab === 'shared' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          {!isCloudMode ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                الربط الحي وإرسال الفواتير المشتركة بين المحل والمندوب والمستودع يتطلب تسجيل الدخول بحساب Google.
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-medium cursor-pointer"
              >
                تسجيل الدخول للمزامنة والربط
              </button>
            </div>
          ) : sharedTransactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              لا توجد فواتير مشتركة بعد. اختر أي محل أو مندوب أو مستودع من تبويب «دليل المنصة» لإرسال فاتورة مشتركة.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {sharedTransactions.map((tx) => {
                const isSender = tx.senderUid === currentUid;
                const isFinal = tx.status === 'settled' || tx.status === 'cancelled';
                return (
                  <div key={tx.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {isSender ? `مرسلة إلى: ${tx.receiverName}` : `واردة من: ${tx.senderName}`}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {tx.itemSummary} · {isSender ? tx.receiverCode : tx.senderCode} ·{' '}
                        {SHARED_STATUS_LABELS[tx.status]}
                      </div>
                      {(tx.senderNote || tx.receiverNote) && (
                        <div className="text-xs text-slate-400 mt-1">
                          {tx.senderNote ? `ملاحظة المرسل: ${tx.senderNote}` : ''}{' '}
                          {tx.receiverNote ? `رد المستلم: ${tx.receiverNote}` : ''}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <div className="text-left tabular-nums">
                        <div className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                          {showMoney(tx.totalAmount)}
                        </div>
                        <div className="text-xs text-amber-700 dark:text-amber-400">
                          متبقي {showMoney(tx.remainingAmount)}
                        </div>
                      </div>

                      {!isFinal && !isSender && tx.status === 'pending' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void onRespondShared(tx, 'confirm', 'تم الاستلام والتأكيد')}
                            className="min-h-[38px] px-3 rounded-lg bg-[#0F766E] text-white text-xs font-medium cursor-pointer"
                          >
                            تأكيد الاستلام
                          </button>
                          <button
                            type="button"
                            onClick={() => void onRespondShared(tx, 'dispute', 'يوجد اختلاف في التفاصيل')}
                            className="min-h-[38px] px-3 rounded-lg border border-red-300 text-red-700 text-xs font-medium cursor-pointer"
                          >
                            ملاحظة / خلاف
                          </button>
                        </div>
                      )}

                      {!isFinal && isSender && tx.remainingAmount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            void onRespondShared(tx, 'settle', 'تم تسديد كامل الفاتورة', tx.remainingAmount)
                          }
                          className="min-h-[38px] px-3 rounded-lg bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                        >
                          تأكيد السداد الكامل
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Platform Directory */}
      {subTab === 'directory' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              المحلات والمندوبون والمستودعات المسجلون
            </span>
            {isCloudMode && (
              <button
                type="button"
                onClick={() => void onRefreshDirectory()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] dark:text-teal-400 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${directoryLoading ? 'animate-spin' : ''}`} />
                تحديث
              </button>
            )}
          </div>
          {!isCloudMode ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                سجّل دخولك بحساب Google لتصفح الدليل المباشر للجهات المسجلة على المنصة.
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-medium cursor-pointer"
              >
                تسجيل الدخول بحساب Google
              </button>
            </div>
          ) : directory.filter((d) => d.ownerId !== currentUid).length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              لا توجد أنشطة أخرى مدرجة في الدليل حالياً. شارك رمز منصتك مع شركائك لتظهر أنشطتهم هنا.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {directory
                .filter((d) => d.ownerId !== currentUid)
                .map((ent) => (
                  <div key={ent.id} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-sm text-slate-900 dark:text-white">
                        {ent.businessName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {ROLE_META[ent.entityType].label}
                        {ent.entityType === 'rep'
                          ? ` · ${ent.repMode === 'company_rep' ? 'تابع لشركة' : 'مستقل'}`
                          : ''}
                        {ent.city ? ` · ${ent.city}` : ''} ·{' '}
                        <span className="font-mono">{ent.platformCode}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetEntity(ent);
                        setErrorMsg('');
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#0F766E] text-white text-xs font-medium shrink-0 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      إرسال فاتورة
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Private Counterparties Directory */}
      {subTab === 'contacts' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              دفتر العملاء والموردين وأصحاب السيارات
            </span>
            <button
              type="button"
              onClick={() => setShowAddContact(true)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#0F766E] text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              جهة جديدة
            </button>
          </div>
          {counterparties.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              لم تضف جهات تعامل بعد. أضف العملاء أو الموردين أو مالكي السيارات لتسهيل التسجيل السريع.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {counterparties.map((cp) => (
                <div key={cp.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {cp.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {COUNTERPARTY_KIND_LABELS[cp.kind]}
                      {cp.phone ? ` · ${cp.phone}` : ''}
                      {cp.linkedEntityCode ? ` · ${cp.linkedEntityCode}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteCounterparty(cp.id)}
                    className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    aria-label="حذف الجهة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add Counterparty Modal */}
      <Modal
        open={showAddContact}
        onClose={() => setShowAddContact(false)}
        title="إضافة جهة تعامل خاصة"
      >
        <form onSubmit={(e) => void handleAddContactSubmit(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              الاسم *
            </label>
            <input
              type="text"
              required
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الصفة
              </label>
              <select
                value={cKind}
                onChange={(e) => setCKind(e.target.value as CounterpartyKind)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {Object.entries(COUNTERPARTY_KIND_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                رقم الهاتف
              </label>
              <input
                type="tel"
                value={cPhone}
                onChange={(e) => setCPhone(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              رمز المنصة (إن كان مسجلاً)
            </label>
            <input
              type="text"
              value={cCode}
              onChange={(e) => setCCode(e.target.value.toUpperCase())}
              placeholder="مثال: DS-44012"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              ملاحظات
            </label>
            <input
              type="text"
              value={cNotes}
              onChange={(e) => setCNotes(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddContact(false)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-medium cursor-pointer"
            >
              حفظ الجهة
            </button>
          </div>
        </form>
      </Modal>

      {/* Send Shared Invoice Modal */}
      <Modal
        open={Boolean(targetEntity)}
        onClose={() => setTargetEntity(null)}
        title="إرسال فاتورة مشتركة"
        subtitle={targetEntity ? `إلى: ${targetEntity.businessName} (${targetEntity.platformCode})` : undefined}
      >
        <form onSubmit={(e) => void handleSendSharedSubmit(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              وصف البضاعة / الشحنة *
            </label>
            <input
              type="text"
              required
              value={sSummary}
              onChange={(e) => setSSummary(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          {canDual && (
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setSCurrency('د.ع')}
                className={`min-h-[36px] rounded-lg text-xs font-bold cursor-pointer ${
                  sCurrency === 'د.ع' ? 'bg-[#0F766E] text-white' : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                دينار (د.ع)
              </button>
              <button
                type="button"
                onClick={() => setSCurrency('$')}
                className={`min-h-[36px] rounded-lg text-xs font-bold cursor-pointer ${
                  sCurrency === '$' ? 'bg-[#0F766E] text-white' : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                دولار ($)
              </button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الإجمالي ({sCurrency}) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={sTotal}
                onChange={(e) => setSTotal(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                المدفوع ({sCurrency})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={sPaid}
                onChange={(e) => setSPaid(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              تاريخ الاستحقاق
            </label>
            <input
              type="date"
              value={sDue}
              onChange={(e) => setSDue(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              ملاحظة للمستلم
            </label>
            <input
              type="text"
              value={sNote}
              onChange={(e) => setSNote(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTargetEntity(null)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-medium cursor-pointer"
            >
              إرسال الآن
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
