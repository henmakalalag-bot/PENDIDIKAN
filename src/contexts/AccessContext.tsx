import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  FREE_COMMAND_LIMIT,
  MAX_ADMIN_NOTE_LEN,
  MAX_DISPLAY_NAME_LEN,
  MAX_EMAIL_LEN,
  OWNER_EMAIL,
} from '../constants/payment';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../lib/firebase';
import {
  canExecuteCommand,
  createSafeDocId,
  getRemainingCommands,
  hasUnlimitedAccess,
  validatePaymentSubmission,
  type AccessStatus,
  type PaymentMethod,
  type PaymentRequestStatus,
  type PaymentSubmissionInput,
} from '../utils/accessLogic';

export interface UserAccountRecord {
  uid: string;
  email: string;
  displayName: string;
  commandsUsed: number;
  accessStatus: AccessStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  confirmedAt?: Timestamp | null;
  confirmedBy?: string;
}

export interface PaymentRequestRecord {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  amountIdr: number;
  method: PaymentMethod;
  senderName: string;
  senderRef: string;
  note?: string;
  status: PaymentRequestStatus;
  adminNote?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  reviewedAt?: Timestamp | null;
  reviewedBy?: string;
}

interface AccessContextValue {
  authReady: boolean;
  user: User | null;
  isOwner: boolean;
  account: UserAccountRecord | null;
  accessStatus: AccessStatus;
  commandsUsed: number;
  remainingCommands: number;
  hasFullAccess: boolean;
  myRequests: PaymentRequestRecord[];
  ownerRequests: PaymentRequestRecord[];
  ownerUsers: UserAccountRecord[];
  pendingOwnerCount: number;
  authBusy: boolean;
  authError: string | null;
  paymentModalOpen: boolean;
  paymentModalReason: string | null;
  lastCommandNotice: string | null;
  openPaymentModal: (reason?: string) => void;
  closePaymentModal: () => void;
  clearCommandNotice: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  consumeCommand: (actionLabel: string) => Promise<boolean>;
  submitPaymentRequest: (input: PaymentSubmissionInput) => Promise<{ ok: true } | { ok: false; error: string }>;
  reviewPaymentRequest: (
    request: PaymentRequestRecord,
    decision: 'confirmed' | 'rejected',
    adminNote?: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
}

const GUEST_STORAGE_KEY = 'hm_guest_commands_v1';

const AccessContext = createContext<AccessContextValue | null>(null);

function readGuestCount(): number {
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Math.min(FREE_COMMAND_LIMIT, Math.floor(num));
  } catch {
    return 0;
  }
}

function writeGuestCount(value: number): void {
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, String(Math.min(FREE_COMMAND_LIMIT, Math.max(0, Math.floor(value)))));
  } catch {
    // Ignore storage quota errors
  }
}

function getTimestampMillis(ts?: Timestamp | null): number {
  if (!ts || typeof ts.toMillis !== 'function') return 0;
  return ts.toMillis();
}

export const AccessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccountRecord | null>(null);
  const [guestUsed, setGuestUsed] = useState<number>(() => readGuestCount());
  const [myRequests, setMyRequests] = useState<PaymentRequestRecord[]>([]);
  const [ownerRequests, setOwnerRequests] = useState<PaymentRequestRecord[]>([]);
  const [ownerUsers, setOwnerUsers] = useState<UserAccountRecord[]>([]);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentModalReason, setPaymentModalReason] = useState<string | null>(null);
  const [lastCommandNotice, setLastCommandNotice] = useState<string | null>(null);

  const isOwner = Boolean(user?.emailVerified && user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase());
  const uid = user?.uid ?? null;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (nextUser && nextUser.emailVerified && nextUser.email) {
        const userRef = doc(db, 'users', nextUser.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            const safeName = (nextUser.displayName?.trim() || nextUser.email.split('@')[0] || 'Pengguna').slice(
              0,
              MAX_DISPLAY_NAME_LEN,
            );
            await setDoc(userRef, {
              uid: nextUser.uid,
              email: nextUser.email.slice(0, MAX_EMAIL_LEN),
              displayName: safeName,
              commandsUsed: 0,
              accessStatus: 'trial',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.error('Failed ensuring user profile:', err);
        }
      } else {
        setAccount(null);
        setMyRequests([]);
        setOwnerRequests([]);
        setOwnerUsers([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Listen to signed-in user's own account record
  useEffect(() => {
    if (!authReady || !uid || !user?.emailVerified) return;
    const userPath = `users/${uid}`;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Omit<UserAccountRecord, 'uid'> & { uid?: string };
          setAccount({
            uid: snap.id,
            email: data.email || user.email || '',
            displayName: data.displayName || user.displayName || '',
            commandsUsed: Number(data.commandsUsed) || 0,
            accessStatus: data.accessStatus || 'trial',
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
            confirmedAt: data.confirmedAt ?? null,
            confirmedBy: data.confirmedBy,
          });
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, userPath);
      },
    );
    return unsub;
  }, [authReady, uid, user?.emailVerified, user?.email, user?.displayName]);

  // Listen to signed-in user's own payment requests (client-sorted to avoid composite index dependency)
  useEffect(() => {
    if (!authReady || !uid || !user?.emailVerified) return;
    const colPath = 'paymentRequests';
    const q = query(collection(db, colPath), where('userId', '==', uid), limit(15));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRequestRecord, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setMyRequests(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, colPath);
      },
    );
    return unsub;
  }, [authReady, uid, user?.emailVerified]);

  // Owner-only live feed of payment notifications & customer accounts
  useEffect(() => {
    if (!authReady || !uid || !isOwner) return;
    const payPath = 'paymentRequests';
    const usersPath = 'users';

    const payQuery = query(collection(db, payPath), orderBy('createdAt', 'desc'), limit(50));
    const unsubPay = onSnapshot(
      payQuery,
      (snap) => {
        setOwnerRequests(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRequestRecord, 'id'>) })));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, payPath);
      },
    );

    const usersQuery = query(collection(db, usersPath), limit(50));
    const unsubUsers = onSnapshot(
      usersQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ uid: d.id, ...(d.data() as Omit<UserAccountRecord, 'uid'>) }))
          .sort((a, b) => getTimestampMillis(b.updatedAt) - getTimestampMillis(a.updatedAt));
        setOwnerUsers(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, usersPath);
      },
    );

    return () => {
      unsubPay();
      unsubUsers();
    };
  }, [authReady, uid, isOwner]);

  const accessStatus: AccessStatus = user ? (account?.accessStatus ?? 'trial') : 'trial';
  const commandsUsed = user ? Math.max(account?.commandsUsed ?? 0, 0) : guestUsed;
  const hasFullAccess = hasUnlimitedAccess(accessStatus, isOwner);
  const remainingCommands = getRemainingCommands(commandsUsed, accessStatus, isOwner, FREE_COMMAND_LIMIT);
  const pendingOwnerCount = useMemo(
    () => ownerRequests.filter((r) => r.status === 'pending').length,
    [ownerRequests],
  );

  const openPaymentModal = useCallback((reason?: string) => {
    setPaymentModalReason(reason ?? null);
    setPaymentModalOpen(true);
  }, []);

  const closePaymentModal = useCallback(() => {
    setPaymentModalOpen(false);
    setPaymentModalReason(null);
  }, []);

  const clearCommandNotice = useCallback(() => setLastCommandNotice(null), []);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (!/popup-closed-by-user/i.test(msg)) {
        setAuthError('Gagal masuk dengan akun Google. Pastikan jendela pop-up tidak diblokir lalu coba lagi.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutAccount = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setLastCommandNotice(null);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const consumeCommand = useCallback(
    async (actionLabel: string): Promise<boolean> => {
      if (hasUnlimitedAccess(accessStatus, isOwner)) {
        return true;
      }

      if (!canExecuteCommand(commandsUsed, accessStatus, isOwner, FREE_COMMAND_LIMIT)) {
        const message =
          accessStatus === 'pending'
            ? `Kuota uji coba 3 perintah sudah habis saat menjalankan "${actionLabel}". Notifikasi pembayaran Anda sedang menunggu konfirmasi owner.`
            : `Kuota gratis 3 perintah telah habis. Transfer Rp 20.000 melalui DANA 085248415160 atau scan QRIS untuk membuka akses penuh.`;
        openPaymentModal(message);
        return false;
      }

      const nextCount = commandsUsed + 1;
      const nextRemaining = Math.max(0, FREE_COMMAND_LIMIT - nextCount);

      if (user && user.emailVerified) {
        const userRef = doc(db, 'users', user.uid);
        try {
          await setDoc(
            userRef,
            {
              commandsUsed: increment(1),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      } else {
        setGuestUsed(nextCount);
        writeGuestCount(nextCount);
      }

      setLastCommandNotice(
        nextRemaining > 0
          ? `Perintah "${actionLabel}" dijalankan (${nextCount}/${FREE_COMMAND_LIMIT} kuota uji coba terpakai · sisa ${nextRemaining}).`
          : `Perintah ke-3 selesai dijalankan. Untuk perintah berikutnya, selesaikan pembayaran Rp 20.000 dan konfirmasi owner.`,
      );
      return true;
    },
    [accessStatus, commandsUsed, isOwner, openPaymentModal, user],
  );

  const submitPaymentRequest = useCallback(
    async (input: PaymentSubmissionInput): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!user || !user.emailVerified || !user.email) {
        return {
          ok: false,
          error: 'Masuk dengan akun Google terlebih dahulu agar status akses penuh dapat terhubung ke akun Anda.',
        };
      }

      const validated = validatePaymentSubmission(input);
      if (!validated.ok) return validated;

      if (accessStatus === 'active') {
        return { ok: false, error: 'Akun Anda sudah memiliki akses penuh aktif.' };
      }

      const requestId = createSafeDocId('pay', `${user.uid.slice(0, 12)}_${Date.now()}`);
      const safeUserName = (user.displayName?.trim() || validated.value.senderName).slice(0, MAX_DISPLAY_NAME_LEN);
      const batch = writeBatch(db);

      const reqRef = doc(db, 'paymentRequests', requestId);
      batch.set(reqRef, {
        userId: user.uid,
        userEmail: user.email.slice(0, MAX_EMAIL_LEN),
        userName: safeUserName,
        amountIdr: validated.value.amountIdr,
        method: validated.value.method,
        senderName: validated.value.senderName,
        senderRef: validated.value.senderRef,
        ...(validated.value.note ? { note: validated.value.note } : {}),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (accessStatus === 'trial' || accessStatus === 'rejected') {
        batch.update(doc(db, 'users', user.uid), {
          accessStatus: 'pending',
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `paymentRequests/${requestId}`);
      }
    },
    [accessStatus, user],
  );

  const reviewPaymentRequest = useCallback(
    async (
      request: PaymentRequestRecord,
      decision: 'confirmed' | 'rejected',
      adminNote?: string,
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!isOwner || !user?.email) {
        return { ok: false, error: 'Hanya owner aplikasi yang dapat mengonfirmasi pembayaran.' };
      }

      const cleanNote = (adminNote ?? '').trim().slice(0, MAX_ADMIN_NOTE_LEN);
      const batch = writeBatch(db);

      batch.update(doc(db, 'paymentRequests', request.id), {
        status: decision,
        ...(cleanNote ? { adminNote: cleanNote } : {}),
        reviewedAt: serverTimestamp(),
        reviewedBy: user.email,
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'users', request.userId), {
        accessStatus: decision === 'confirmed' ? 'active' : 'rejected',
        confirmedAt: serverTimestamp(),
        confirmedBy: user.email,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `paymentRequests/${request.id}`);
      }
    },
    [isOwner, user?.email],
  );

  const value = useMemo<AccessContextValue>(
    () => ({
      authReady,
      user,
      isOwner,
      account,
      accessStatus,
      commandsUsed,
      remainingCommands,
      hasFullAccess,
      myRequests,
      ownerRequests,
      ownerUsers,
      pendingOwnerCount,
      authBusy,
      authError,
      paymentModalOpen,
      paymentModalReason,
      lastCommandNotice,
      openPaymentModal,
      closePaymentModal,
      clearCommandNotice,
      signInWithGoogle,
      signOutAccount,
      consumeCommand,
      submitPaymentRequest,
      reviewPaymentRequest,
    }),
    [
      authReady,
      user,
      isOwner,
      account,
      accessStatus,
      commandsUsed,
      remainingCommands,
      hasFullAccess,
      myRequests,
      ownerRequests,
      ownerUsers,
      pendingOwnerCount,
      authBusy,
      authError,
      paymentModalOpen,
      paymentModalReason,
      lastCommandNotice,
      openPaymentModal,
      closePaymentModal,
      clearCommandNotice,
      signInWithGoogle,
      signOutAccount,
      consumeCommand,
      submitPaymentRequest,
      reviewPaymentRequest,
    ],
  );

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
};

export function useAccess(): AccessContextValue {
  const ctx = useContext(AccessContext);
  if (!ctx) throw new Error('useAccess harus digunakan di dalam AccessProvider.');
  return ctx;
}
