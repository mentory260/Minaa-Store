import React, { useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { convertCurrency, formatConvertedHint, formatMoney, isDualCurrency } from '../lib/format';
import { ProductItem, ROLE_META, RoleType } from '../types';

interface Props {
  role: RoleType;
  baseCurrency: string;
  displayCurrency: string;
  iqdPerUsd: number;
  products: ProductItem[];
  onAddProduct: (
    data: Omit<ProductItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<string>;
  onAdjustStock: (product: ProductItem, delta: number) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
}

export const InventoryView: React.FC<Props> = ({
  role,
  baseCurrency,
  displayCurrency,
  iqdPerUsd,
  products,
  onAddProduct,
  onAdjustStock,
  onDeleteProduct,
}) => {
  const showMoney = (val: number) =>
    formatMoney(convertCurrency(val, baseCurrency, displayCurrency, iqdPerUsd), displayCurrency);
  const canDual = isDualCurrency(baseCurrency);
  const defaultInputCurrency = isDualCurrency(displayCurrency) ? displayCurrency : baseCurrency;

  const [showAdd, setShowAdd] = useState(false);
  const [inputCurrency, setInputCurrency] = useState<string>(defaultInputCurrency);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState('قطعة');
  const [costPrice, setCostPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [stockQty, setStockQty] = useState('0');
  const [minStockAlert, setMinStockAlert] = useState('5');
  const [busy, setBusy] = useState(false);

  const inventoryValue = products.reduce((sum, p) => sum + p.costPrice * p.stockQty, 0);
  const potentialRevenue = products.reduce((sum, p) => sum + p.salePrice * p.stockQty, 0);
  const lowCount = products.filter((p) => p.stockQty <= p.minStockAlert).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onAddProduct({
        role,
        name: name.trim(),
        sku: sku.trim(),
        unit: unit.trim() || 'قطعة',
        costPrice: convertCurrency(Number(costPrice) || 0, inputCurrency, baseCurrency, iqdPerUsd),
        salePrice: convertCurrency(Number(salePrice) || 0, inputCurrency, baseCurrency, iqdPerUsd),
        stockQty: Number(stockQty) || 0,
        minStockAlert: Number(minStockAlert) || 0,
      });
      setName('');
      setSku('');
      setCostPrice('');
      setSalePrice('');
      setStockQty('0');
      setShowAdd(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {role === 'rep' ? 'عهدة السيارة والأصناف' : 'الأصناف والمخزون السريع'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            تتبع سعر التكلفة والبيع وهامش الربح وتنبيهات انخفاض المخزون.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          إضافة صنف
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">قيمة المخزون بالتكلفة</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {showMoney(inventoryValue)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">إيراد البيع المتوقع</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
            {showMoney(potentialRevenue)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">أصناف منخفضة الكمية</div>
          <div
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              lowCount > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-900 dark:text-white'
            }`}
          >
            {lowCount}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {products.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            لا توجد أصناف مسجلة بعد في {ROLE_META[role].shortLabel}. أضف أصنافك لربطها مباشرة بالمبيعات وحساب الأرباح.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {products.map((p) => {
              const margin = p.salePrice - p.costPrice;
              const isLow = p.stockQty <= p.minStockAlert;
              return (
                <div
                  key={p.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {p.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      تكلفة {showMoney(p.costPrice)} · بيع {showMoney(p.salePrice)} · هامش{' '}
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        {showMoney(margin)}
                      </span>
                      {p.sku ? ` · ${p.sku}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="flex items-center gap-1 border border-slate-200 dark:border-slate-700 rounded-xl p-1">
                      <button
                        type="button"
                        onClick={() => void onAdjustStock(p, -1)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        aria-label="إنقاص الكمية"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span
                        className={`min-w-[60px] text-center text-xs font-mono font-bold tabular-nums ${
                          isLow ? 'text-amber-700 dark:text-amber-400' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {p.stockQty} {p.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onAdjustStock(p, 1)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        aria-label="زيادة الكمية"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteProduct(p.id)}
                      className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      aria-label="حذف الصنف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="إضافة صنف جديد للمخزون">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                اسم الصنف *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                رمز الصنف / SKU
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>
          </div>

          {canDual && (
            <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                عملة تسعير الصنف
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

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الوحدة
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="كرتون / كيس / قطعة"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                سعر التكلفة ({inputCurrency})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
              />
              {isDualCurrency(inputCurrency) && (Number(costPrice) || 0) > 0 && (
                <div className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  {formatConvertedHint(Number(costPrice) || 0, inputCurrency, iqdPerUsd)}
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                سعر البيع ({inputCurrency})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
              />
              {isDualCurrency(inputCurrency) && (Number(salePrice) || 0) > 0 && (
                <div className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  {formatConvertedHint(Number(salePrice) || 0, inputCurrency, iqdPerUsd)}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الكمية الحالية
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                حد التنبيه بانخفاض المخزون
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={minStockAlert}
                onChange={(e) => setMinStockAlert(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
              />
            </div>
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
              className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-medium cursor-pointer"
            >
              حفظ الصنف
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
