import {
  Counterparty,
  LedgerPayment,
  LedgerTransaction,
  Obligation,
  ProductItem,
} from '../types';
import { addDaysISO, currentMonthISO, makeId, todayISO } from './format';

export function buildSampleLocalData(ownerId: string): {
  counterparties: Counterparty[];
  transactions: LedgerTransaction[];
  obligations: Obligation[];
  products: ProductItem[];
  payments: LedgerPayment[];
} {
  const month = currentMonthISO();
  const counterparties: Counterparty[] = [
    { id: makeId('cp'), ownerId, role: 'shop', name: 'أسواق النور (عميل آجل)', kind: 'customer', phone: '07701234567', linkedEntityCode: '', linkedEntityUid: '', notes: 'سداد أسبوعي كل خميس', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('cp'), ownerId, role: 'shop', name: 'مستودع الوفاء للجملة', kind: 'warehouse', phone: '07809876543', linkedEntityCode: 'DS-44012', linkedEntityUid: '', notes: 'مورد مواد غذائية رئيسي - جميلة', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('cp'), ownerId, role: 'shop', name: 'مصطفى السالم (مندوب مستقل)', kind: 'independent_rep', phone: '07712233445', linkedEntityCode: 'RP-18230', linkedEntityUid: '', notes: 'توصيل يومي للمشروبات', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('cp'), ownerId, role: 'rep', name: 'سوبرماركت الكرادة المركزي', kind: 'customer', phone: '07704455667', linkedEntityCode: 'SH-30192', linkedEntityUid: '', notes: 'طلبية صباحية متكررة', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('cp'), ownerId, role: 'rep', name: 'شركة المدار للتوزيع', kind: 'warehouse', phone: '07802233445', linkedEntityCode: 'DS-70521', linkedEntityUid: '', notes: 'الموزع المعتمد للمنطقة', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('cp'), ownerId, role: 'rep', name: 'أبو حسين (مالك السيارة)', kind: 'vehicle_owner', phone: '07721122990', linkedEntityCode: '', linkedEntityUid: '', notes: 'اتفاق إيجار شهري + صيانة خفيفة', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('cp'), ownerId, role: 'distributor', name: 'شركة الخير للألبان والمواد', kind: 'supplier', phone: '07814455889', linkedEntityCode: '', linkedEntityUid: '', notes: 'توريد أسبوعي مبرّد (تسعير بالدولار)', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('cp'), ownerId, role: 'distributor', name: 'أسواق البركة الحديثة', kind: 'customer', phone: '07707788990', linkedEntityCode: 'SH-51204', linkedEntityUid: '', notes: 'حد ائتماني 10,000,000 د.ع', createdAt: todayISO(), updatedAt: todayISO() },
  ];

  const transactions: LedgerTransaction[] = [
    // Shop
    { id: makeId('tx'), ownerId, role: 'shop', txType: 'sale', counterpartyId: counterparties[0].id, counterpartyName: counterparties[0].name, counterpartyKind: 'customer', linkedEntityCode: '', sharedTxId: '', itemSummary: 'مواد غذائية ومشروبات متنوعة (دفعة يومية)', quantity: 1, unitPrice: 1850000, costTotal: 1420000, totalAmount: 1850000, paidAmount: 1100000, remainingAmount: 750000, status: 'partial', dueDate: addDaysISO(7), txDate: addDaysISO(-2), notes: 'الباقي نهاية الأسبوع', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('tx'), ownerId, role: 'shop', txType: 'purchase', counterpartyId: counterparties[1].id, counterpartyName: counterparties[1].name, counterpartyKind: 'warehouse', linkedEntityCode: 'DS-44012', sharedTxId: '', itemSummary: 'شحنة رز وزيت وسكر (35 كرتون)', quantity: 35, unitPrice: 48000, costTotal: 1680000, totalAmount: 1680000, paidAmount: 900000, remainingAmount: 780000, status: 'partial', dueDate: addDaysISO(12), txDate: addDaysISO(-5), notes: 'فاتورة جملة #408 [الأصل: $1,120 · سعر 150,000]', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('tx'), ownerId, role: 'shop', txType: 'debt_receivable', counterpartyId: '', counterpartyName: 'أحمد العلي', counterpartyKind: 'customer', linkedEntityCode: '', sharedTxId: '', itemSummary: 'مسواك شهري على الحساب', quantity: 1, unitPrice: 375000, costTotal: 295000, totalAmount: 375000, paidAmount: 0, remainingAmount: 375000, status: 'unpaid', dueDate: addDaysISO(-3), txDate: addDaysISO(-20), notes: 'متأخر 3 أيام', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('tx'), ownerId, role: 'shop', txType: 'debt_payable', counterpartyId: counterparties[2].id, counterpartyName: counterparties[2].name, counterpartyKind: 'independent_rep', linkedEntityCode: 'RP-18230', sharedTxId: '', itemSummary: 'رصيد متبقي من توصيل مياه وعصائر', quantity: 1, unitPrice: 450000, costTotal: 450000, totalAmount: 450000, paidAmount: 0, remainingAmount: 450000, status: 'unpaid', dueDate: addDaysISO(5), txDate: addDaysISO(-4), notes: '', createdAt: todayISO(), updatedAt: todayISO() },
    // Rep
    { id: makeId('tx'), ownerId, role: 'rep', txType: 'sale', counterpartyId: counterparties[3].id, counterpartyName: counterparties[3].name, counterpartyKind: 'customer', linkedEntityCode: 'SH-30192', sharedTxId: '', itemSummary: 'توزيع طلبية 24 كرتون عصائر', quantity: 24, unitPrice: 52000, costTotal: 1008000, totalAmount: 1248000, paidAmount: 750000, remainingAmount: 498000, status: 'partial', dueDate: addDaysISO(6), txDate: addDaysISO(-1), notes: 'تم التوقيع على الاستلام', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('tx'), ownerId, role: 'rep', txType: 'purchase', counterpartyId: counterparties[4].id, counterpartyName: counterparties[4].name, counterpartyKind: 'warehouse', linkedEntityCode: 'DS-70521', sharedTxId: '', itemSummary: 'تحميل بضاعة من المستودع', quantity: 40, unitPrice: 37500, costTotal: 1500000, totalAmount: 1500000, paidAmount: 750000, remainingAmount: 750000, status: 'partial', dueDate: addDaysISO(10), txDate: addDaysISO(-3), notes: 'عهدة سيارة التوزيع [الأصل: $1,000 · سعر 150,000]', createdAt: todayISO(), updatedAt: todayISO() },
    // Distributor
    { id: makeId('tx'), ownerId, role: 'distributor', txType: 'sale', counterpartyId: counterparties[7].id, counterpartyName: counterparties[7].name, counterpartyKind: 'customer', linkedEntityCode: 'SH-51204', sharedTxId: '', itemSummary: 'توريد ألبان ومنتجات غذائية (120 كرتون)', quantity: 120, unitPrice: 72000, costTotal: 6960000, totalAmount: 8640000, paidAmount: 5400000, remainingAmount: 3240000, status: 'partial', dueDate: addDaysISO(15), txDate: addDaysISO(-4), notes: 'دفعة أولى نقداً ($3,600)', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('tx'), ownerId, role: 'distributor', txType: 'purchase', counterpartyId: counterparties[6].id, counterpartyName: counterparties[6].name, counterpartyKind: 'supplier', linkedEntityCode: '', sharedTxId: '', itemSummary: 'شحنة استيراد أسبوعية', quantity: 200, unitPrice: 33000, costTotal: 6600000, totalAmount: 6600000, paidAmount: 4500000, remainingAmount: 2100000, status: 'partial', dueDate: addDaysISO(20), txDate: addDaysISO(-6), notes: 'شراء بالدولار [الأصل: $4,400 · سعر 150,000]', createdAt: todayISO(), updatedAt: todayISO() },
  ];

  const obligations: Obligation[] = [
    // Shop
    { id: makeId('ob'), ownerId, role: 'shop', category: 'rent', title: 'إيجار المحل التجاري', payeeName: 'مكتب العقار', totalAmount: 1500000, paidAmount: 1500000, status: 'paid', dueDate: addDaysISO(-10), isRecurring: true, periodMonth: month, notes: 'تم السداد ($1,000)', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('ob'), ownerId, role: 'shop', category: 'electricity', title: 'كهرباء المولد والوطنية', payeeName: 'صاحب المولد والكهرباء', totalAmount: 265000, paidAmount: 0, status: 'unpaid', dueDate: addDaysISO(4), isRecurring: true, periodMonth: month, notes: 'تشمل ثلاجات العرض', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('ob'), ownerId, role: 'shop', category: 'water', title: 'فاتورة الماء', payeeName: 'دائرة الماء', totalAmount: 45000, paidAmount: 0, status: 'unpaid', dueDate: addDaysISO(9), isRecurring: true, periodMonth: month, notes: '', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('ob'), ownerId, role: 'shop', category: 'taxes', title: 'ضرائب ورسوم البلدية', payeeName: 'الهيئة العامة للضرائب', totalAmount: 450000, paidAmount: 200000, status: 'partial', dueDate: addDaysISO(-1), isRecurring: true, periodMonth: month, notes: 'دفعة جزئية مسددة', createdAt: todayISO(), updatedAt: todayISO() },
    // Rep
    { id: makeId('ob'), ownerId, role: 'rep', category: 'vehicle_owner_share', title: 'حصة صاحب السيارة الشهرية', payeeName: 'أبو حسين (مالك السيارة)', totalAmount: 900000, paidAmount: 450000, status: 'partial', dueDate: addDaysISO(5), isRecurring: true, periodMonth: month, notes: 'باقي 450,000 د.ع قبل نهاية الشهر', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('ob'), ownerId, role: 'rep', category: 'fuel', title: 'وقود سيارة التوصيل', payeeName: 'محطات الوقود', totalAmount: 280000, paidAmount: 280000, status: 'paid', dueDate: addDaysISO(-2), isRecurring: true, periodMonth: month, notes: 'مصروف هذا الشهر', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('ob'), ownerId, role: 'rep', category: 'maintenance', title: 'تبديل دهن وفلاتر وفحص مكابح', payeeName: 'مركز الصيانة السريع', totalAmount: 145000, paidAmount: 0, status: 'unpaid', dueDate: addDaysISO(3), isRecurring: false, periodMonth: month, notes: 'صيانة دورية لازمة', createdAt: todayISO(), updatedAt: todayISO() },
    // Distributor
    { id: makeId('ob'), ownerId, role: 'distributor', category: 'rent', title: 'إيجار المخزن الرئيسي', payeeName: 'مالك المخزن', totalAmount: 4500000, paidAmount: 4500000, status: 'paid', dueDate: addDaysISO(-12), isRecurring: true, periodMonth: month, notes: '[الأصل: $3,000 · سعر 150,000]', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('ob'), ownerId, role: 'distributor', category: 'electricity', title: 'كهرباء غرف التبريد والمولد', payeeName: 'شركة الكهرباء والمولد', totalAmount: 1150000, paidAmount: 0, status: 'unpaid', dueDate: addDaysISO(6), isRecurring: true, periodMonth: month, notes: '', createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('ob'), ownerId, role: 'distributor', category: 'salaries', title: 'رواتب السائقين والعمال', payeeName: 'فريق العمل', totalAmount: 7500000, paidAmount: 4000000, status: 'partial', dueDate: addDaysISO(3), isRecurring: true, periodMonth: month, notes: 'متبقي جزء من الرواتب', createdAt: todayISO(), updatedAt: todayISO() },
  ];

  const products: ProductItem[] = [
    { id: makeId('pr'), ownerId, role: 'shop', name: 'تمن بسمتي 10 كغم', sku: 'RICE-10', unit: 'كيس', costPrice: 21000, salePrice: 27000, stockQty: 18, minStockAlert: 10, createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('pr'), ownerId, role: 'shop', name: 'زيت طبخ 1.5 لتر', sku: 'OIL-15', unit: 'عبوة', costPrice: 5500, salePrice: 7500, stockQty: 6, minStockAlert: 12, createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('pr'), ownerId, role: 'rep', name: 'كرتون عصير مشكل', sku: 'JUI-24', unit: 'كرتون', costPrice: 42000, salePrice: 52000, stockQty: 16, minStockAlert: 8, createdAt: todayISO(), updatedAt: todayISO() },
    { id: makeId('pr'), ownerId, role: 'distributor', name: 'حليب طويل الأجل (بالجملة)', sku: 'MLK-WH', unit: 'كرتون', costPrice: 33000, salePrice: 43500, stockQty: 240, minStockAlert: 60, createdAt: todayISO(), updatedAt: todayISO() },
  ];

  const payments: LedgerPayment[] = [
    { id: makeId('pay'), ownerId, role: 'shop', refType: 'transaction', refId: transactions[0].id, refTitle: transactions[0].counterpartyName, amount: 1100000, method: 'cash', paymentDate: addDaysISO(-2), note: 'دفعة أولى نقداً', createdAt: todayISO() },
    { id: makeId('pay'), ownerId, role: 'shop', refType: 'obligation', refId: obligations[0].id, refTitle: obligations[0].title, amount: 1500000, method: 'transfer', paymentDate: addDaysISO(-10), note: 'دفعة مسددة ($1,000)', createdAt: todayISO() },
  ];

  return { counterparties, transactions, obligations, products, payments };
}
