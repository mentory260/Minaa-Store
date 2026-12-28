export type RoleType = 'shop' | 'rep' | 'distributor';
export type RepMode = 'independent' | 'company_rep' | 'none';
export type CounterpartyKind =
  | 'customer'
  | 'supplier'
  | 'independent_rep'
  | 'company_rep'
  | 'warehouse'
  | 'vehicle_owner'
  | 'landlord'
  | 'utility';

export type TransactionType = 'sale' | 'purchase' | 'debt_receivable' | 'debt_payable';
export type PaymentStatus = 'paid' | 'partial' | 'unpaid';
export type PaymentMethod = 'cash' | 'transfer' | 'card' | 'check';

export type ObligationCategory =
  | 'rent'
  | 'electricity'
  | 'water'
  | 'taxes'
  | 'vehicle_lease'
  | 'vehicle_owner_share'
  | 'fuel'
  | 'maintenance'
  | 'insurance'
  | 'salaries'
  | 'internet'
  | 'customs'
  | 'other';

export type SharedTxType = 'sale' | 'purchase' | 'stock_dispatch';
export type SharedTxStatus = 'pending' | 'confirmed' | 'disputed' | 'settled' | 'cancelled';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  phone: string;
  defaultRole: RoleType;
  currency: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicEntity {
  id: string;
  ownerId: string;
  platformCode: string;
  businessName: string;
  entityType: RoleType;
  repMode: RepMode;
  parentEntityCode: string;
  city: string;
  isListed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Counterparty {
  id: string;
  ownerId: string;
  role: RoleType;
  name: string;
  kind: CounterpartyKind;
  phone: string;
  linkedEntityCode: string;
  linkedEntityUid: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LedgerTransaction {
  id: string;
  ownerId: string;
  role: RoleType;
  txType: TransactionType;
  counterpartyId: string;
  counterpartyName: string;
  counterpartyKind: CounterpartyKind;
  linkedEntityCode: string;
  sharedTxId: string;
  itemSummary: string;
  quantity: number;
  unitPrice: number;
  costTotal: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: PaymentStatus;
  dueDate: string;
  txDate: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Obligation {
  id: string;
  ownerId: string;
  role: RoleType;
  category: ObligationCategory;
  title: string;
  payeeName: string;
  totalAmount: number;
  paidAmount: number;
  status: PaymentStatus;
  dueDate: string;
  isRecurring: boolean;
  periodMonth: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductItem {
  id: string;
  ownerId: string;
  role: RoleType;
  name: string;
  sku: string;
  unit: string;
  costPrice: number;
  salePrice: number;
  stockQty: number;
  minStockAlert: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LedgerPayment {
  id: string;
  ownerId: string;
  role: RoleType;
  refType: 'transaction' | 'obligation';
  refId: string;
  refTitle: string;
  amount: number;
  method: PaymentMethod;
  paymentDate: string;
  note: string;
  createdAt?: unknown;
}

export interface SharedTransaction {
  id: string;
  ownerId: string;
  senderUid: string;
  senderName: string;
  senderCode: string;
  senderRole: RoleType;
  receiverUid: string;
  receiverName: string;
  receiverCode: string;
  receiverRole: RoleType;
  txType: SharedTxType;
  itemSummary: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: SharedTxStatus;
  dueDate: string;
  senderNote: string;
  receiverNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppTab =
  | 'overview'
  | 'transactions'
  | 'obligations'
  | 'network'
  | 'inventory'
  | 'analytics'
  | 'settings';

export const ROLE_META: Record<
  RoleType,
  { label: string; shortLabel: string; subtitle: string; codePrefix: string }
> = {
  shop: {
    label: 'صاحب محل تجاري',
    shortLabel: 'المحل',
    subtitle: 'المبيعات، ديون الزبائن، الموردون، الإيجار والفواتير',
    codePrefix: 'SH',
  },
  rep: {
    label: 'مندوب توصيل ومبيعات',
    shortLabel: 'المندوب',
    subtitle: 'مستقل أو تابع لشركة · التسليمات، الديون ومصاريف السيارة',
    codePrefix: 'RP',
  },
  distributor: {
    label: 'موزع رئيسي / مستودع',
    shortLabel: 'المستودع',
    subtitle: 'الجملة، الشركات والمندوبون، الذمم والمستودع',
    codePrefix: 'DS',
  },
};

export const TX_TYPE_LABELS: Record<TransactionType, string> = {
  sale: 'مبيعات',
  purchase: 'مشتريات',
  debt_receivable: 'دين لك (عند عميل)',
  debt_payable: 'دين عليك (لمورد)',
};

export const STATUS_LABELS: Record<PaymentStatus, string> = {
  paid: 'مدفوع',
  partial: 'جزئي',
  unpaid: 'غير مدفوع',
};

export const SHARED_STATUS_LABELS: Record<SharedTxStatus, string> = {
  pending: 'بانتظار التأكيد',
  confirmed: 'مؤكد',
  disputed: 'به ملاحظة / خلاف',
  settled: 'مسدد بالكامل',
  cancelled: 'ملغى',
};

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقداً',
  transfer: 'تحويل بنكي',
  card: 'بطاقة',
  check: 'شيك',
};

export const COUNTERPARTY_KIND_LABELS: Record<CounterpartyKind, string> = {
  customer: 'زبون / عميل',
  supplier: 'مورد / تاجر',
  independent_rep: 'مندوب توصيل مستقل',
  company_rep: 'مندوب مبيعات شركة',
  warehouse: 'مستودع / شركة موزعة',
  vehicle_owner: 'صاحب سيارة',
  landlord: 'مؤجر / مالك عقار',
  utility: 'جهة خدمية / ضرائب',
};

export const OBLIGATION_CATEGORY_LABELS: Record<ObligationCategory, string> = {
  rent: 'إيجار محل / مستودع',
  electricity: 'فاتورة كهرباء',
  water: 'فاتورة ماء',
  taxes: 'ضرائب ورسوم حكومية',
  vehicle_lease: 'إيجار سيارة',
  vehicle_owner_share: 'حصة صاحب السيارة',
  fuel: 'وقود ومحروقات',
  maintenance: 'صيانة وقطع غيار',
  insurance: 'تأمين وترخيص',
  salaries: 'رواتب وأجور',
  internet: 'إنترنت واتصالات',
  customs: 'جمارك وشحن',
  other: 'مصروفات أخرى',
};

export const ROLE_DEFAULT_OBLIGATION_CATEGORIES: Record<RoleType, ObligationCategory[]> = {
  shop: ['rent', 'electricity', 'water', 'taxes', 'salaries', 'internet', 'maintenance', 'other'],
  rep: [
    'vehicle_lease',
    'vehicle_owner_share',
    'fuel',
    'maintenance',
    'insurance',
    'taxes',
    'rent',
    'electricity',
    'water',
    'internet',
    'other',
  ],
  distributor: [
    'rent',
    'electricity',
    'water',
    'taxes',
    'customs',
    'salaries',
    'fuel',
    'maintenance',
    'insurance',
    'internet',
    'other',
  ],
};

export const DUAL_CURRENCIES = ['د.ع', '$'] as const;
export type DualCurrency = (typeof DUAL_CURRENCIES)[number];

export const CURRENCIES = [
  { code: 'د.ع', label: 'دينار عراقي (د.ع)' },
  { code: '$', label: 'دولار أمريكي ($)' },
  { code: 'ر.س', label: 'ريال سعودي (ر.س)' },
  { code: 'د.إ', label: 'درهم إماراتي (د.إ)' },
  { code: 'ج.م', label: 'جنيه مصري (ج.م)' },
  { code: 'د.أ', label: 'دينار أردني (د.أ)' },
  { code: 'د.ك', label: 'دينار كويتي (د.ك)' },
  { code: 'د.م', label: 'درهم مغربي (د.م)' },
  { code: '€', label: 'يورو (€)' },
];
