import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutAccount,
} from '../lib/firebase';
import { makeId, makePlatformCode, todayISO } from '../lib/format';
import { buildSampleLocalData } from '../lib/sampleData';
import { clampAmount, clampStr, computeStatus, LIMITS } from '../lib/validation';
import {
  Counterparty,
  LedgerPayment,
  LedgerTransaction,
  Obligation,
  PaymentMethod,
  ProductItem,
  PublicEntity,
  RepMode,
  RoleType,
  SharedTxStatus,
  SharedTxType,
  SharedTransaction,
  UserProfile,
} from '../types';

const LOCAL_STORAGE_KEY = 'mizan_commerce_local_v1';
const IQD_MIGRATION_KEY = 'mizan_currency_migrated_iqd_v1';

function shouldMigrateLegacySar(): boolean {
  try {
    return localStorage.getItem(IQD_MIGRATION_KEY) !== '1';
  } catch {
    return true;
  }
}

function markIqdMigrated(): void {
  try {
    localStorage.setItem(IQD_MIGRATION_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

interface LocalWorkspaceState {
  profile: UserProfile;
  entities: PublicEntity[];
  counterparties: Counterparty[];
  transactions: LedgerTransaction[];
  obligations: Obligation[];
  products: ProductItem[];
  payments: LedgerPayment[];
  sharedTransactions: SharedTransaction[];
}

function defaultLocalState(): LocalWorkspaceState {
  const localUid = 'local_owner';
  return {
    profile: {
      ownerId: localUid,
      displayName: 'مستخدم محلي',
      email: 'local@device',
      phone: '',
      defaultRole: 'shop',
      currency: 'د.ع',
    },
    entities: [],
    counterparties: [],
    transactions: [],
    obligations: [],
    products: [],
    payments: [],
    sharedTransactions: [],
  };
}

function loadLocalState(): LocalWorkspaceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return defaultLocalState();
    const parsed = JSON.parse(raw) as Partial<LocalWorkspaceState>;
    const base = defaultLocalState();
    const mergedProfile = { ...base.profile, ...(parsed.profile || {}) };
    if (shouldMigrateLegacySar() && (!mergedProfile.currency || mergedProfile.currency === 'ر.س')) {
      mergedProfile.currency = 'د.ع';
      // Keep local migration active until cloud profile also has a chance to migrate if signed in
    }
    return {
      profile: mergedProfile,
      entities: Array.isArray(parsed.entities) ? parsed.entities : [],
      counterparties: Array.isArray(parsed.counterparties) ? parsed.counterparties : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      obligations: Array.isArray(parsed.obligations) ? parsed.obligations : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      sharedTransactions: Array.isArray(parsed.sharedTransactions) ? parsed.sharedTransactions : [],
    };
  } catch {
    return defaultLocalState();
  }
}

export function useCommerceStore() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [hasPendingWrites, setHasPendingWrites] = useState(false);

  const [localState, setLocalState] = useState<LocalWorkspaceState>(() => loadLocalState());

  // Cloud state
  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudMyEntities, setCloudMyEntities] = useState<PublicEntity[]>([]);
  const [cloudDirectory, setCloudDirectory] = useState<PublicEntity[]>([]);
  const [cloudCounterparties, setCloudCounterparties] = useState<Counterparty[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<LedgerTransaction[]>([]);
  const [cloudObligations, setCloudObligations] = useState<Obligation[]>([]);
  const [cloudProducts, setCloudProducts] = useState<ProductItem[]>([]);
  const [cloudPayments, setCloudPayments] = useState<LedgerPayment[]>([]);
  const [cloudSentShared, setCloudSentShared] = useState<SharedTransaction[]>([]);
  const [cloudReceivedShared, setCloudReceivedShared] = useState<SharedTransaction[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(false);

  // Persist local state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localState));
    } catch {
      // Storage quota full or unavailable
    }
  }, [localState]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Ensure cloud user profile doc exists once signed in
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid || !user) {
      setCloudProfile(null);
      setCloudMyEntities([]);
      setCloudCounterparties([]);
      setCloudTransactions([]);
      setCloudObligations([]);
      setCloudProducts([]);
      setCloudPayments([]);
      setCloudSentShared([]);
      setCloudReceivedShared([]);
      return;
    }

    let cancelled = false;
    const ensureProfile = async () => {
      const ref = doc(db, 'users', uid);
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          if (shouldMigrateLegacySar() && (!data.currency || data.currency === 'ر.س')) {
            const migrated: UserProfile = { ...data, currency: 'د.ع' };
            if (!cancelled) {
              setCloudProfile(migrated);
            }
            try {
              await updateDoc(ref, {
                currency: 'د.ع',
                updatedAt: serverTimestamp(),
              });
              markIqdMigrated();
            } catch (migErr) {
              console.warn('Could not persist IQD migration to cloud profile yet:', migErr);
            }
          } else {
            markIqdMigrated();
            if (!cancelled) {
              setCloudProfile(data);
            }
          }
        } else if (user.emailVerified) {
          const initial: Record<string, unknown> = {
            ownerId: uid,
            displayName: clampStr(user.displayName || 'مستخدم المنصة', LIMITS.displayName),
            email: clampStr(user.email || 'user@example.com', LIMITS.email),
            phone: '',
            defaultRole: localState.profile.defaultRole || 'shop',
            currency:
              !localState.profile.currency || localState.profile.currency === 'ر.س'
                ? 'د.ع'
                : localState.profile.currency,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(ref, initial);
          markIqdMigrated();
          if (!cancelled) {
            setCloudProfile(initial as unknown as UserProfile);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setSyncError('تعذر مزامنة الملف الشخصي حالياً. يعمل التطبيق بالبيانات المحلية.');
          console.error(err);
        }
      }
    };
    void ensureProfile();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, user]);

  // Live Firestore subscriptions (strictly gated on authReady && uid, bounded with limit)
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubs: Array<() => void> = [];

    const subscribeOwned = <T extends { id: string }>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      maxDocs = 200
    ) => {
      const q = query(collection(db, colName), where('ownerId', '==', uid), limit(maxDocs));
      unsubs.push(
        onSnapshot(
          q,
          { includeMetadataChanges: true },
          (snap) => {
            setHasPendingWrites(snap.metadata.hasPendingWrites);
            const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) } as T));
            setter(items);
          },
          (err) => {
            setSyncError(`خطأ في المزامنة مع ${colName}`);
            handleFirestoreError(err, OperationType.LIST, colName);
          }
        )
      );
    };

    subscribeOwned<PublicEntity>('publicEntities', setCloudMyEntities, 20);
    subscribeOwned<Counterparty>('counterparties', setCloudCounterparties, 200);
    subscribeOwned<LedgerTransaction>('transactions', setCloudTransactions, 250);
    subscribeOwned<Obligation>('obligations', setCloudObligations, 200);
    subscribeOwned<ProductItem>('products', setCloudProducts, 200);
    subscribeOwned<LedgerPayment>('ledgerPayments', setCloudPayments, 250);

    // Shared transactions sent
    const qSent = query(
      collection(db, 'sharedTransactions'),
      where('senderUid', '==', uid),
      limit(100)
    );
    unsubs.push(
      onSnapshot(
        qSent,
        (snap) => {
          setCloudSentShared(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) } as SharedTransaction))
          );
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'sharedTransactions');
        }
      )
    );

    // Shared transactions received
    const qRecv = query(
      collection(db, 'sharedTransactions'),
      where('receiverUid', '==', uid),
      limit(100)
    );
    unsubs.push(
      onSnapshot(
        qRecv,
        (snap) => {
          setCloudReceivedShared(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) } as SharedTransaction))
          );
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'sharedTransactions');
        }
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, uid]);

  // Unified read surface
  const isCloudMode = Boolean(user);
  const activeUid = uid ?? 'local_owner';

  const profile: UserProfile = isCloudMode && cloudProfile ? cloudProfile : localState.profile;
  const myEntities = isCloudMode ? cloudMyEntities : localState.entities;
  const counterparties = isCloudMode ? cloudCounterparties : localState.counterparties;
  const transactions = isCloudMode ? cloudTransactions : localState.transactions;
  const obligations = isCloudMode ? cloudObligations : localState.obligations;
  const products = isCloudMode ? cloudProducts : localState.products;
  const payments = isCloudMode ? cloudPayments : localState.payments;

  // Deduplicated shared transactions
  const sharedMap = new Map<string, SharedTransaction>();
  if (isCloudMode) {
    cloudSentShared.forEach((t) => sharedMap.set(t.id, t));
    cloudReceivedShared.forEach((t) => sharedMap.set(t.id, t));
  } else {
    localState.sharedTransactions.forEach((t) => sharedMap.set(t.id, t));
  }
  const sharedTransactions = Array.from(sharedMap.values());

  // Directory loader (one-time getDocs per explicit call, quota-friendly)
  const refreshDirectory = useCallback(async () => {
    if (!user) {
      setCloudDirectory([]);
      return;
    }
    setDirectoryLoading(true);
    try {
      const q = query(
        collection(db, 'publicEntities'),
        where('isListed', '==', true),
        limit(50)
      );
      const snap = await getDocs(q);
      setCloudDirectory(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) } as PublicEntity))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'publicEntities');
    } finally {
      setDirectoryLoading(false);
    }
  }, [user]);

  const signIn = useCallback(async () => {
    setAuthLoading(true);
    setSyncError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setSyncError('تعذر تسجيل الدخول بحساب Google. يمكنك مواصلة العمل في الوضع المحلي.');
      console.error(err);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signOutAccount();
    } finally {
      setAuthLoading(false);
    }
  }, []);

  // Update profile preferences
  const updateProfile = useCallback(
    async (patch: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'defaultRole' | 'currency'>>) => {
      const nextDisplay = clampStr(patch.displayName ?? profile.displayName, LIMITS.displayName) || 'مستخدم';
      const nextPhone = clampStr(patch.phone ?? profile.phone, LIMITS.phone);
      const nextRole = patch.defaultRole ?? profile.defaultRole;
      const nextCurrency = clampStr(patch.currency ?? profile.currency, LIMITS.currency) || 'د.ع';
      if (patch.currency) {
        markIqdMigrated();
      }

      if (isCloudMode && uid) {
        const ref = doc(db, 'users', uid);
        try {
          await updateDoc(ref, {
            displayName: nextDisplay,
            phone: nextPhone,
            defaultRole: nextRole,
            currency: nextCurrency,
            updatedAt: serverTimestamp(),
          });
          setCloudProfile((prev) =>
            prev
              ? { ...prev, displayName: nextDisplay, phone: nextPhone, defaultRole: nextRole, currency: nextCurrency }
              : prev
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            displayName: nextDisplay,
            phone: nextPhone,
            defaultRole: nextRole,
            currency: nextCurrency,
          },
        }));
      }
    },
    [isCloudMode, profile, uid]
  );

  // Upsert Public Business Entity for a role (gives a unique Platform Code!)
  const upsertPublicEntity = useCallback(
    async (input: {
      role: RoleType;
      businessName: string;
      repMode: RepMode;
      parentEntityCode: string;
      city: string;
      isListed: boolean;
    }) => {
      const existing = myEntities.find((e) => e.entityType === input.role);
      const id = existing?.id || `${activeUid}_${input.role}`;
      const platformCode = existing?.platformCode || makePlatformCode(input.role);
      const safeName = clampStr(input.businessName, LIMITS.businessName);
      if (safeName.length < 2) throw new Error('اسم النشاط يجب أن لا يقل عن حرفين');
      const safeParent = clampStr(input.parentEntityCode.toUpperCase(), LIMITS.platformCode);
      const safeCity = clampStr(input.city, LIMITS.city);

      if (isCloudMode && uid) {
        const ref = doc(db, 'publicEntities', id);
        try {
          if (existing) {
            await updateDoc(ref, {
              businessName: safeName,
              entityType: input.role,
              repMode: input.repMode,
              parentEntityCode: safeParent,
              city: safeCity,
              isListed: input.isListed,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: uid,
              platformCode,
              businessName: safeName,
              entityType: input.role,
              repMode: input.repMode,
              parentEntityCode: safeParent,
              city: safeCity,
              isListed: input.isListed,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(
            err,
            existing ? OperationType.UPDATE : OperationType.CREATE,
            `publicEntities/${id}`
          );
        }
      } else {
        const record: PublicEntity = {
          id,
          ownerId: activeUid,
          platformCode,
          businessName: safeName,
          entityType: input.role,
          repMode: input.repMode,
          parentEntityCode: safeParent,
          city: safeCity,
          isListed: input.isListed,
          createdAt: existing?.createdAt || todayISO(),
          updatedAt: todayISO(),
        };
        setLocalState((prev) => ({
          ...prev,
          entities: [...prev.entities.filter((e) => e.id !== id), record],
        }));
      }
      return platformCode;
    },
    [activeUid, isCloudMode, myEntities, uid]
  );

  // Counterparties CRUD
  const addCounterparty = useCallback(
    async (data: Omit<Counterparty, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const id = makeId('cp');
      const payload = {
        ownerId: activeUid,
        role: data.role,
        name: clampStr(data.name, LIMITS.counterpartyName),
        kind: data.kind,
        phone: clampStr(data.phone, LIMITS.phone),
        linkedEntityCode: clampStr(data.linkedEntityCode.toUpperCase(), LIMITS.platformCode),
        linkedEntityUid: clampStr(data.linkedEntityUid, LIMITS.id),
        notes: clampStr(data.notes, LIMITS.sharedNote),
      };
      if (isCloudMode && uid) {
        try {
          await setDoc(doc(db, 'counterparties', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `counterparties/${id}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          counterparties: [
            { id, ...payload, createdAt: todayISO(), updatedAt: todayISO() },
            ...prev.counterparties,
          ],
        }));
      }
      return id;
    },
    [activeUid, isCloudMode, uid]
  );

  const deleteCounterparty = useCallback(
    async (id: string) => {
      if (isCloudMode) {
        try {
          await deleteDoc(doc(db, 'counterparties', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `counterparties/${id}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          counterparties: prev.counterparties.filter((c) => c.id !== id),
        }));
      }
    },
    [isCloudMode]
  );

  // Transactions CRUD
  const addTransaction = useCallback(
    async (
      data: Omit<LedgerTransaction, 'id' | 'ownerId' | 'remainingAmount' | 'status' | 'createdAt' | 'updatedAt'>
    ) => {
      const id = makeId('tx');
      const totalAmount = clampAmount(data.totalAmount);
      const paidAmount = Math.min(clampAmount(data.paidAmount), totalAmount);
      const remainingAmount = Math.max(0, Math.round((totalAmount - paidAmount) * 100) / 100);
      const status = computeStatus(totalAmount, paidAmount);

      const payload = {
        ownerId: activeUid,
        role: data.role,
        txType: data.txType,
        counterpartyId: clampStr(data.counterpartyId, LIMITS.id),
        counterpartyName: clampStr(data.counterpartyName, LIMITS.counterpartyName) || 'غير محدد',
        counterpartyKind: data.counterpartyKind,
        linkedEntityCode: clampStr(data.linkedEntityCode.toUpperCase(), LIMITS.platformCode),
        sharedTxId: clampStr(data.sharedTxId, LIMITS.id),
        itemSummary: clampStr(data.itemSummary, LIMITS.itemSummary) || 'عملية تجارية',
        quantity: clampAmount(data.quantity || 1),
        unitPrice: clampAmount(data.unitPrice),
        costTotal: clampAmount(data.costTotal),
        totalAmount,
        paidAmount,
        remainingAmount,
        status,
        dueDate: clampStr(data.dueDate, LIMITS.dateStr),
        txDate: clampStr(data.txDate || todayISO(), LIMITS.dateStr),
        notes: clampStr(data.notes, LIMITS.notes),
      };

      if (isCloudMode && uid) {
        try {
          await setDoc(doc(db, 'transactions', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (paidAmount > 0) {
            const payId = makeId('pay');
            await setDoc(doc(db, 'ledgerPayments', payId), {
              ownerId: uid,
              role: data.role,
              refType: 'transaction',
              refId: id,
              refTitle: clampStr(payload.counterpartyName, LIMITS.title),
              amount: paidAmount,
              method: 'cash',
              paymentDate: payload.txDate,
              note: 'دفعة عند تسجيل العملية',
              createdAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `transactions/${id}`);
        }
      } else {
        const newTx: LedgerTransaction = { id, ...payload, createdAt: todayISO(), updatedAt: todayISO() };
        const newPays: LedgerPayment[] =
          paidAmount > 0
            ? [
                {
                  id: makeId('pay'),
                  ownerId: activeUid,
                  role: data.role,
                  refType: 'transaction',
                  refId: id,
                  refTitle: payload.counterpartyName,
                  amount: paidAmount,
                  method: 'cash',
                  paymentDate: payload.txDate,
                  note: 'دفعة عند تسجيل العملية',
                  createdAt: todayISO(),
                },
              ]
            : [];
        setLocalState((prev) => ({
          ...prev,
          transactions: [newTx, ...prev.transactions],
          payments: [...newPays, ...prev.payments],
        }));
      }
      return id;
    },
    [activeUid, isCloudMode, uid]
  );

  const recordTransactionPayment = useCallback(
    async (tx: LedgerTransaction, amount: number, method: PaymentMethod, note: string) => {
      const safeAdd = clampAmount(amount);
      if (safeAdd <= 0) return;
      const newPaid = Math.min(tx.totalAmount, Math.round((tx.paidAmount + safeAdd) * 100) / 100);
      const actualDelta = Math.round((newPaid - tx.paidAmount) * 100) / 100;
      if (actualDelta <= 0) return;
      const newRemaining = Math.max(0, Math.round((tx.totalAmount - newPaid) * 100) / 100);
      const newStatus = computeStatus(tx.totalAmount, newPaid);
      const payId = makeId('pay');

      if (isCloudMode && uid) {
        try {
          await updateDoc(doc(db, 'transactions', tx.id), {
            paidAmount: newPaid,
            remainingAmount: newRemaining,
            status: newStatus,
            notes: tx.notes,
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'ledgerPayments', payId), {
            ownerId: uid,
            role: tx.role,
            refType: 'transaction',
            refId: tx.id,
            refTitle: clampStr(tx.counterpartyName, LIMITS.title),
            amount: actualDelta,
            method,
            paymentDate: todayISO(),
            note: clampStr(note, LIMITS.shortNote),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `transactions/${tx.id}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === tx.id
              ? { ...t, paidAmount: newPaid, remainingAmount: newRemaining, status: newStatus, updatedAt: todayISO() }
              : t
          ),
          payments: [
            {
              id: payId,
              ownerId: activeUid,
              role: tx.role,
              refType: 'transaction',
              refId: tx.id,
              refTitle: tx.counterpartyName,
              amount: actualDelta,
              method,
              paymentDate: todayISO(),
              note: clampStr(note, LIMITS.shortNote),
              createdAt: todayISO(),
            },
            ...prev.payments,
          ],
        }));
      }
    },
    [activeUid, isCloudMode, uid]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      if (isCloudMode) {
        try {
          await deleteDoc(doc(db, 'transactions', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `transactions/${id}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== id),
        }));
      }
    },
    [isCloudMode]
  );

  // Obligations CRUD
  const addObligation = useCallback(
    async (data: Omit<Obligation, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>) => {
      const id = makeId('ob');
      const totalAmount = clampAmount(data.totalAmount);
      const paidAmount = Math.min(clampAmount(data.paidAmount), totalAmount);
      const status = computeStatus(totalAmount, paidAmount);

      const payload = {
        ownerId: activeUid,
        role: data.role,
        category: data.category,
        title: clampStr(data.title, LIMITS.title) || 'مستحق مالي',
        payeeName: clampStr(data.payeeName, LIMITS.counterpartyName),
        totalAmount,
        paidAmount,
        status,
        dueDate: clampStr(data.dueDate, LIMITS.dateStr),
        isRecurring: Boolean(data.isRecurring),
        periodMonth: clampStr(data.periodMonth, LIMITS.periodMonth),
        notes: clampStr(data.notes, LIMITS.notes),
      };

      if (isCloudMode && uid) {
        try {
          await setDoc(doc(db, 'obligations', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (paidAmount > 0) {
            await setDoc(doc(db, 'ledgerPayments', makeId('pay')), {
              ownerId: uid,
              role: data.role,
              refType: 'obligation',
              refId: id,
              refTitle: payload.title,
              amount: paidAmount,
              method: 'cash',
              paymentDate: todayISO(),
              note: 'سداد عند التسجيل',
              createdAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `obligations/${id}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          obligations: [
            { id, ...payload, createdAt: todayISO(), updatedAt: todayISO() },
            ...prev.obligations,
          ],
          payments:
            paidAmount > 0
              ? [
                  {
                    id: makeId('pay'),
                    ownerId: activeUid,
                    role: data.role,
                    refType: 'obligation',
                    refId: id,
                    refTitle: payload.title,
                    amount: paidAmount,
                    method: 'cash',
                    paymentDate: todayISO(),
                    note: 'سداد عند التسجيل',
                    createdAt: todayISO(),
                  },
                  ...prev.payments,
                ]
              : prev.payments,
        }));
      }
      return id;
    },
    [activeUid, isCloudMode, uid]
  );

  const recordObligationPayment = useCallback(
    async (ob: Obligation, amount: number, method: PaymentMethod, note: string) => {
      const safeAdd = clampAmount(amount);
      if (safeAdd <= 0) return;
      const newPaid = Math.min(ob.totalAmount, Math.round((ob.paidAmount + safeAdd) * 100) / 100);
      const actualDelta = Math.round((newPaid - ob.paidAmount) * 100) / 100;
      if (actualDelta <= 0) return;
      const newStatus = computeStatus(ob.totalAmount, newPaid);
      const payId = makeId('pay');

      if (isCloudMode && uid) {
        try {
          await updateDoc(doc(db, 'obligations', ob.id), {
            paidAmount: newPaid,
            status: newStatus,
            notes: ob.notes,
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'ledgerPayments', payId), {
            ownerId: uid,
            role: ob.role,
            refType: 'obligation',
            refId: ob.id,
            refTitle: clampStr(ob.title, LIMITS.title),
            amount: actualDelta,
            method,
            paymentDate: todayISO(),
            note: clampStr(note, LIMITS.shortNote),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `obligations/${ob.id}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          obligations: prev.obligations.map((o) =>
            o.id === ob.id ? { ...o, paidAmount: newPaid, status: newStatus, updatedAt: todayISO() } : o
          ),
          payments: [
            {
              id: payId,
              ownerId: activeUid,
              role: ob.role,
              refType: 'obligation',
              refId: ob.id,
              refTitle: ob.title,
              amount: actualDelta,
              method,
              paymentDate: todayISO(),
              note: clampStr(note, LIMITS.shortNote),
              createdAt: todayISO(),
            },
            ...prev.payments,
          ],
        }));
      }
    },
    [activeUid, isCloudMode, uid]
  );

  const deleteObligation = useCallback(
    async (id: string) => {
      if (isCloudMode) {
        try {
          await deleteDoc(doc(db, 'obligations', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `obligations/${id}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          obligations: prev.obligations.filter((o) => o.id !== id),
        }));
      }
    },
    [isCloudMode]
  );

  // Products CRUD
  const addProduct = useCallback(
    async (data: Omit<ProductItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const id = makeId('pr');
      const payload = {
        ownerId: activeUid,
        role: data.role,
        name: clampStr(data.name, LIMITS.counterpartyName) || 'صنف',
        sku: clampStr(data.sku, LIMITS.sku),
        unit: clampStr(data.unit, LIMITS.unit) || 'وحدة',
        costPrice: clampAmount(data.costPrice),
        salePrice: clampAmount(data.salePrice),
        stockQty: clampAmount(data.stockQty),
        minStockAlert: clampAmount(data.minStockAlert),
      };
      if (isCloudMode && uid) {
        try {
          await setDoc(doc(db, 'products', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `products/${id}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          products: [{ id, ...payload, createdAt: todayISO(), updatedAt: todayISO() }, ...prev.products],
        }));
      }
      return id;
    },
    [activeUid, isCloudMode, uid]
  );

  const adjustProductStock = useCallback(
    async (product: ProductItem, delta: number) => {
      const nextQty = clampAmount(product.stockQty + delta);
      if (isCloudMode) {
        try {
          await updateDoc(doc(db, 'products', product.id), {
            stockQty: nextQty,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          products: prev.products.map((p) =>
            p.id === product.id ? { ...p, stockQty: nextQty, updatedAt: todayISO() } : p
          ),
        }));
      }
    },
    [isCloudMode]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      if (isCloudMode) {
        try {
          await deleteDoc(doc(db, 'products', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          products: prev.products.filter((p) => p.id !== id),
        }));
      }
    },
    [isCloudMode]
  );

  // Cross-Entity Shared Transaction Bridge
  const sendSharedTransaction = useCallback(
    async (input: {
      senderRole: RoleType;
      receiver: PublicEntity;
      txType: SharedTxType;
      itemSummary: string;
      totalAmount: number;
      paidAmount: number;
      dueDate: string;
      senderNote: string;
    }) => {
      if (!isCloudMode || !uid) {
        throw new Error('لإرسال فاتورة مشتركة مباشرة لجهة أخرى يرجى تسجيل الدخول بحساب Google أولاً.');
      }
      const myEntity = myEntities.find((e) => e.entityType === input.senderRole);
      if (!myEntity) {
        throw new Error('يرجى تفعيل بطاقة نشاطك التجاري والحصول على رمز منصة أولاً قبل إرسال الفواتير المشتركة.');
      }
      if (input.receiver.ownerId === uid) {
        throw new Error('لا يمكن إرسال فاتورة مشتركة لنفس الحساب.');
      }
      const id = makeId('shx');
      const totalAmount = clampAmount(input.totalAmount);
      const paidAmount = Math.min(clampAmount(input.paidAmount), totalAmount);
      const remainingAmount = Math.max(0, Math.round((totalAmount - paidAmount) * 100) / 100);

      try {
        await setDoc(doc(db, 'sharedTransactions', id), {
          ownerId: uid,
          senderUid: uid,
          senderName: clampStr(myEntity.businessName, LIMITS.businessName),
          senderCode: myEntity.platformCode,
          senderRole: input.senderRole,
          receiverUid: input.receiver.ownerId,
          receiverName: clampStr(input.receiver.businessName, LIMITS.businessName),
          receiverCode: input.receiver.platformCode,
          receiverRole: input.receiver.entityType,
          txType: input.txType,
          itemSummary: clampStr(input.itemSummary, LIMITS.itemSummary),
          totalAmount,
          paidAmount,
          remainingAmount,
          status: 'pending' as SharedTxStatus,
          dueDate: clampStr(input.dueDate, LIMITS.dateStr),
          senderNote: clampStr(input.senderNote, LIMITS.sharedNote),
          receiverNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `sharedTransactions/${id}`);
      }
      return id;
    },
    [isCloudMode, myEntities, uid]
  );

  const respondSharedTransaction = useCallback(
    async (tx: SharedTransaction, action: 'confirm' | 'dispute' | 'cancel' | 'settle', note: string, addPaid = 0) => {
      if (!isCloudMode || !uid) return;
      const ref = doc(db, 'sharedTransactions', tx.id);
      try {
        if (action === 'confirm' || action === 'dispute') {
          await updateDoc(ref, {
            status: action === 'confirm' ? 'confirmed' : 'disputed',
            receiverNote: clampStr(note, LIMITS.sharedNote),
            updatedAt: serverTimestamp(),
          });
        } else if (action === 'cancel') {
          await updateDoc(ref, {
            status: 'cancelled',
            senderNote: clampStr(note, LIMITS.sharedNote),
            updatedAt: serverTimestamp(),
          });
        } else if (action === 'settle') {
          const nextPaid = Math.min(tx.totalAmount, Math.round((tx.paidAmount + clampAmount(addPaid)) * 100) / 100);
          const nextRem = Math.max(0, Math.round((tx.totalAmount - nextPaid) * 100) / 100);
          await updateDoc(ref, {
            paidAmount: nextPaid,
            remainingAmount: nextRem,
            status: nextRem <= 0.01 ? 'settled' : 'confirmed',
            senderNote: clampStr(note, LIMITS.sharedNote),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `sharedTransactions/${tx.id}`);
      }
    },
    [isCloudMode, uid]
  );

  // Explicit user-triggered sample data loader (local mode only for clean quota safety)
  const loadSampleData = useCallback(() => {
    if (isCloudMode) {
      throw new Error('تحميل البيانات التجريبية متاح في الوضع المحلي فقط.');
    }
    const sample = buildSampleLocalData('local_owner');
    setLocalState((prev) => ({
      ...prev,
      counterparties: sample.counterparties,
      transactions: sample.transactions,
      obligations: sample.obligations,
      products: sample.products,
      payments: sample.payments,
    }));
  }, [isCloudMode]);

  const clearLocalData = useCallback(() => {
    if (isCloudMode) return;
    setLocalState(defaultLocalState());
  }, [isCloudMode]);

  return {
    authReady,
    user,
    authLoading,
    syncError,
    clearSyncError: () => setSyncError(null),
    hasPendingWrites,
    isCloudMode,
    profile,
    myEntities,
    directory: cloudDirectory,
    directoryLoading,
    refreshDirectory,
    counterparties,
    transactions,
    obligations,
    products,
    payments,
    sharedTransactions,
    signIn,
    signOut,
    updateProfile,
    upsertPublicEntity,
    addCounterparty,
    deleteCounterparty,
    addTransaction,
    recordTransactionPayment,
    deleteTransaction,
    addObligation,
    recordObligationPayment,
    deleteObligation,
    addProduct,
    adjustProductStock,
    deleteProduct,
    sendSharedTransaction,
    respondSharedTransaction,
    loadSampleData,
    clearLocalData,
  };
}
