import React from 'react';
import { Printer, X } from 'lucide-react';
import {
  convertCurrency,
  formatConvertedHint,
  formatMoney,
  formatRatePer100,
  isDualCurrency,
  todayISO,
} from '../lib/format';
import {
  COUNTERPARTY_KIND_LABELS,
  LedgerTransaction,
  ROLE_META,
  STATUS_LABELS,
  TX_TYPE_LABELS,
} from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  businessName: string;
  platformCode?: string;
  baseCurrency: string;
  displayCurrency: string;
  iqdPerUsd: number;
  transaction: LedgerTransaction | null;
}

export const PrintStatement: React.FC<Props> = ({
  open,
  onClose,
  businessName,
  platformCode,
  baseCurrency,
  displayCurrency,
  iqdPerUsd,
  transaction,
}) => {
  if (!open || !transaction) return null;

  const showMoney = (val: number) =>
    formatMoney(convertCurrency(val, baseCurrency, displayCurrency, iqdPerUsd), displayCurrency);
  const showHint = (val: number) =>
    isDualCurrency(displayCurrency)
      ? formatConvertedHint(
          convertCurrency(val, baseCurrency, displayCurrency, iqdPerUsd),
          displayCurrency,
          iqdPerUsd
        )
      : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-lg bg-white text-slate-900 rounded-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50 no-print">
          <span className="text-sm font-bold">معاينة السند للطباعة</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-medium hover:bg-[#115E59] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5" dir="rtl">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{businessName || 'ميزان التجارة'}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {ROLE_META[transaction.role].label}
                {platformCode ? ` · رمز المنصة: ${platformCode}` : ''}
              </p>
            </div>
            <div className="text-left text-xs text-slate-500">
              <div className="font-mono">{transaction.id.slice(0, 12).toUpperCase()}</div>
              <div className="mt-0.5">تاريخ الطباعة: {todayISO()}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-500">نوع العملية</div>
              <div className="font-semibold mt-0.5">{TX_TYPE_LABELS[transaction.txType]}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">الحالة</div>
              <div className="font-semibold mt-0.5">{STATUS_LABELS[transaction.status]}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">الطرف المقابل</div>
              <div className="font-semibold mt-0.5">{transaction.counterpartyName}</div>
              <div className="text-xs text-slate-500">
                {COUNTERPARTY_KIND_LABELS[transaction.counterpartyKind]}
                {transaction.linkedEntityCode ? ` · ${transaction.linkedEntityCode}` : ''}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">تاريخ العملية / الاستحقاق</div>
              <div className="font-mono text-xs mt-1">{transaction.txDate}</div>
              {transaction.dueDate && (
                <div className="font-mono text-xs text-slate-500">الاستحقاق: {transaction.dueDate}</div>
              )}
            </div>
          </div>

          <div className="border-t border-b border-slate-200 py-3">
            <div className="text-xs text-slate-500 mb-1">البيان / البضاعة</div>
            <div className="text-sm font-medium">{transaction.itemSummary}</div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              الكمية: {transaction.quantity} × سعر الوحدة: {showMoney(transaction.unitPrice)}
            </div>
          </div>

          <div className="space-y-2 text-sm tabular-nums">
            <div className="flex justify-between items-baseline">
              <span className="text-slate-600">الإجمالي</span>
              <div className="text-left">
                <span className="font-bold font-mono">{showMoney(transaction.totalAmount)}</span>
                {showHint(transaction.totalAmount) && (
                  <span className="block text-[11px] font-mono text-slate-500">
                    {showHint(transaction.totalAmount)}
                  </span>
                )}
              </div>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">المدفوع</span>
              <span className="font-semibold text-emerald-700 font-mono">
                {showMoney(transaction.paidAmount)}
              </span>
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t border-slate-200 text-base">
              <span className="font-bold">المتبقي</span>
              <div className="text-left">
                <span className="font-bold text-amber-700 font-mono">
                  {showMoney(transaction.remainingAmount)}
                </span>
                {showHint(transaction.remainingAmount) && (
                  <span className="block text-[11px] font-mono text-slate-500">
                    {showHint(transaction.remainingAmount)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {isDualCurrency(displayCurrency) && (
            <div className="text-[11px] text-slate-500 border-t border-slate-100 pt-2 tabular-nums">
              سعر الصرف المعتمد: {formatRatePer100(iqdPerUsd)}
            </div>
          )}

          {transaction.notes && (
            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg">
              ملاحظات: {transaction.notes}
            </div>
          )}

          <div className="pt-4 text-center text-[11px] text-slate-400">
            صدر عبر منصة ميزان التجارة · يعمل مع الإنترنت وبدونه
          </div>
        </div>
      </div>
    </div>
  );
};
