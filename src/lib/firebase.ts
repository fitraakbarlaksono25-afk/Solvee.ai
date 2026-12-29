import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AdminMemberRecord,
  AiDiscussResponse,
  AiRegisterAgentPayload,
  AppSettingsData,
  AssetClassFilter,
  BillingInvoice,
  BillingOrderRecord,
  BotCloseReason,
  BotDirectionBias,
  BotExecutionStatus,
  BotStateRecord,
  BotTradeRecord,
  CommunityAvatarTone,
  CommunityBadgeTier,
  CommunityCategory,
  CommunityComment,
  CommunityProfile,
  CommunityThread,
  CompetitionAssetClass,
  CompetitionEntryDoc,
  CustomPageCategory,
  CustomPageItem,
  CustomPageStatus,
  CustomAiSkill,
  DemoAccountWallet,
  DemoCloseReason,
  DemoPosition,
  DiscussionMessage,
  DiscussionRoomId,
  KnowledgeCategory,
  KnowledgeEntry,
  LiveTradingApplicationRecord,
  LiveTradingApplicationStatus,
  LiveTradingIdType,
  MarketSubmissionRecord,
  MarketSubmissionStatus,
  MarketSubmissionType,
  PaymentMethodConfig,
  PaymentMethodType,
  PublishedTechnicalStrategy,
  SavedTradePlan,
  SavedTradeStatus,
  ThreadBias,
  TopupRequestRecord,
  TopupStatus,
  TradeSide,
  UserProfileData,
} from '../types/trading';
import type {
  SavedBusinessAnalysis,
  BusinessAnalysisInput,
  ProductMarginItem,
  AnalysisVerdict,
} from '../utils/businessAnalysis';
import { BULLSCOPE_KNOWLEDGE_SEED } from '../data/bullscopeKnowledgeSeed';
import { avatarToneFromHandle, computeCommunityBadgeTier } from '../utils/communityBadges';

export const PRIMARY_ADMIN_EMAIL = 'fitraakbarlaksono25@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function getCurrentUserAuthHeaders(): Promise<Record<string, string>> {
  const current = auth.currentUser;
  if (!current) return {};
  try {
    const token = await current.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export const FREE_DAILY_REFRESH_LIMIT = 10;

export async function getOrCreateUserProfile(user: User): Promise<UserProfileData> {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const today = getTodayDateStr();

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const rawDate = String(data.dailyScanDate || today);
      const effectiveCount = rawDate === today ? Number(data.dailyScanCount || 0) : 0;
      const rawRefreshDate = String(data.dailyRefreshDate || today);
      const effectiveRefreshCount = rawRefreshDate === today ? Number(data.dailyRefreshCount || 0) : 0;
      const rawChatDate = String(data.dailyChatDate || today);
      const effectiveChatCount = rawChatDate === today ? Number(data.dailyChatCount || 0) : 0;
      const proExpiresAt = typeof data.proExpiresAt === 'string' ? data.proExpiresAt : undefined;
      const isProValid =
        data.planTier === 'pro' &&
        (!proExpiresAt || new Date(proExpiresAt).getTime() > Date.now());

      return {
        uid: user.uid,
        email: String(data.email || user.email || ''),
        displayName: String(data.displayName || user.displayName || 'Trader'),
        planTier: isProValid ? 'pro' : 'free',
        dailyScanDate: today,
        dailyScanCount: effectiveCount,
        dailyRefreshDate: today,
        dailyRefreshCount: effectiveRefreshCount,
        dailyChatDate: today,
        dailyChatCount: effectiveChatCount,
        customChatLimit: typeof data.customChatLimit === 'number' ? data.customChatLimit : undefined,
        customScanLimit: typeof data.customScanLimit === 'number' ? data.customScanLimit : undefined,
        isChatBlocked: Boolean(data.isChatBlocked),
        proReceipt: typeof data.proReceipt === 'string' ? data.proReceipt : undefined,
        proExpiresAt,
        paymentRef: typeof data.paymentRef === 'string' ? data.paymentRef : undefined,
      };
    }

    const safeName = (user.displayName || user.email?.split('@')[0] || 'Trader').slice(0, 100);
    const safeEmail = (user.email || 'user@example.com').slice(0, 160);

    await setDoc(ref, {
      uid: user.uid,
      email: safeEmail,
      displayName: safeName,
      planTier: 'free',
      dailyScanDate: today,
      dailyScanCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      email: safeEmail,
      displayName: safeName,
      planTier: 'free',
      dailyScanDate: today,
      dailyScanCount: 0,
      dailyRefreshDate: today,
      dailyRefreshCount: 0,
      dailyChatDate: today,
      dailyChatCount: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export async function incrementUserDailyScan(
  userId: string,
  profile: UserProfileData,
): Promise<UserProfileData> {
  const userPath = `users/${userId}`;
  const ref = doc(db, 'users', userId);
  const today = getTodayDateStr();
  const nextCount = profile.dailyScanDate === today ? profile.dailyScanCount + 1 : 1;

  try {
    await updateDoc(ref, {
      dailyScanDate: today,
      dailyScanCount: nextCount,
      updatedAt: serverTimestamp(),
    });
    return {
      ...profile,
      dailyScanDate: today,
      dailyScanCount: nextCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function incrementUserDailyRefresh(
  userId: string,
  profile: UserProfileData,
): Promise<UserProfileData> {
  const userPath = `users/${userId}`;
  const ref = doc(db, 'users', userId);
  const today = getTodayDateStr();
  const currentCount = profile.dailyRefreshCount ?? 0;
  const nextCount = profile.dailyRefreshDate === today ? currentCount + 1 : 1;

  try {
    await updateDoc(ref, {
      dailyRefreshDate: today,
      dailyRefreshCount: nextCount,
      updatedAt: serverTimestamp(),
    });
    return {
      ...profile,
      dailyRefreshDate: today,
      dailyRefreshCount: nextCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function incrementUserDailyChat(
  userId: string,
  profile: UserProfileData,
): Promise<UserProfileData> {
  const userPath = `users/${userId}`;
  const ref = doc(db, 'users', userId);
  const today = getTodayDateStr();
  const currentCount = profile.dailyChatCount ?? 0;
  const nextCount = profile.dailyChatDate === today ? currentCount + 1 : 1;

  try {
    await updateDoc(ref, {
      dailyChatDate: today,
      dailyChatCount: nextCount,
      updatedAt: serverTimestamp(),
    });
    return {
      ...profile,
      dailyChatDate: today,
      dailyChatCount: nextCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function activateUserProTier(
  userId: string,
  profile: UserProfileData,
  details: {
    proReceipt: string;
    proExpiresAt: string;
    paymentRef: string;
    amountIdr: number;
    paymentMethod: string;
  },
): Promise<UserProfileData> {
  const userPath = `users/${userId}`;
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`.replace(/[^a-zA-Z0-9_-]/g, '');
  const invoiceId = `INV_${suffix}`;
  const orderId = `ORD_${suffix}`;
  const batch = writeBatch(db);

  try {
    batch.update(doc(db, 'users', userId), {
      planTier: 'pro',
      proReceipt: details.proReceipt,
      proExpiresAt: details.proExpiresAt,
      paymentRef: details.paymentRef,
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', userId, 'invoices', invoiceId), {
      id: invoiceId,
      userId,
      planTier: 'pro',
      amountIdr: Math.round(details.amountIdr),
      paymentMethod: details.paymentMethod.slice(0, 40),
      paymentRef: details.paymentRef,
      status: 'paid',
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'billingOrders', orderId), {
      id: orderId,
      userId,
      userEmail: (profile.email || 'user@example.com').slice(0, 160),
      userDisplayName: (profile.displayName || 'Trader').slice(0, 100),
      planTier: 'pro',
      amountIdr: Math.round(details.amountIdr),
      paymentMethod: details.paymentMethod.slice(0, 40),
      paymentRef: details.paymentRef,
      status: 'paid',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      ...profile,
      planTier: 'pro',
      proReceipt: details.proReceipt,
      proExpiresAt: details.proExpiresAt,
      paymentRef: details.paymentRef,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function listUserSavedPlans(userId: string): Promise<SavedTradePlan[]> {
  const path = `users/${userId}/savedPlans`;
  try {
    const q = query(
      collection(db, 'users', userId, 'savedPlans'),
      where('userId', '==', userId),
      limit(50),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      const createdTs = data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : new Date().toISOString();
      const inferredSide =
        data.params && Number(data.params.takeProfitPrice) < Number(data.params.entryPrice)
          ? 'SHORT'
          : 'LONG';
      return {
        id: String(data.id || d.id),
        createdAt: createdTs,
        status: (data.status || 'Menunggu Entry') as SavedTradeStatus,
        patternName: String(data.patternName || 'Setup Bullish'),
        params: {
          ...data.params,
          side: inferredSide,
        },
        metrics: data.metrics,
      } as SavedTradePlan;
    });

    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserTradePlan(
  userId: string,
  plan: SavedTradePlan,
): Promise<SavedTradePlan> {
  const safeId = plan.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/savedPlans/${safeId}`;

  const sanitizedParams = {
    symbol: String(plan.params.symbol).slice(0, 32),
    assetName: String(plan.params.assetName).slice(0, 80),
    timeframe: String(plan.params.timeframe).slice(0, 16),
    currency: plan.params.currency,
    capital: Number(plan.params.capital),
    leverage: Number(plan.params.leverage),
    marginMode: plan.params.marginMode,
    riskPercent: Number(plan.params.riskPercent),
    targetRatio: Number(plan.params.targetRatio),
    calcMode: plan.params.calcMode,
    entryPrice: Number(plan.params.entryPrice),
    takeProfitPrice: Number(plan.params.takeProfitPrice),
    stopLossPrice: Number(plan.params.stopLossPrice),
    feePercent: Number(plan.params.feePercent),
    useRiskAdjustedSizing: Boolean(plan.params.useRiskAdjustedSizing),
  };

  const sanitizedMetrics = {
    positionValue: Number(plan.metrics.positionValue),
    marginUsed: Number(plan.metrics.marginUsed),
    freeMargin: Number(plan.metrics.freeMargin),
    quantity: Number(plan.metrics.quantity),
    stopDistancePercent: Number(plan.metrics.stopDistancePercent),
    takeProfitDistancePercent: Number(plan.metrics.takeProfitDistancePercent),
    actualRatio: Number(plan.metrics.actualRatio),
    grossProfit: Number(plan.metrics.grossProfit),
    grossLoss: Number(plan.metrics.grossLoss),
    totalFeesAtTp: Number(plan.metrics.totalFeesAtTp),
    totalFeesAtSl: Number(plan.metrics.totalFeesAtSl),
    netProfit: Number(plan.metrics.netProfit),
    netLoss: Number(plan.metrics.netLoss),
    roeProfitPercent: Number(plan.metrics.roeProfitPercent),
    roeLossPercent: Number(plan.metrics.roeLossPercent),
    liquidationPrice:
      plan.metrics.liquidationPrice === null ? null : Number(plan.metrics.liquidationPrice),
    breakEvenPrice: Number(plan.metrics.breakEvenPrice),
    isLiquidationBeforeSl: Boolean(plan.metrics.isLiquidationBeforeSl),
    isValidSetup: Boolean(plan.metrics.isValidSetup),
    validationMessage: plan.metrics.validationMessage
      ? String(plan.metrics.validationMessage).slice(0, 300)
      : null,
  };

  try {
    await setDoc(doc(db, 'users', userId, 'savedPlans', safeId), {
      id: safeId,
      userId,
      status: plan.status,
      patternName: String(plan.patternName || 'Setup Bullish').slice(0, 120),
      params: sanitizedParams,
      metrics: sanitizedMetrics,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...plan,
      id: safeId,
      params: {
        ...sanitizedParams,
        side: plan.params.side || (sanitizedParams.takeProfitPrice < sanitizedParams.entryPrice ? 'SHORT' : 'LONG'),
      },
      metrics: sanitizedMetrics,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserPlanStatus(
  userId: string,
  planId: string,
  status: SavedTradeStatus,
): Promise<void> {
  const path = `users/${userId}/savedPlans/${planId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'savedPlans', planId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserTradePlan(userId: string, planId: string): Promise<void> {
  const path = `users/${userId}/savedPlans/${planId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'savedPlans', planId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listUserBusinessAnalyses(userId: string): Promise<SavedBusinessAnalysis[]> {
  const path = `users/${userId}/businessAnalyses`;
  try {
    const q = query(
      collection(db, 'users', userId, 'businessAnalyses'),
      where('userId', '==', userId),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const savedAt = data.savedAt instanceof Timestamp ? data.savedAt.toDate().toISOString() : (data.savedAt || new Date().toISOString());
      const updatedAt = data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : (data.updatedAt || savedAt);
      return {
        id: String(data.id || d.id),
        userId: String(data.userId || userId),
        savedAt,
        updatedAt,
        input: data.input,
        products: Array.isArray(data.products) ? data.products : [],
        completedActionIds: Array.isArray(data.completedActionIds) ? data.completedActionIds : [],
        summary: data.summary,
      } as SavedBusinessAnalysis;
    }).sort((a, b) => new Date(b.updatedAt || b.savedAt).getTime() - new Date(a.updatedAt || a.savedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserBusinessAnalysis(
  userId: string,
  record: {
    id?: string;
    input: BusinessAnalysisInput;
    products: ProductMarginItem[];
    completedActionIds: string[];
    summary: {
      netRevenue: number;
      operatingProfit: number;
      cashAfterDebt: number;
      operatingMarginPct: number;
      verdict: AnalysisVerdict;
      verdictTitle: string;
    };
  },
): Promise<SavedBusinessAnalysis> {
  const isUpdate = Boolean(record.id && /^[a-zA-Z0-9_-]{1,128}$/.test(record.id));
  const safeId = isUpdate
    ? String(record.id)
    : `biz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${userId}/businessAnalyses/${safeId}`;
  const nowIso = new Date().toISOString();

  const num = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const validSectors = ['fnb', 'retail', 'services', 'digital', 'manufacturing', 'general'] as const;
  const safeSector = validSectors.includes(record.input.sector) ? record.input.sector : 'general';
  const safeCurrency = record.input.currency === 'USD' ? 'USD' : 'IDR';
  const sanitizedInput: BusinessAnalysisInput = {
    businessName: String(record.input.businessName || 'Usaha Tanpa Nama').trim().slice(0, 120) || 'Usaha Tanpa Nama',
    sector: safeSector,
    periodLabel: String(record.input.periodLabel || '').trim().slice(0, 60),
    currency: safeCurrency,
    employeesCount: Math.max(0, Math.min(1000000, num(record.input.employeesCount))),
    monthlyRevenue: Math.max(0, num(record.input.monthlyRevenue)),
    otherIncome: Math.max(0, num(record.input.otherIncome)),
    returnsAndDiscounts: Math.max(0, num(record.input.returnsAndDiscounts)),
    transactionsPerMonth: Math.max(0, num(record.input.transactionsPerMonth)),
    repeatCustomerRatePct: Math.max(0, Math.min(100, num(record.input.repeatCustomerRatePct))),
    cogs: Math.max(0, num(record.input.cogs)),
    variableMarketing: Math.max(0, num(record.input.variableMarketing)),
    packagingAndDelivery: Math.max(0, num(record.input.packagingAndDelivery)),
    payroll: Math.max(0, num(record.input.payroll)),
    rentAndUtilities: Math.max(0, num(record.input.rentAndUtilities)),
    fixedMarketing: Math.max(0, num(record.input.fixedMarketing)),
    adminAndOther: Math.max(0, num(record.input.adminAndOther)),
    cashOnHand: num(record.input.cashOnHand),
    initialInvestment: Math.max(0, num(record.input.initialInvestment)),
    monthlyDebtPayment: Math.max(0, num(record.input.monthlyDebtPayment)),
    totalDebt: Math.max(0, num(record.input.totalDebt)),
    receivables: Math.max(0, num(record.input.receivables)),
    payables: Math.max(0, num(record.input.payables)),
    inventoryValue: Math.max(0, num(record.input.inventoryValue)),
  };

  const sanitizedProducts: ProductMarginItem[] = (Array.isArray(record.products) ? record.products : [])
    .slice(0, 50)
    .map((p, idx) => ({
      id: String(p.id || `prod_${idx}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || `prod_${idx}`,
      name: String(p.name || 'Produk').trim().slice(0, 120) || 'Produk',
      unitCost: Math.max(0, num(p.unitCost)),
      sellingPrice: Math.max(0, num(p.sellingPrice)),
      monthlyUnits: Math.max(0, num(p.monthlyUnits)),
      marketplaceFeePct: Math.max(0, Math.min(100, num(p.marketplaceFeePct))),
      promoDiscountPct: Math.max(0, Math.min(100, num(p.promoDiscountPct))),
    }));

  const sanitizedCompletedActionIds = (Array.isArray(record.completedActionIds) ? record.completedActionIds : [])
    .map((id) => String(id).trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 50);

  const validVerdicts: AnalysisVerdict[] = [
    'untung_sehat',
    'untung_tipis',
    'impas',
    'rugi_operasional',
    'rugi_kritis',
  ];
  const sanitizedSummary = {
    netRevenue: num(record.summary?.netRevenue),
    operatingProfit: num(record.summary?.operatingProfit),
    cashAfterDebt: num(record.summary?.cashAfterDebt),
    operatingMarginPct: num(record.summary?.operatingMarginPct),
    verdict: validVerdicts.includes(record.summary?.verdict) ? record.summary.verdict : 'impas',
    verdictTitle: String(record.summary?.verdictTitle || 'Hasil Analisa').trim().slice(0, 120) || 'Hasil Analisa',
  };

  const docRef = doc(db, 'users', userId, 'businessAnalyses', safeId);
  try {
    if (isUpdate) {
      const existing = await getDoc(docRef);
      if (existing.exists()) {
        await updateDoc(docRef, {
          input: sanitizedInput,
          products: sanitizedProducts,
          completedActionIds: sanitizedCompletedActionIds,
          summary: sanitizedSummary,
          updatedAt: serverTimestamp(),
        });
        const existingData = existing.data();
        const savedAtIso = existingData.savedAt instanceof Timestamp
          ? existingData.savedAt.toDate().toISOString()
          : nowIso;
        return {
          id: safeId,
          userId,
          savedAt: savedAtIso,
          updatedAt: nowIso,
          input: sanitizedInput,
          products: sanitizedProducts,
          completedActionIds: sanitizedCompletedActionIds,
          summary: sanitizedSummary,
        };
      }
    }

    await setDoc(docRef, {
      id: safeId,
      userId,
      savedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      input: sanitizedInput,
      products: sanitizedProducts,
      completedActionIds: sanitizedCompletedActionIds,
      summary: sanitizedSummary,
    });

    return {
      id: safeId,
      userId,
      savedAt: nowIso,
      updatedAt: nowIso,
      input: sanitizedInput,
      products: sanitizedProducts,
      completedActionIds: sanitizedCompletedActionIds,
      summary: sanitizedSummary,
    };
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteUserBusinessAnalysis(userId: string, id: string): Promise<void> {
  const path = `users/${userId}/businessAnalyses/${id}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'businessAnalyses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function checkIsUserAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function adminListUsers(): Promise<UserProfileData[]> {
  const path = 'users';
  const today = getTodayDateStr();
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawDate = String(data.dailyScanDate || today);
      const effectiveCount = rawDate === today ? Number(data.dailyScanCount || 0) : 0;
      const rawChatDate = String(data.dailyChatDate || today);
      const effectiveChatCount = rawChatDate === today ? Number(data.dailyChatCount || 0) : 0;
      const proExpiresAt = typeof data.proExpiresAt === 'string' ? data.proExpiresAt : undefined;
      return {
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        displayName: String(data.displayName || 'Trader'),
        planTier: data.planTier === 'pro' ? 'pro' : 'free',
        dailyScanDate: rawDate,
        dailyScanCount: effectiveCount,
        dailyChatDate: rawChatDate,
        dailyChatCount: effectiveChatCount,
        customChatLimit: typeof data.customChatLimit === 'number' ? data.customChatLimit : undefined,
        customScanLimit: typeof data.customScanLimit === 'number' ? data.customScanLimit : undefined,
        isChatBlocked: Boolean(data.isChatBlocked),
        proReceipt: typeof data.proReceipt === 'string' ? data.proReceipt : undefined,
        proExpiresAt,
        paymentRef: typeof data.paymentRef === 'string' ? data.paymentRef : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateUserAccount(
  targetUid: string,
  updates: {
    planTier?: 'free' | 'pro';
    dailyScanCount?: number;
    dailyScanDate?: string;
    dailyChatCount?: number;
    dailyChatDate?: string;
    customChatLimit?: number;
    customScanLimit?: number;
    isChatBlocked?: boolean;
    proReceipt?: string;
    proExpiresAt?: string;
    paymentRef?: string;
    displayName?: string;
  },
): Promise<void> {
  const path = `users/${targetUid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.planTier) payload.planTier = updates.planTier;
  if (typeof updates.dailyScanCount === 'number') {
    payload.dailyScanCount = Math.max(0, Math.floor(updates.dailyScanCount));
  }
  if (updates.dailyScanDate) payload.dailyScanDate = updates.dailyScanDate;
  if (typeof updates.dailyChatCount === 'number') {
    payload.dailyChatCount = Math.max(0, Math.floor(updates.dailyChatCount));
  }
  if (updates.dailyChatDate) payload.dailyChatDate = updates.dailyChatDate;
  if (typeof updates.customChatLimit === 'number') {
    payload.customChatLimit = Math.max(0, Math.floor(updates.customChatLimit));
  }
  if (typeof updates.customScanLimit === 'number') {
    payload.customScanLimit = Math.max(0, Math.floor(updates.customScanLimit));
  }
  if (typeof updates.isChatBlocked === 'boolean') {
    payload.isChatBlocked = updates.isChatBlocked;
  }
  if (updates.proReceipt) payload.proReceipt = updates.proReceipt;
  if (updates.proExpiresAt) payload.proExpiresAt = updates.proExpiresAt;
  if (updates.paymentRef) payload.paymentRef = updates.paymentRef;
  if (updates.displayName) payload.displayName = updates.displayName.slice(0, 100);

  try {
    await updateDoc(doc(db, 'users', targetUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminListBillingOrders(): Promise<BillingOrderRecord[]> {
  const path = 'billingOrders';
  try {
    const q = query(collection(db, 'billingOrders'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const createdTs =
          data.createdAt instanceof Timestamp
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString();
        return {
          id: String(data.id || d.id),
          userId: String(data.userId || ''),
          userEmail: String(data.userEmail || ''),
          userDisplayName: String(data.userDisplayName || 'Trader'),
          planTier: 'pro' as const,
          amountIdr: Number(data.amountIdr || 0),
          paymentMethod: String(data.paymentMethod || ''),
          paymentRef: String(data.paymentRef || ''),
          status: 'paid' as const,
          createdAt: createdTs,
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function sanitizeQrImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 300);
  if (!trimmed) return '';
  if (/^\/api\/payments\/qris\/qris_[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(trimmed)) {
    return trimmed;
  }
  if (/^https:\/\/.+/.test(trimmed)) {
    return trimmed;
  }
  return '';
}

function mapPaymentMethodDoc(id: string, data: Record<string, unknown>): PaymentMethodConfig {
  const qrImageUrl = sanitizeQrImageUrl(data.qrImageUrl);
  return {
    id: String(data.id || id),
    name: String(data.name || ''),
    code: String(data.code || ''),
    type: (data.type as PaymentMethodType) || 'qris',
    accountNumber: String(data.accountNumber || ''),
    accountHolder: String(data.accountHolder || ''),
    instructions: String(data.instructions || ''),
    qrImageUrl: qrImageUrl || undefined,
    isActive: Boolean(data.isActive),
    sortOrder: Number(data.sortOrder ?? 0),
    createdAt:
      data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : undefined,
    updatedAt:
      data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : undefined,
  };
}

export const DEFAULT_MIDTRANS_STRIPE_PAYMENT_METHODS: PaymentMethodConfig[] = [
  {
    id: 'pm_midtrans',
    name: 'Midtrans (QRIS, VA, GoPay, OVO, Kartu)',
    code: 'MIDTRANS',
    type: 'card_gateway',
    accountNumber: 'Auto-Checkout Snap Gateway',
    accountHolder: 'Midtrans Payment Gateway',
    instructions:
      'Bayar instan melalui Midtrans Snap (QRIS, GoPay, OVO, DANA, ShopeePay, Virtual Account Bank, atau Kartu Kredit/Debit).',
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'pm_stripe',
    name: 'Stripe (Kartu Kredit / Debit)',
    code: 'STRIPE',
    type: 'card_gateway',
    accountNumber: 'Secure Stripe Checkout',
    accountHolder: 'Stripe Global Payments',
    instructions:
      'Bayar aman menggunakan kartu kredit atau debit Visa/Mastercard internasional melalui Stripe Checkout.',
    isActive: true,
    sortOrder: 2,
  },
];

export function isMidtransOrStripeMethod(pm: PaymentMethodConfig): boolean {
  const code = String(pm.code || '').toUpperCase();
  const name = String(pm.name || '').toUpperCase();
  const isMidtrans = code.includes('MIDTRANS') || name.includes('MIDTRANS');
  const isStripe = code.includes('STRIPE') || name.includes('STRIPE');
  return isMidtrans || isStripe;
}

export function filterMidtransOrStripeMethods(
  methods: PaymentMethodConfig[],
): PaymentMethodConfig[] {
  const result = methods.filter(isMidtransOrStripeMethod);

  const hasMidtrans = result.some(
    (m) =>
      String(m.code || '').toUpperCase().includes('MIDTRANS') ||
      String(m.name || '').toUpperCase().includes('MIDTRANS'),
  );
  const hasStripe = result.some(
    (m) =>
      String(m.code || '').toUpperCase().includes('STRIPE') ||
      String(m.name || '').toUpperCase().includes('STRIPE'),
  );

  if (!hasMidtrans) {
    result.unshift(DEFAULT_MIDTRANS_STRIPE_PAYMENT_METHODS[0]);
  }
  if (!hasStripe) {
    result.push(DEFAULT_MIDTRANS_STRIPE_PAYMENT_METHODS[1]);
  }

  return result.sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function listActivePaymentMethods(): Promise<PaymentMethodConfig[]> {
  const path = 'paymentMethods';
  try {
    const q = query(
      collection(db, 'paymentMethods'),
      where('isActive', '==', true),
      limit(25),
    );
    const snap = await getDocs(q);
    const allActive = snap.docs
      .map((d) => mapPaymentMethodDoc(d.id, d.data()))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return filterMidtransOrStripeMethods(allActive);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminListAllPaymentMethods(): Promise<PaymentMethodConfig[]> {
  const path = 'paymentMethods';
  try {
    const q = query(collection(db, 'paymentMethods'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPaymentMethodDoc(d.id, d.data()))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSavePaymentMethod(
  item: Omit<PaymentMethodConfig, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<PaymentMethodConfig> {
  const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `paymentMethods/${safeId}`;
  const cleanQrUrl = sanitizeQrImageUrl(item.qrImageUrl);
  const cleanPayload = {
    id: safeId,
    name: item.name.trim().slice(0, 80),
    code: item.code.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40),
    type: item.type,
    accountNumber: item.accountNumber.trim().slice(0, 80),
    accountHolder: item.accountHolder.trim().slice(0, 80),
    instructions: item.instructions.trim().slice(0, 400),
    qrImageUrl: cleanQrUrl,
    isActive: Boolean(item.isActive),
    sortOrder: Math.max(0, Math.min(1000, Math.floor(Number(item.sortOrder) || 0))),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'paymentMethods', safeId), {
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'paymentMethods', safeId), {
        name: cleanPayload.name,
        code: cleanPayload.code,
        type: cleanPayload.type,
        accountNumber: cleanPayload.accountNumber,
        accountHolder: cleanPayload.accountHolder,
        instructions: cleanPayload.instructions,
        qrImageUrl: cleanPayload.qrImageUrl,
        isActive: cleanPayload.isActive,
        sortOrder: cleanPayload.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...cleanPayload,
      qrImageUrl: cleanQrUrl || undefined,
    };
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeletePaymentMethod(methodId: string): Promise<void> {
  const path = `paymentMethods/${methodId}`;
  try {
    await deleteDoc(doc(db, 'paymentMethods', methodId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminSeedDefaultPaymentMethods(): Promise<PaymentMethodConfig[]> {
  const defaults: Array<Omit<PaymentMethodConfig, 'createdAt' | 'updatedAt'>> = [
    ...DEFAULT_MIDTRANS_STRIPE_PAYMENT_METHODS,
  ];

  const batch = writeBatch(db);
  try {
    for (const pm of defaults) {
      batch.set(doc(db, 'paymentMethods', pm.id), {
        ...pm,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return defaults;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'paymentMethods');
  }
}

function mapCustomPageDoc(id: string, data: Record<string, unknown>): CustomPageItem {
  return {
    id: String(data.id || id),
    slug: String(data.slug || id),
    title: String(data.title || 'Halaman'),
    subtitle: String(data.subtitle || ''),
    category: (data.category as CustomPageCategory) || 'Panduan',
    content: String(data.content || ''),
    status: (data.status as CustomPageStatus) || 'draft',
    showInNav: Boolean(data.showInNav),
    sortOrder: Number(data.sortOrder ?? 0),
    createdBy: String(data.createdBy || ''),
    createdAt:
      data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : undefined,
    updatedAt:
      data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : undefined,
  };
}

export async function listPublishedPages(): Promise<CustomPageItem[]> {
  const path = 'pages';
  try {
    const q = query(
      collection(db, 'pages'),
      where('status', '==', 'published'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCustomPageDoc(d.id, d.data()))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminListAllPages(): Promise<CustomPageItem[]> {
  const path = 'pages';
  try {
    const q = query(collection(db, 'pages'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCustomPageDoc(d.id, d.data()))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSavePage(
  item: Omit<CustomPageItem, 'createdAt' | 'updatedAt' | 'createdBy'>,
  isNew: boolean,
  adminUid: string,
): Promise<CustomPageItem> {
  const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeSlug = item.slug
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  const finalSlug = safeSlug.length >= 2 ? safeSlug : `halaman-${Date.now()}`;
  const path = `pages/${safeId}`;

  const cleanPayload = {
    id: safeId,
    slug: finalSlug,
    title: item.title.trim().slice(0, 120),
    subtitle: item.subtitle.trim().slice(0, 220),
    category: item.category,
    content: item.content.trim().slice(0, 15000),
    status: item.status,
    showInNav: Boolean(item.showInNav),
    sortOrder: Math.max(0, Math.min(1000, Math.floor(Number(item.sortOrder) || 0))),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'pages', safeId), {
        ...cleanPayload,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'pages', safeId), {
        slug: cleanPayload.slug,
        title: cleanPayload.title,
        subtitle: cleanPayload.subtitle,
        category: cleanPayload.category,
        content: cleanPayload.content,
        status: cleanPayload.status,
        showInNav: cleanPayload.showInNav,
        sortOrder: cleanPayload.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...cleanPayload,
      createdBy: adminUid,
    };
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeletePage(pageId: string): Promise<void> {
  const path = `pages/${pageId}`;
  try {
    await deleteDoc(doc(db, 'pages', pageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const VALID_ACCENT_COLORS = new Set(['emerald', 'indigo', 'violet', 'amber', 'rose', 'cyan', 'blue']);
const VALID_SURFACE_THEMES = new Set(['auto', 'oled_black', 'midnight', 'slate_dark', 'light']);
const VALID_BANNER_TONES = new Set(['amber', 'emerald', 'indigo', 'rose']);
const VALID_ACTION_PAGES = new Set([
  'none',
  'demo',
  'intel',
  'quant',
  'agents',
  'community',
  'financials',
  'news',
  'pro_modal',
]);

export const DEFAULT_APP_SETTINGS: AppSettingsData = {
  id: 'global',
  freeDailyScanLimit: 3,
  freeDailyChatLimit: 10,
  proMonthlyPriceIdr: 99000,
  proYearlyPriceIdr: 799000,
  maintenanceBanner: '',
  allowCustomAssetLookup: true,
  allowCustomAiSkills: true,
  brandName: 'Solvee',
  accentColor: 'emerald',
  surfaceTheme: 'auto',
  bannerTone: 'amber',
  heroBadgeText: '',
  heroTitleOverride: '',
  heroSubtitleOverride: '',
  promoWidgetTitle: '',
  promoWidgetBody: '',
  promoWidgetActionPage: 'none',
  promoWidgetActionLabel: '',
  showLivePulseBar: true,
  hiddenNavCsv: '',
  customCss: '',
  footerTextOverride: '',
  siteSeo: {
    title: '',
    description: '',
    ogTitle: '',
    ogDescription: '',
    keywords: '',
  },
  siteContact: {
    supportEmail: 'billing@solvee.terminal',
    quantEmail: 'quant-desk@solvee.terminal',
    operatingHours: 'Senin – Minggu · 24 Jam (Prioritas Tiket Pro & Institusional)',
    whatsapp: '',
    telegram: '',
    discord: '',
    twitter: '',
    instagram: '',
    youtube: '',
  },
  siteNav: {
    showThemeButton: true,
    showLangCurrency: true,
    showFooterDirectory: true,
    mobileSlots: 'demo,agents,spreadsheet,coder',
    navLabels: {},
  },
  siteLanding: {
    showHeroStats: true,
    showTechSection: true,
    showModulesGrid: true,
    showSimulator: true,
    showPricing: true,
    showInfoDirectory: true,
    heroPrimaryCta: '',
    heroSecondaryCta: '',
    pricingTitle: '',
    pricingSubtitle: '',
  },
  siteFeatures: {
    enableAiChat: true,
    enableIndoCoder: true,
    enableSpreadsheet: true,
    enableCommunity: true,
    enableAutoThreads: true,
    enableLiveTrading: true,
    enableBotTrading: true,
    enableQuantLab: true,
    enableNews: true,
    enableFinancials: true,
    spreadsheetDefaultTitle: 'Solvee Spreadsheet',
    announcementEnabled: false,
    liveTradingAllowedUsers: [],
    liveBotAllowedUsers: [],
    binanceBotAllowedUsers: [],
  },
  siteDesign: {
    fontFamily: 'system',
    cardRadius: 'rounded',
    uiDensity: 'comfortable',
    sidebarStyle: 'default',
  },
  updatedBy: PRIMARY_ADMIN_EMAIL,
};

const VALID_NAV_KEYS = new Set([
  'landing',
  'dashboard',
  'intel',
  'macro',
  'airdrops',
  'academy',
  'demo',
  'bot',
  'quant',
  'coder',
  'spreadsheet',
  'agents',
  'community',
  'financials',
  'news',
  'market-news',
  'profile',
]);

function sanitizeSiteSeo(raw: unknown): NonNullable<AppSettingsData['siteSeo']> {
  const s = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    title: String(s.title || '').trim().slice(0, 120),
    description: String(s.description || '').trim().slice(0, 300),
    ogTitle: String(s.ogTitle || '').trim().slice(0, 120),
    ogDescription: String(s.ogDescription || '').trim().slice(0, 300),
    keywords: String(s.keywords || '').trim().slice(0, 240),
  };
}

function sanitizeSiteContact(raw: unknown): NonNullable<AppSettingsData['siteContact']> {
  const s = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawSup = String(s.supportEmail || 'billing@solvee.terminal').trim().slice(0, 120);
  const rawQuant = String(s.quantEmail || 'quant-desk@solvee.terminal').trim().slice(0, 120);
  return {
    supportEmail: rawSup.replace(/@bullscope\./gi, '@solvee.'),
    quantEmail: rawQuant.replace(/@bullscope\./gi, '@solvee.'),
    operatingHours: String(
      s.operatingHours || 'Senin – Minggu · 24 Jam (Prioritas Tiket Pro & Institusional)',
    )
      .trim()
      .slice(0, 140),
    whatsapp: String(s.whatsapp || '').trim().slice(0, 180),
    telegram: String(s.telegram || '').trim().slice(0, 180),
    discord: String(s.discord || '').trim().slice(0, 180),
    twitter: String(s.twitter || '').trim().slice(0, 180),
    instagram: String(s.instagram || '').trim().slice(0, 180),
    youtube: String(s.youtube || '').trim().slice(0, 180),
  };
}

function sanitizeSiteNav(raw: unknown): NonNullable<AppSettingsData['siteNav']> {
  const s = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawLabels =
    s.navLabels && typeof s.navLabels === 'object' ? (s.navLabels as Record<string, unknown>) : {};
  const navLabels: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawLabels)) {
    if (VALID_NAV_KEYS.has(k) && typeof v === 'string') {
      const cleaned = v.trim().slice(0, 40);
      if (cleaned) navLabels[k] = cleaned;
    }
  }
  return {
    showThemeButton: typeof s.showThemeButton === 'boolean' ? s.showThemeButton : true,
    showLangCurrency: typeof s.showLangCurrency === 'boolean' ? s.showLangCurrency : true,
    showFooterDirectory: typeof s.showFooterDirectory === 'boolean' ? s.showFooterDirectory : true,
    mobileSlots: String(s.mobileSlots || 'demo,agents,spreadsheet,coder').trim().slice(0, 120),
    navLabels,
  };
}

function sanitizeSiteLanding(raw: unknown): NonNullable<AppSettingsData['siteLanding']> {
  const s = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    showHeroStats: typeof s.showHeroStats === 'boolean' ? s.showHeroStats : true,
    showTechSection: typeof s.showTechSection === 'boolean' ? s.showTechSection : true,
    showModulesGrid: typeof s.showModulesGrid === 'boolean' ? s.showModulesGrid : true,
    showSimulator: typeof s.showSimulator === 'boolean' ? s.showSimulator : true,
    showPricing: typeof s.showPricing === 'boolean' ? s.showPricing : true,
    showInfoDirectory: typeof s.showInfoDirectory === 'boolean' ? s.showInfoDirectory : true,
    heroPrimaryCta: String(s.heroPrimaryCta || '').trim().slice(0, 60),
    heroSecondaryCta: String(s.heroSecondaryCta || '').trim().slice(0, 60),
    pricingTitle: String(s.pricingTitle || '').trim().slice(0, 120),
    pricingSubtitle: String(s.pricingSubtitle || '').trim().slice(0, 240),
  };
}

function sanitizeAllowlistArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = String(item || '').trim().toLowerCase().slice(0, 160);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 200) break;
  }
  return out;
}

function sanitizeSiteFeatures(raw: unknown): NonNullable<AppSettingsData['siteFeatures']> {
  const s = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    enableAiChat: typeof s.enableAiChat === 'boolean' ? s.enableAiChat : true,
    enableIndoCoder: typeof s.enableIndoCoder === 'boolean' ? s.enableIndoCoder : true,
    enableSpreadsheet: typeof s.enableSpreadsheet === 'boolean' ? s.enableSpreadsheet : true,
    enableCommunity: typeof s.enableCommunity === 'boolean' ? s.enableCommunity : true,
    enableAutoThreads: typeof s.enableAutoThreads === 'boolean' ? s.enableAutoThreads : true,
    enableLiveTrading: typeof s.enableLiveTrading === 'boolean' ? s.enableLiveTrading : true,
    enableBotTrading: typeof s.enableBotTrading === 'boolean' ? s.enableBotTrading : true,
    enableQuantLab: typeof s.enableQuantLab === 'boolean' ? s.enableQuantLab : true,
    enableNews: typeof s.enableNews === 'boolean' ? s.enableNews : true,
    enableFinancials: typeof s.enableFinancials === 'boolean' ? s.enableFinancials : true,
    spreadsheetDefaultTitle: String(s.spreadsheetDefaultTitle || 'Solvee Spreadsheet')
      .trim()
      .replace(/bullscope/gi, 'Solvee')
      .slice(0, 80),
    announcementEnabled: typeof s.announcementEnabled === 'boolean' ? s.announcementEnabled : false,
    liveTradingAllowedUsers: sanitizeAllowlistArray(s.liveTradingAllowedUsers),
    liveBotAllowedUsers: sanitizeAllowlistArray(s.liveBotAllowedUsers),
    binanceBotAllowedUsers: sanitizeAllowlistArray(s.binanceBotAllowedUsers),
  };
}

function sanitizeSiteDesign(raw: unknown): NonNullable<AppSettingsData['siteDesign']> {
  const s = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const validFonts = new Set(['system', 'inter', 'mono', 'serif']);
  const validRadii = new Set(['sharp', 'rounded', 'pill']);
  const validDensity = new Set(['compact', 'comfortable', 'spacious']);
  const validSidebar = new Set(['default', 'minimal', 'elevated']);
  return {
    fontFamily: validFonts.has(String(s.fontFamily))
      ? (s.fontFamily as NonNullable<AppSettingsData['siteDesign']>['fontFamily'])
      : 'system',
    cardRadius: validRadii.has(String(s.cardRadius))
      ? (s.cardRadius as NonNullable<AppSettingsData['siteDesign']>['cardRadius'])
      : 'rounded',
    uiDensity: validDensity.has(String(s.uiDensity))
      ? (s.uiDensity as NonNullable<AppSettingsData['siteDesign']>['uiDensity'])
      : 'comfortable',
    sidebarStyle: validSidebar.has(String(s.sidebarStyle))
      ? (s.sidebarStyle as NonNullable<AppSettingsData['siteDesign']>['sidebarStyle'])
      : 'default',
  };
}

function sanitizeLiveCssClient(raw: string): string {
  return raw
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\(/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/behavior\s*:/gi, '')
    .trim()
    .slice(0, 4000);
}

function mapAppSettingsDoc(data: Record<string, any>): AppSettingsData {
  const accentColor = VALID_ACCENT_COLORS.has(String(data.accentColor))
    ? (data.accentColor as AppSettingsData['accentColor'])
    : 'emerald';
  const surfaceTheme = VALID_SURFACE_THEMES.has(String(data.surfaceTheme))
    ? (data.surfaceTheme as AppSettingsData['surfaceTheme'])
    : 'auto';
  const bannerTone = VALID_BANNER_TONES.has(String(data.bannerTone))
    ? (data.bannerTone as AppSettingsData['bannerTone'])
    : 'amber';
  const promoWidgetActionPage = VALID_ACTION_PAGES.has(String(data.promoWidgetActionPage))
    ? (data.promoWidgetActionPage as AppSettingsData['promoWidgetActionPage'])
    : 'none';
  const rawBrand = typeof data.brandName === 'string' ? data.brandName.trim().slice(0, 40) : '';

  return {
    id: 'global',
    freeDailyScanLimit: Number(data.freeDailyScanLimit || 3),
    freeDailyChatLimit: Number(data.freeDailyChatLimit || 10),
    proMonthlyPriceIdr: Number(data.proMonthlyPriceIdr || 99000),
    proYearlyPriceIdr: Number(data.proYearlyPriceIdr || 799000),
    maintenanceBanner: String(data.maintenanceBanner || ''),
    allowCustomAssetLookup:
      typeof data.allowCustomAssetLookup === 'boolean' ? data.allowCustomAssetLookup : true,
    allowCustomAiSkills:
      typeof data.allowCustomAiSkills === 'boolean' ? data.allowCustomAiSkills : true,
    brandName:
      rawBrand.length >= 1 && !/^bullscope$/i.test(rawBrand) ? rawBrand : 'Solvee',
    accentColor,
    surfaceTheme,
    bannerTone,
    heroBadgeText: String(data.heroBadgeText || '').slice(0, 80),
    heroTitleOverride: String(data.heroTitleOverride || '').slice(0, 140),
    heroSubtitleOverride: String(data.heroSubtitleOverride || '').slice(0, 300),
    promoWidgetTitle: String(data.promoWidgetTitle || '').slice(0, 120),
    promoWidgetBody: String(data.promoWidgetBody || '').slice(0, 600),
    promoWidgetActionPage,
    promoWidgetActionLabel: String(data.promoWidgetActionLabel || '').slice(0, 60),
    showLivePulseBar:
      typeof data.showLivePulseBar === 'boolean' ? data.showLivePulseBar : true,
    hiddenNavCsv: String(data.hiddenNavCsv || '').slice(0, 200),
    customCss: sanitizeLiveCssClient(String(data.customCss || '')),
    footerTextOverride: String(data.footerTextOverride || '').slice(0, 240),
    siteSeo: sanitizeSiteSeo(data.siteSeo),
    siteContact: sanitizeSiteContact(data.siteContact),
    siteNav: sanitizeSiteNav(data.siteNav),
    siteLanding: sanitizeSiteLanding(data.siteLanding),
    siteFeatures: sanitizeSiteFeatures(data.siteFeatures),
    siteDesign: sanitizeSiteDesign(data.siteDesign),
    updatedBy: String(data.updatedBy || PRIMARY_ADMIN_EMAIL),
    updatedAt:
      data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : undefined,
  };
}

export async function getGlobalAppSettings(): Promise<AppSettingsData> {
  try {
    const snap = await getDoc(doc(db, 'appSettings', 'global'));
    if (!snap.exists()) return DEFAULT_APP_SETTINGS;
    return mapAppSettingsDoc(snap.data() as Record<string, any>);
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function subscribeGlobalAppSettings(
  onUpdate: (settings: AppSettingsData) => void,
): () => void {
  return onSnapshot(
    doc(db, 'appSettings', 'global'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(DEFAULT_APP_SETTINGS);
        return;
      }
      onUpdate(mapAppSettingsDoc(snap.data() as Record<string, any>));
    },
    () => {
      // Keep current active settings silently if listener disconnects
    },
  );
}

export async function adminSaveAppSettings(
  settings: Omit<AppSettingsData, 'id' | 'updatedAt'>,
): Promise<AppSettingsData> {
  const path = 'appSettings/global';
  const ref = doc(db, 'appSettings', 'global');
  const rawBrand = (settings.brandName || 'Solvee').trim().slice(0, 40);
  const accentColor = VALID_ACCENT_COLORS.has(String(settings.accentColor))
    ? (settings.accentColor as NonNullable<AppSettingsData['accentColor']>)
    : 'emerald';
  const surfaceTheme = VALID_SURFACE_THEMES.has(String(settings.surfaceTheme))
    ? (settings.surfaceTheme as NonNullable<AppSettingsData['surfaceTheme']>)
    : 'auto';
  const bannerTone = VALID_BANNER_TONES.has(String(settings.bannerTone))
    ? (settings.bannerTone as NonNullable<AppSettingsData['bannerTone']>)
    : 'amber';
  const promoWidgetActionPage = VALID_ACTION_PAGES.has(String(settings.promoWidgetActionPage))
    ? (settings.promoWidgetActionPage as NonNullable<AppSettingsData['promoWidgetActionPage']>)
    : 'none';

  const cleanPayload: Omit<AppSettingsData, 'updatedAt'> = {
    id: 'global',
    freeDailyScanLimit: Math.max(1, Math.min(50, Math.floor(Number(settings.freeDailyScanLimit) || 3))),
    freeDailyChatLimit: Math.max(1, Math.min(100, Math.floor(Number(settings.freeDailyChatLimit) || 10))),
    proMonthlyPriceIdr: Math.max(1000, Math.min(100000000, Math.floor(Number(settings.proMonthlyPriceIdr) || 99000))),
    proYearlyPriceIdr: Math.max(1000, Math.min(500000000, Math.floor(Number(settings.proYearlyPriceIdr) || 799000))),
    maintenanceBanner: (settings.maintenanceBanner || '').trim().slice(0, 240),
    allowCustomAssetLookup: Boolean(settings.allowCustomAssetLookup),
    allowCustomAiSkills: typeof settings.allowCustomAiSkills === 'boolean' ? settings.allowCustomAiSkills : true,
    brandName: rawBrand.length >= 1 ? rawBrand : 'Solvee',
    accentColor,
    surfaceTheme,
    bannerTone,
    heroBadgeText: (settings.heroBadgeText || '').trim().slice(0, 80),
    heroTitleOverride: (settings.heroTitleOverride || '').trim().slice(0, 140),
    heroSubtitleOverride: (settings.heroSubtitleOverride || '').trim().slice(0, 300),
    promoWidgetTitle: (settings.promoWidgetTitle || '').trim().slice(0, 120),
    promoWidgetBody: (settings.promoWidgetBody || '').trim().slice(0, 600),
    promoWidgetActionPage,
    promoWidgetActionLabel: (settings.promoWidgetActionLabel || '').trim().slice(0, 60),
    showLivePulseBar: typeof settings.showLivePulseBar === 'boolean' ? settings.showLivePulseBar : true,
    hiddenNavCsv: (settings.hiddenNavCsv || '').trim().slice(0, 200),
    customCss: sanitizeLiveCssClient(settings.customCss || ''),
    footerTextOverride: (settings.footerTextOverride || '').trim().slice(0, 240),
    siteSeo: sanitizeSiteSeo(settings.siteSeo),
    siteContact: sanitizeSiteContact(settings.siteContact),
    siteNav: sanitizeSiteNav(settings.siteNav),
    siteLanding: sanitizeSiteLanding(settings.siteLanding),
    siteFeatures: sanitizeSiteFeatures(settings.siteFeatures),
    siteDesign: sanitizeSiteDesign(settings.siteDesign),
    updatedBy: (settings.updatedBy || PRIMARY_ADMIN_EMAIL).trim().slice(0, 160) || PRIMARY_ADMIN_EMAIL,
  };

  try {
    await setDoc(ref, {
      ...cleanPayload,
      updatedAt: serverTimestamp(),
    });
    return cleanPayload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserCustomSkills(userId: string): Promise<CustomAiSkill[]> {
  const path = `users/${userId}/customSkills`;
  try {
    const q = query(
      collection(db, 'users', userId, 'customSkills'),
      where('userId', '==', userId),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdTs =
        data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : new Date().toISOString();
      const updatedTs =
        data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : new Date().toISOString();
      return {
        id: String(data.id || d.id),
        userId: String(data.userId || userId),
        name: String(data.name || 'Custom Skill'),
        description: String(data.description || ''),
        promptDirective: String(data.promptDirective || ''),
        triggerKeywords: Array.isArray(data.triggerKeywords) ? data.triggerKeywords.map(String) : [],
        enabled: Boolean(data.enabled),
        createdAt: createdTs,
        updatedAt: updatedTs,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserCustomSkill(
  userId: string,
  skill: Omit<CustomAiSkill, 'createdAt' | 'updatedAt'>,
): Promise<CustomAiSkill> {
  const safeId = skill.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/customSkills/${safeId}`;
  const ref = doc(db, 'users', userId, 'customSkills', safeId);
  const now = new Date().toISOString();

  const payload = {
    id: safeId,
    userId,
    name: skill.name.trim().slice(0, 80),
    description: (skill.description || '').trim().slice(0, 300),
    promptDirective: skill.promptDirective.trim().slice(0, 4000),
    triggerKeywords: (skill.triggerKeywords || []).map((k) => k.trim().slice(0, 40)).filter(Boolean).slice(0, 20),
    enabled: Boolean(skill.enabled),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserCustomSkill(userId: string, skillId: string): Promise<void> {
  const path = `users/${userId}/customSkills/${skillId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'customSkills', skillId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminListMembers(): Promise<AdminMemberRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, 'admins'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        addedBy: String(data.addedBy || ''),
        createdAt:
          data.createdAt instanceof Timestamp
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminAddMember(
  uid: string,
  email: string,
  addedByUid: string,
): Promise<void> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `admins/${safeUid}`;
  try {
    await setDoc(doc(db, 'admins', safeUid), {
      uid: safeUid,
      email: email.trim().slice(0, 160),
      addedBy: addedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminRemoveMember(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Demo Trading Persistence (Per-User Virtual Wallet & Positions)
// ---------------------------------------------------------------------------

export async function getOrCreateDemoWallet(userId: string): Promise<DemoAccountWallet> {
  const path = `users/${userId}/demoWallet/default`;
  const ref = doc(db, 'users', userId, 'demoWallet', 'default');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        id: String(data.id || 'default'),
        userId: String(data.userId || userId),
        balanceUsd: Number(data.balanceUsd ?? 0),
        initialBalanceUsd: Number(data.initialBalanceUsd ?? 0),
        realizedPnlUsd: Number(data.realizedPnlUsd ?? 0),
        totalTrades: Number(data.totalTrades ?? 0),
        winningTrades: Number(data.winningTrades ?? 0),
        resetCount: Number(data.resetCount ?? 0),
        displayCurrency: typeof data.displayCurrency === 'string' ? data.displayCurrency : 'USD',
        updatedAt:
          data.updatedAt instanceof Timestamp
            ? data.updatedAt.toDate().toISOString()
            : new Date().toISOString(),
      };
    }

    const fresh: DemoAccountWallet = {
      id: 'default',
      userId,
      balanceUsd: 0,
      initialBalanceUsd: 0,
      realizedPnlUsd: 0,
      totalTrades: 0,
      winningTrades: 0,
      resetCount: 0,
      displayCurrency: 'USD',
      updatedAt: new Date().toISOString(),
    };

    await setDoc(ref, {
      id: fresh.id,
      userId: fresh.userId,
      balanceUsd: fresh.balanceUsd,
      initialBalanceUsd: fresh.initialBalanceUsd,
      realizedPnlUsd: fresh.realizedPnlUsd,
      totalTrades: fresh.totalTrades,
      winningTrades: fresh.winningTrades,
      resetCount: fresh.resetCount,
      displayCurrency: fresh.displayCurrency,
      updatedAt: serverTimestamp(),
    });

    return fresh;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listDemoPositions(userId: string): Promise<DemoPosition[]> {
  const path = `users/${userId}/demoPositions`;
  try {
    const q = query(
      collection(db, 'users', userId, 'demoPositions'),
      where('userId', '==', userId),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          userId: String(data.userId || userId),
          symbol: String(data.symbol || ''),
          assetName: String(data.assetName || ''),
          assetClass: String(data.assetClass || ''),
          currency: (data.currency === 'IDR' ? 'IDR' : 'USD') as 'USD' | 'IDR',
          side: (data.side === 'SHORT' ? 'SHORT' : 'LONG') as 'LONG' | 'SHORT',
          orderType: (data.orderType === 'LIMIT' ? 'LIMIT' : 'MARKET') as 'MARKET' | 'LIMIT',
          status: (data.status || 'OPEN') as DemoPosition['status'],
          leverage: Number(data.leverage || 1),
          marginUsd: Number(data.marginUsd || 0),
          notionalUsd: Number(data.notionalUsd || 0),
          quantity: Number(data.quantity || 0),
          entryPrice: Number(data.entryPrice || 0),
          limitPrice: typeof data.limitPrice === 'number' ? data.limitPrice : null,
          takeProfitPrice: typeof data.takeProfitPrice === 'number' ? data.takeProfitPrice : null,
          stopLossPrice: typeof data.stopLossPrice === 'number' ? data.stopLossPrice : null,
          liquidationPrice: typeof data.liquidationPrice === 'number' ? data.liquidationPrice : null,
          exitPrice: typeof data.exitPrice === 'number' ? data.exitPrice : null,
          realizedPnlUsd: typeof data.realizedPnlUsd === 'number' ? data.realizedPnlUsd : null,
          fxUsdIdr: Number(data.fxUsdIdr || 16200),
          closeReason: (data.closeReason || 'ACTIVE') as DemoCloseReason,
          timeframe: String(data.timeframe || '4H'),
          openedAt: String(data.openedAt || new Date().toISOString()),
          closedAt: typeof data.closedAt === 'string' ? data.closedAt : null,
        };
      })
      .sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function openDemoPositionBatch(
  userId: string,
  wallet: DemoAccountWallet,
  position: DemoPosition,
  nextBalanceUsd: number,
): Promise<{ wallet: DemoAccountWallet; position: DemoPosition }> {
  const path = `users/${userId}/demoPositions/${position.id}`;
  const batch = writeBatch(db);
  try {
    batch.set(doc(db, 'users', userId, 'demoPositions', position.id), {
      id: position.id,
      userId,
      symbol: position.symbol.slice(0, 32),
      assetName: position.assetName.slice(0, 100),
      assetClass: position.assetClass.slice(0, 32),
      currency: position.currency,
      side: position.side,
      orderType: position.orderType,
      status: position.status,
      leverage: position.leverage,
      marginUsd: Number(position.marginUsd.toFixed(4)),
      notionalUsd: Number(position.notionalUsd.toFixed(4)),
      quantity: position.quantity,
      entryPrice: position.entryPrice,
      limitPrice: position.limitPrice ?? null,
      takeProfitPrice: position.takeProfitPrice ?? null,
      stopLossPrice: position.stopLossPrice ?? null,
      liquidationPrice: position.liquidationPrice ?? null,
      exitPrice: null,
      realizedPnlUsd: null,
      fxUsdIdr: position.fxUsdIdr,
      closeReason: position.closeReason,
      timeframe: position.timeframe.slice(0, 16),
      openedAt: position.openedAt.slice(0, 40),
      closedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', userId, 'demoWallet', 'default'), {
      id: 'default',
      userId,
      balanceUsd: Math.max(0, Number(nextBalanceUsd.toFixed(4))),
      initialBalanceUsd: wallet.initialBalanceUsd,
      realizedPnlUsd: wallet.realizedPnlUsd,
      totalTrades: wallet.totalTrades,
      winningTrades: wallet.winningTrades,
      resetCount: wallet.resetCount,
      displayCurrency: wallet.displayCurrency || 'USD',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      wallet: { ...wallet, balanceUsd: Math.max(0, Number(nextBalanceUsd.toFixed(4))) },
      position,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateDemoPositionRecord(
  userId: string,
  pos: DemoPosition,
): Promise<void> {
  const path = `users/${userId}/demoPositions/${pos.id}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'demoPositions', pos.id), {
      status: pos.status,
      entryPrice: pos.entryPrice,
      takeProfitPrice: pos.takeProfitPrice ?? null,
      stopLossPrice: pos.stopLossPrice ?? null,
      liquidationPrice: pos.liquidationPrice ?? null,
      closeReason: pos.closeReason,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function closeDemoPositionBatch(
  userId: string,
  wallet: DemoAccountWallet,
  closedPos: DemoPosition,
  nextWallet: DemoAccountWallet,
): Promise<void> {
  const path = `users/${userId}/demoPositions/${closedPos.id}`;
  const batch = writeBatch(db);
  try {
    batch.update(doc(db, 'users', userId, 'demoPositions', closedPos.id), {
      status: closedPos.status,
      exitPrice: closedPos.exitPrice ?? null,
      realizedPnlUsd: closedPos.realizedPnlUsd ?? 0,
      closeReason: closedPos.closeReason,
      closedAt: closedPos.closedAt ?? new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', userId, 'demoWallet', 'default'), {
      id: 'default',
      userId,
      balanceUsd: Math.max(0, Number(nextWallet.balanceUsd.toFixed(4))),
      initialBalanceUsd: nextWallet.initialBalanceUsd,
      realizedPnlUsd: Number(nextWallet.realizedPnlUsd.toFixed(4)),
      totalTrades: nextWallet.totalTrades,
      winningTrades: nextWallet.winningTrades,
      resetCount: nextWallet.resetCount,
      displayCurrency: nextWallet.displayCurrency || wallet.displayCurrency || 'USD',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateDemoWalletCustomBalance(
  userId: string,
  wallet: DemoAccountWallet,
  newBalanceUsd: number,
  displayCurrency: string,
): Promise<DemoAccountWallet> {
  const path = `users/${userId}/demoWallet/default`;
  const cleanUsd = Math.max(1, Math.min(100_000_000_000, Number(newBalanceUsd.toFixed(4))));
  const cleanCurrency = (displayCurrency || 'USD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'USD';
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, 'users', userId, 'demoWallet', 'default'), {
      id: 'default',
      userId,
      balanceUsd: cleanUsd,
      initialBalanceUsd: cleanUsd,
      realizedPnlUsd: wallet.realizedPnlUsd,
      totalTrades: wallet.totalTrades,
      winningTrades: wallet.winningTrades,
      resetCount: wallet.resetCount,
      displayCurrency: cleanCurrency,
      updatedAt: serverTimestamp(),
    });
    return {
      ...wallet,
      balanceUsd: cleanUsd,
      initialBalanceUsd: cleanUsd,
      displayCurrency: cleanCurrency,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resetDemoAccountBatch(
  userId: string,
  newInitialUsd: number,
  prevResetCount: number,
  activePositionIds: string[],
  displayCurrency = 'USD',
): Promise<DemoAccountWallet> {
  const path = `users/${userId}/demoWallet/default`;
  const batch = writeBatch(db);
  try {
    const cleanBalance = Math.max(1, Math.min(100_000_000_000, Number(newInitialUsd.toFixed(4))));
    const cleanCurrency = (displayCurrency || 'USD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'USD';
    const nowIso = new Date().toISOString();

    for (const posId of activePositionIds.slice(0, 40)) {
      batch.update(doc(db, 'users', userId, 'demoPositions', posId), {
        status: 'CANCELED',
        closeReason: 'CANCELED',
        closedAt: nowIso,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'users', userId, 'demoWallet', 'default'), {
      id: 'default',
      userId,
      balanceUsd: cleanBalance,
      initialBalanceUsd: cleanBalance,
      realizedPnlUsd: 0,
      totalTrades: 0,
      winningTrades: 0,
      resetCount: prevResetCount + 1,
      displayCurrency: cleanCurrency,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      id: 'default',
      userId,
      balanceUsd: cleanBalance,
      initialBalanceUsd: cleanBalance,
      realizedPnlUsd: 0,
      totalTrades: 0,
      winningTrades: 0,
      resetCount: prevResetCount + 1,
      displayCurrency: cleanCurrency,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Real Trading Deposit / Top Up Requests (Subject to Admin Approval)
// ---------------------------------------------------------------------------

export async function submitTopupRequest(data: {
  userId: string;
  userEmail: string;
  userDisplayName: string;
  amount: number;
  currency: 'IDR' | 'USD';
  amountUsd: number;
  paymentMethodName: string;
  paymentMethodCode: string;
  senderName: string;
  transferNote: string;
}): Promise<TopupRequestRecord> {
  const reqId = `topup_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `topupRequests/${reqId}`;
  try {
    const payload = {
      id: reqId,
      userId: data.userId,
      userEmail: data.userEmail.slice(0, 160),
      userDisplayName: (data.userDisplayName || data.userEmail).slice(0, 100),
      amount: Number(data.amount),
      currency: data.currency,
      amountUsd: Number(data.amountUsd.toFixed(4)),
      paymentMethodName: data.paymentMethodName.slice(0, 80),
      paymentMethodCode: data.paymentMethodCode.slice(0, 40),
      senderName: (data.senderName || '-').slice(0, 100),
      transferNote: (data.transferNote || '-').slice(0, 500),
      status: 'pending' as const,
      adminNote: null,
      approvedAt: null,
      approvedBy: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'topupRequests', reqId), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserTopupRequests(userId: string): Promise<TopupRequestRecord[]> {
  const path = 'topupRequests';
  try {
    const q = query(
      collection(db, 'topupRequests'),
      where('userId', '==', userId),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || ''),
          userEmail: String(data.userEmail || ''),
          userDisplayName: String(data.userDisplayName || ''),
          amount: Number(data.amount || 0),
          currency: (data.currency === 'IDR' ? 'IDR' : 'USD') as 'IDR' | 'USD',
          amountUsd: Number(data.amountUsd || 0),
          paymentMethodName: String(data.paymentMethodName || ''),
          paymentMethodCode: String(data.paymentMethodCode || ''),
          senderName: String(data.senderName || ''),
          transferNote: String(data.transferNote || ''),
          status: (data.status || 'pending') as TopupStatus,
          adminNote: typeof data.adminNote === 'string' ? data.adminNote : null,
          approvedAt: typeof data.approvedAt === 'string' ? data.approvedAt : null,
          approvedBy: typeof data.approvedBy === 'string' ? data.approvedBy : null,
          createdAt: toIsoFromFirestore(data.createdAt),
          updatedAt: toIsoFromFirestore(data.updatedAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminListAllTopupRequests(): Promise<TopupRequestRecord[]> {
  const path = 'topupRequests';
  try {
    const snap = await getDocs(query(collection(db, 'topupRequests'), limit(150)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || ''),
          userEmail: String(data.userEmail || ''),
          userDisplayName: String(data.userDisplayName || ''),
          amount: Number(data.amount || 0),
          currency: (data.currency === 'IDR' ? 'IDR' : 'USD') as 'IDR' | 'USD',
          amountUsd: Number(data.amountUsd || 0),
          paymentMethodName: String(data.paymentMethodName || ''),
          paymentMethodCode: String(data.paymentMethodCode || ''),
          senderName: String(data.senderName || ''),
          transferNote: String(data.transferNote || ''),
          status: (data.status || 'pending') as TopupStatus,
          adminNote: typeof data.adminNote === 'string' ? data.adminNote : null,
          approvedAt: typeof data.approvedAt === 'string' ? data.approvedAt : null,
          approvedBy: typeof data.approvedBy === 'string' ? data.approvedBy : null,
          createdAt: toIsoFromFirestore(data.createdAt),
          updatedAt: toIsoFromFirestore(data.updatedAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminApproveTopupRequest(
  requestId: string,
  adminEmail: string,
  note = 'Disetujui Admin',
): Promise<{ topup: TopupRequestRecord; newBalanceUsd: number }> {
  const path = `topupRequests/${requestId}`;
  try {
    const reqRef = doc(db, 'topupRequests', requestId);
    const reqSnap = await getDoc(reqRef);
    if (!reqSnap.exists()) throw new Error('Pengajuan top up tidak ditemukan.');
    const reqData = reqSnap.data();
    if (reqData.status === 'approved') {
      throw new Error('Pengajuan top up ini sudah disetujui sebelumnya.');
    }

    const userId = reqData.userId;
    const amountUsd = Number(reqData.amountUsd || 0);
    const nowIso = new Date().toISOString();

    // 1. Update wallet balance for the user
    const walletRef = doc(db, 'users', userId, 'demoWallet', 'default');
    const walletSnap = await getDoc(walletRef);
    let currentBalanceUsd = 0;
    let initialBalanceUsd = 0;
    let realizedPnlUsd = 0;
    let totalTrades = 0;
    let winningTrades = 0;
    let resetCount = 0;
    let displayCurrency = 'USD';

    if (walletSnap.exists()) {
      const wData = walletSnap.data();
      currentBalanceUsd = Number(wData.balanceUsd || 0);
      initialBalanceUsd = Number(wData.initialBalanceUsd || 0);
      realizedPnlUsd = Number(wData.realizedPnlUsd || 0);
      totalTrades = Number(wData.totalTrades || 0);
      winningTrades = Number(wData.winningTrades || 0);
      resetCount = Number(wData.resetCount || 0);
      displayCurrency = String(wData.displayCurrency || reqData.currency || 'USD');
    }

    const nextBalanceUsd = Number((currentBalanceUsd + amountUsd).toFixed(4));
    const nextInitialUsd = Number((initialBalanceUsd + amountUsd).toFixed(4));

    const batch = writeBatch(db);
    batch.update(reqRef, {
      status: 'approved',
      adminNote: note.slice(0, 500),
      approvedAt: nowIso,
      approvedBy: adminEmail.slice(0, 160),
      updatedAt: serverTimestamp(),
    });

    batch.set(walletRef, {
      id: 'default',
      userId,
      balanceUsd: nextBalanceUsd,
      initialBalanceUsd: nextInitialUsd,
      realizedPnlUsd,
      totalTrades,
      winningTrades,
      resetCount,
      displayCurrency,
      updatedAt: serverTimestamp(),
    }, { merge: true });

    await batch.commit();

    return {
      topup: {
        id: requestId,
        userId,
        userEmail: String(reqData.userEmail || ''),
        userDisplayName: String(reqData.userDisplayName || ''),
        amount: Number(reqData.amount || 0),
        currency: (reqData.currency === 'IDR' ? 'IDR' : 'USD') as 'IDR' | 'USD',
        amountUsd,
        paymentMethodName: String(reqData.paymentMethodName || ''),
        paymentMethodCode: String(reqData.paymentMethodCode || ''),
        senderName: String(reqData.senderName || ''),
        transferNote: String(reqData.transferNote || ''),
        status: 'approved',
        adminNote: note,
        approvedAt: nowIso,
        approvedBy: adminEmail,
        createdAt: toIsoFromFirestore(reqData.createdAt),
        updatedAt: nowIso,
      },
      newBalanceUsd: nextBalanceUsd,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminRejectTopupRequest(
  requestId: string,
  adminEmail: string,
  reason = 'Ditolak Admin',
): Promise<TopupRequestRecord> {
  const path = `topupRequests/${requestId}`;
  try {
    const reqRef = doc(db, 'topupRequests', requestId);
    const reqSnap = await getDoc(reqRef);
    if (!reqSnap.exists()) throw new Error('Pengajuan top up tidak ditemukan.');
    const reqData = reqSnap.data();

    const nowIso = new Date().toISOString();
    await updateDoc(reqRef, {
      status: 'rejected',
      adminNote: reason.slice(0, 500),
      approvedAt: nowIso,
      approvedBy: adminEmail.slice(0, 160),
      updatedAt: serverTimestamp(),
    });

    return {
      id: requestId,
      userId: String(reqData.userId || ''),
      userEmail: String(reqData.userEmail || ''),
      userDisplayName: String(reqData.userDisplayName || ''),
      amount: Number(reqData.amount || 0),
      currency: (reqData.currency === 'IDR' ? 'IDR' : 'USD') as 'IDR' | 'USD',
      amountUsd: Number(reqData.amountUsd || 0),
      paymentMethodName: String(reqData.paymentMethodName || ''),
      paymentMethodCode: String(reqData.paymentMethodCode || ''),
      senderName: String(reqData.senderName || ''),
      transferNote: String(reqData.transferNote || ''),
      status: 'rejected',
      adminNote: reason,
      approvedAt: nowIso,
      approvedBy: adminEmail,
      createdAt: toIsoFromFirestore(reqData.createdAt),
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ============================================================================
// Community Forum, Activity/Tenure Badges & Real-Time Discussion Room Helpers
// ============================================================================

function toIsoFromFirestore(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length >= 10) {
    return val;
  }
  return new Date().toISOString();
}

function makeCommunityId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeHandle(raw: string, fallback = 'trader'): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  return cleaned.length >= 2 ? cleaned : fallback;
}

function mapCommunityProfileDoc(id: string, data: Record<string, any>): CommunityProfile {
  const joinedAt = typeof data.joinedAt === 'string' && data.joinedAt.length >= 10
    ? data.joinedAt
    : toIsoFromFirestore(data.createdAt);
  const threadCount = Math.max(0, Math.floor(Number(data.threadCount || 0)));
  const commentCount = Math.max(0, Math.floor(Number(data.commentCount || 0)));
  const chatCount = Math.max(0, Math.floor(Number(data.chatCount || 0)));
  const karmaPoints = Math.floor(Number(data.karmaPoints || 0));

  return {
    id,
    createdByUid: String(data.createdByUid || ''),
    handle: String(data.handle || id),
    displayName: String(data.displayName || 'Trader'),
    bio: String(data.bio || ''),
    avatarTone: (data.avatarTone as CommunityAvatarTone) || avatarToneFromHandle(String(data.handle || id)),
    personaStyle: String(data.personaStyle || ''),
    isAiAgent: Boolean(data.isAiAgent),
    joinedAt,
    threadCount,
    commentCount,
    chatCount,
    karmaPoints,
    badgeTier: computeCommunityBadgeTier({
      joinedAt,
      threadCount,
      commentCount,
      chatCount,
      karmaPoints,
    }),
  };
}

function mapCommunityThreadDoc(id: string, data: Record<string, any>): CommunityThread {
  return {
    id,
    authorId: String(data.authorId || ''),
    createdByUid: String(data.createdByUid || ''),
    authorHandle: String(data.authorHandle || 'anon'),
    authorDisplayName: String(data.authorDisplayName || 'Trader'),
    authorBadge: (data.authorBadge as CommunityBadgeTier) || 'Warga Baru',
    authorJoinedAt: String(data.authorJoinedAt || new Date().toISOString()),
    isAiAuthor: Boolean(data.isAiAuthor),
    category: (data.category as CommunityCategory) || 'Curhat Trader',
    ticker: String(data.ticker || ''),
    bias: (data.bias as ThreadBias) || 'Diskusi',
    title: String(data.title || ''),
    body: String(data.body || ''),
    upvotes: Math.max(0, Math.floor(Number(data.upvotes || 0))),
    downvotes: Math.max(0, Math.floor(Number(data.downvotes || 0))),
    commentCount: Math.max(0, Math.floor(Number(data.commentCount || 0))),
    createdAt: toIsoFromFirestore(data.createdAt),
    updatedAt: toIsoFromFirestore(data.updatedAt),
  };
}

function mapCommunityCommentDoc(id: string, data: Record<string, any>): CommunityComment {
  return {
    id,
    threadId: String(data.threadId || ''),
    parentId: String(data.parentId || ''),
    authorId: String(data.authorId || ''),
    createdByUid: String(data.createdByUid || ''),
    authorHandle: String(data.authorHandle || 'anon'),
    authorDisplayName: String(data.authorDisplayName || 'Trader'),
    authorBadge: (data.authorBadge as CommunityBadgeTier) || 'Warga Baru',
    authorJoinedAt: String(data.authorJoinedAt || new Date().toISOString()),
    isAiAuthor: Boolean(data.isAiAuthor),
    body: String(data.body || ''),
    upvotes: Math.max(0, Math.floor(Number(data.upvotes || 0))),
    createdAt: toIsoFromFirestore(data.createdAt),
  };
}

function mapDiscussionMessageDoc(id: string, data: Record<string, any>): DiscussionMessage {
  return {
    id,
    roomId: (data.roomId as DiscussionRoomId) || 'lantai-utama',
    authorId: String(data.authorId || ''),
    createdByUid: String(data.createdByUid || ''),
    authorHandle: String(data.authorHandle || 'anon'),
    authorDisplayName: String(data.authorDisplayName || 'Trader'),
    authorBadge: (data.authorBadge as CommunityBadgeTier) || 'Warga Baru',
    authorJoinedAt: String(data.authorJoinedAt || new Date().toISOString()),
    isAiAuthor: Boolean(data.isAiAuthor),
    replyToHandle: String(data.replyToHandle || ''),
    replyToSnippet: String(data.replyToSnippet || ''),
    message: String(data.message || ''),
    likes: Math.max(0, Math.floor(Number(data.likes || 0))),
    createdAt: toIsoFromFirestore(data.createdAt),
  };
}

const humanCommunityProfileInFlight = new Map<string, Promise<CommunityProfile>>();
const humanCommunityProfileCache = new Map<string, CommunityProfile>();

export async function ensureHumanCommunityProfile(
  user: User,
  displayNameHint?: string,
): Promise<CommunityProfile> {
  const cached = humanCommunityProfileCache.get(user.uid);
  if (cached) return cached;

  const inFlight = humanCommunityProfileInFlight.get(user.uid);
  if (inFlight) return inFlight;

  const task = (async (): Promise<CommunityProfile> => {
    const path = `communityProfiles/${user.uid}`;
    const ref = doc(db, 'communityProfiles', user.uid);
    let snap;
    try {
      snap = await getDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (snap.exists()) {
      const existingProfile = mapCommunityProfileDoc(snap.id, snap.data() as Record<string, any>);
      humanCommunityProfileCache.set(user.uid, existingProfile);
      return existingProfile;
    }

    const baseName = (displayNameHint || user.displayName || user.email?.split('@')[0] || 'trader').trim();
    const uidSuffix = user.uid.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 4) || '01';
    const handle = sanitizeHandle(`${baseName.slice(0, 16)}_${uidSuffix}`, `trader_${uidSuffix}`);
    const nowIso = new Date().toISOString();
    const badgeTier = computeCommunityBadgeTier({
      joinedAt: nowIso,
      threadCount: 0,
      commentCount: 0,
      chatCount: 0,
      karmaPoints: 0,
    });
    const tone = avatarToneFromHandle(handle);
    const trimmedName = baseName.slice(0, 60).trim();
    const displayName = trimmedName.length >= 2 ? trimmedName : 'Trader';

    const newProfilePayload = {
      id: user.uid,
      createdByUid: user.uid,
      handle,
      displayName,
      bio: 'Anggota aktif Solvee Community',
      avatarTone: tone,
      personaStyle: 'Anggota komunitas',
      isAiAgent: false,
      joinedAt: nowIso,
      threadCount: 0,
      commentCount: 0,
      chatCount: 0,
      karmaPoints: 0,
      badgeTier,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(ref, newProfilePayload);
      const created: CommunityProfile = {
        id: user.uid,
        createdByUid: user.uid,
        handle,
        displayName,
        bio: 'Anggota aktif Solvee Community',
        avatarTone: tone,
        personaStyle: 'Anggota komunitas',
        isAiAgent: false,
        joinedAt: nowIso,
        threadCount: 0,
        commentCount: 0,
        chatCount: 0,
        karmaPoints: 0,
        badgeTier,
      };
      humanCommunityProfileCache.set(user.uid, created);
      return created;
    } catch (error) {
      try {
        const serverSnap = await getDocFromServer(ref);
        if (serverSnap.exists()) {
          const recovered = mapCommunityProfileDoc(serverSnap.id, serverSnap.data() as Record<string, any>);
          humanCommunityProfileCache.set(user.uid, recovered);
          return recovered;
        }
      } catch {
        // fall through to Firestore error handler
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  })();

  humanCommunityProfileInFlight.set(user.uid, task);
  try {
    return await task;
  } finally {
    if (humanCommunityProfileInFlight.get(user.uid) === task) {
      humanCommunityProfileInFlight.delete(user.uid);
    }
  }
}

export function subscribeCommunityProfiles(
  onData: (profiles: CommunityProfile[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(collection(db, 'communityProfiles'), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) =>
        mapCommunityProfileDoc(d.id, d.data() as Record<string, any>),
      );
      items.sort((a, b) => b.karmaPoints - a.karmaPoints);
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

export function subscribeCommunityThreads(
  onData: (threads: CommunityThread[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(
    collection(db, 'communityThreads'),
    orderBy('createdAt', 'desc'),
    limit(200),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) =>
        mapCommunityThreadDoc(d.id, d.data() as Record<string, any>),
      );
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

export function subscribeThreadComments(
  threadId: string,
  onData: (comments: CommunityComment[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(
    collection(db, 'communityComments'),
    where('threadId', '==', threadId),
    limit(120),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) =>
        mapCommunityCommentDoc(d.id, d.data() as Record<string, any>),
      );
      items.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

export function subscribeDiscussionMessages(
  roomId: DiscussionRoomId,
  onData: (messages: DiscussionMessage[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(
    collection(db, 'discussionMessages'),
    where('roomId', '==', roomId),
    limit(80),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) =>
        mapDiscussionMessageDoc(d.id, d.data() as Record<string, any>),
      );
      items.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

export async function getUserVoteMapForThreads(
  userId: string,
  threadIds: string[],
): Promise<Record<string, -1 | 0 | 1>> {
  const subset = threadIds.slice(0, 25);
  const entries = await Promise.all(
    subset.map(async (tid) => {
      try {
        const snap = await getDoc(doc(db, 'communityThreads', tid, 'votes', userId));
        if (!snap.exists()) return [tid, 0] as const;
        const dir = Number(snap.data()?.direction || 0);
        const safeDir: -1 | 0 | 1 = dir === 1 ? 1 : dir === -1 ? -1 : 0;
        return [tid, safeDir] as const;
      } catch {
        return [tid, 0] as const;
      }
    }),
  );
  return Object.fromEntries(entries);
}

export async function registerAiCommunityAgents(
  ownerUid: string,
  agents: AiRegisterAgentPayload[],
): Promise<CommunityProfile[]> {
  const path = 'communityProfiles';
  const batch = writeBatch(db);
  const created: CommunityProfile[] = [];

  try {
    let writeOps = 0;
    for (const agent of agents.slice(0, 10)) {
      const cleanHandle = sanitizeHandle(agent.handle, `warga_${Date.now().toString().slice(-4)}`);
      const profileId = `ai_${cleanHandle}`.slice(0, 64);
      const profileRef = doc(db, 'communityProfiles', profileId);

      // Skip already-registered AI profiles so batch.set never attempts an overwrite update forbidden by rules
      const existingSnap = await getDoc(profileRef).catch(() => null);
      if (existingSnap && existingSnap.exists()) {
        const existingData = existingSnap.data() as CommunityProfile;
        created.push(existingData);
        continue;
      }

      const joinedAt = new Date(
        Date.now() - Math.max(1, agent.joinedDaysAgo) * 86_400_000,
      ).toISOString();
      const threadCount = Math.max(0, Math.floor(agent.initialThreadCount));
      const commentCount = Math.max(0, Math.floor(agent.initialCommentCount));
      const chatCount = Math.max(0, Math.floor(agent.initialChatCount)) + (agent.welcomeChat ? 1 : 0);
      const karmaPoints = Math.max(0, Math.floor(agent.initialKarmaPoints));
      const badgeTier = computeCommunityBadgeTier({
        joinedAt,
        threadCount,
        commentCount,
        chatCount,
        karmaPoints,
      });

      const profile: CommunityProfile = {
        id: profileId,
        createdByUid: ownerUid,
        handle: cleanHandle,
        displayName: agent.displayName.slice(0, 60),
        bio: agent.bio.slice(0, 200),
        avatarTone: agent.avatarTone,
        personaStyle: agent.personaStyle.slice(0, 140),
        isAiAgent: true,
        joinedAt,
        threadCount,
        commentCount,
        chatCount,
        karmaPoints,
        badgeTier,
      };

      batch.set(profileRef, {
        ...profile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeOps++;

      if (agent.welcomeChat && agent.welcomeChat.trim().length > 0) {
        const msgId = makeCommunityId('msg');
        batch.set(doc(db, 'discussionMessages', msgId), {
          id: msgId,
          roomId: 'lantai-utama',
          authorId: profileId,
          createdByUid: ownerUid,
          authorHandle: cleanHandle,
          authorDisplayName: profile.displayName,
          authorBadge: badgeTier,
          authorJoinedAt: joinedAt,
          isAiAuthor: true,
          replyToHandle: '',
          replyToSnippet: '',
          message: agent.welcomeChat.trim().slice(0, 1000),
          likes: 0,
          createdAt: serverTimestamp(),
        });
        writeOps++;
      }

      created.push(profile);
    }

    if (writeOps > 0) {
      await batch.commit();
    }
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createCommunityThread(
  authorProfile: CommunityProfile,
  ownerUid: string,
  payload: {
    category: CommunityCategory;
    ticker: string;
    bias: ThreadBias;
    title: string;
    body: string;
  },
): Promise<CommunityThread> {
  const threadId = makeCommunityId('thr');
  const path = `communityThreads/${threadId}`;
  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();

  const nextThreadCount = authorProfile.threadCount + 1;
  const nextKarma = authorProfile.karmaPoints + 5;
  const nextBadge = computeCommunityBadgeTier({
    joinedAt: authorProfile.joinedAt,
    threadCount: nextThreadCount,
    commentCount: authorProfile.commentCount,
    chatCount: authorProfile.chatCount,
    karmaPoints: nextKarma,
  });

  const cleanTitle = payload.title.trim().slice(0, 180);
  const cleanBody = payload.body.trim().slice(0, 5000);
  const cleanTicker = payload.ticker.trim().toUpperCase().slice(0, 24);

  try {
    batch.set(doc(db, 'communityThreads', threadId), {
      id: threadId,
      authorId: authorProfile.id,
      createdByUid: ownerUid,
      authorHandle: authorProfile.handle,
      authorDisplayName: authorProfile.displayName,
      authorBadge: nextBadge,
      authorJoinedAt: authorProfile.joinedAt,
      isAiAuthor: authorProfile.isAiAgent,
      category: payload.category,
      ticker: cleanTicker,
      bias: payload.bias,
      title: cleanTitle,
      body: cleanBody,
      upvotes: 1,
      downvotes: 0,
      commentCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'communityProfiles', authorProfile.id), {
      threadCount: nextThreadCount,
      karmaPoints: nextKarma,
      badgeTier: nextBadge,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      id: threadId,
      authorId: authorProfile.id,
      createdByUid: ownerUid,
      authorHandle: authorProfile.handle,
      authorDisplayName: authorProfile.displayName,
      authorBadge: nextBadge,
      authorJoinedAt: authorProfile.joinedAt,
      isAiAuthor: authorProfile.isAiAgent,
      category: payload.category,
      ticker: cleanTicker,
      bias: payload.bias,
      title: cleanTitle,
      body: cleanBody,
      upvotes: 1,
      downvotes: 0,
      commentCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function voteCommunityThread(
  voterUid: string,
  thread: CommunityThread,
  prevDirection: -1 | 0 | 1,
  nextDirection: -1 | 0 | 1,
  authorProfile?: CommunityProfile,
): Promise<void> {
  if (prevDirection === nextDirection) return;
  const path = `communityThreads/${thread.id}`;
  const batch = writeBatch(db);

  const upDelta = (nextDirection === 1 ? 1 : 0) - (prevDirection === 1 ? 1 : 0);
  const downDelta = (nextDirection === -1 ? 1 : 0) - (prevDirection === -1 ? 1 : 0);

  const nextUpvotes = Math.max(0, thread.upvotes + upDelta);
  const nextDownvotes = Math.max(0, thread.downvotes + downDelta);

  try {
    batch.update(doc(db, 'communityThreads', thread.id), {
      upvotes: nextUpvotes,
      downvotes: nextDownvotes,
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'communityThreads', thread.id, 'votes', voterUid), {
      userId: voterUid,
      direction: nextDirection,
      updatedAt: serverTimestamp(),
    });

    if (authorProfile) {
      const karmaDelta = upDelta - downDelta;
      const clampedDelta = Math.max(-2, Math.min(2, karmaDelta));
      if (clampedDelta !== 0) {
        const nextKarma = Math.max(-10000, authorProfile.karmaPoints + clampedDelta);
        const nextBadge = computeCommunityBadgeTier({
          joinedAt: authorProfile.joinedAt,
          threadCount: authorProfile.threadCount,
          commentCount: authorProfile.commentCount,
          chatCount: authorProfile.chatCount,
          karmaPoints: nextKarma,
        });
        batch.update(doc(db, 'communityProfiles', authorProfile.id), {
          karmaPoints: nextKarma,
          badgeTier: nextBadge,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createCommunityComment(
  authorProfile: CommunityProfile,
  ownerUid: string,
  threadId: string,
  body: string,
  parentId = '',
): Promise<CommunityComment> {
  const commentId = makeCommunityId('cmt');
  const path = `communityComments/${commentId}`;

  try {
    const threadRef = doc(db, 'communityThreads', threadId);
    const threadSnap = await getDoc(threadRef);
    if (!threadSnap.exists()) {
      throw new Error('Thread tidak ditemukan.');
    }
    const existingCount = Math.max(0, Math.floor(Number(threadSnap.data()?.commentCount || 0)));

    const profRef = doc(db, 'communityProfiles', authorProfile.id);
    const profSnap = await getDoc(profRef);
    const latestProf = profSnap.exists()
      ? mapCommunityProfileDoc(profSnap.id, profSnap.data() as Record<string, any>)
      : authorProfile;

    const nextCommentCount = latestProf.commentCount + 1;
    const nextKarma = latestProf.karmaPoints + 2;
    const nextBadge = computeCommunityBadgeTier({
      joinedAt: latestProf.joinedAt,
      threadCount: latestProf.threadCount,
      commentCount: nextCommentCount,
      chatCount: latestProf.chatCount,
      karmaPoints: nextKarma,
    });

    const cleanBody = body.trim().slice(0, 2500);
    const nowIso = new Date().toISOString();
    const batch = writeBatch(db);

    batch.set(doc(db, 'communityComments', commentId), {
      id: commentId,
      threadId,
      parentId: parentId.slice(0, 128),
      authorId: latestProf.id,
      createdByUid: ownerUid,
      authorHandle: latestProf.handle,
      authorDisplayName: latestProf.displayName,
      authorBadge: nextBadge,
      authorJoinedAt: latestProf.joinedAt,
      isAiAuthor: latestProf.isAiAgent,
      body: cleanBody,
      upvotes: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(threadRef, {
      commentCount: existingCount + 1,
      updatedAt: serverTimestamp(),
    });

    batch.update(profRef, {
      commentCount: nextCommentCount,
      karmaPoints: nextKarma,
      badgeTier: nextBadge,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      id: commentId,
      threadId,
      parentId: parentId.slice(0, 128),
      authorId: latestProf.id,
      createdByUid: ownerUid,
      authorHandle: latestProf.handle,
      authorDisplayName: latestProf.displayName,
      authorBadge: nextBadge,
      authorJoinedAt: latestProf.joinedAt,
      isAiAuthor: latestProf.isAiAgent,
      body: cleanBody,
      upvotes: 1,
      createdAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upvoteCommunityComment(
  commentId: string,
  currentUpvotes: number,
): Promise<void> {
  const path = `communityComments/${commentId}`;
  try {
    await updateDoc(doc(db, 'communityComments', commentId), {
      upvotes: Math.max(0, Math.floor(currentUpvotes)) + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendDiscussionMessage(
  authorProfile: CommunityProfile,
  ownerUid: string,
  payload: {
    roomId: DiscussionRoomId;
    message: string;
    replyToHandle?: string;
    replyToSnippet?: string;
  },
): Promise<DiscussionMessage> {
  const msgId = makeCommunityId('msg');
  const path = `discussionMessages/${msgId}`;

  try {
    const profRef = doc(db, 'communityProfiles', authorProfile.id);
    const profSnap = await getDoc(profRef);
    const latestProf = profSnap.exists()
      ? mapCommunityProfileDoc(profSnap.id, profSnap.data() as Record<string, any>)
      : authorProfile;

    const nextChatCount = latestProf.chatCount + 1;
    const nextKarma = latestProf.karmaPoints + 1;
    const nextBadge = computeCommunityBadgeTier({
      joinedAt: latestProf.joinedAt,
      threadCount: latestProf.threadCount,
      commentCount: latestProf.commentCount,
      chatCount: nextChatCount,
      karmaPoints: nextKarma,
    });

    const cleanMessage = payload.message.trim().slice(0, 1000);
    const cleanReplyHandle = (payload.replyToHandle || '').trim().slice(0, 40);
    const cleanReplySnippet = (payload.replyToSnippet || '').trim().slice(0, 120);
    const nowIso = new Date().toISOString();

    const batch = writeBatch(db);
    batch.set(doc(db, 'discussionMessages', msgId), {
      id: msgId,
      roomId: payload.roomId,
      authorId: latestProf.id,
      createdByUid: ownerUid,
      authorHandle: latestProf.handle,
      authorDisplayName: latestProf.displayName,
      authorBadge: nextBadge,
      authorJoinedAt: latestProf.joinedAt,
      isAiAuthor: latestProf.isAiAgent,
      replyToHandle: cleanReplyHandle,
      replyToSnippet: cleanReplySnippet,
      message: cleanMessage,
      likes: 0,
      createdAt: serverTimestamp(),
    });

    batch.update(profRef, {
      chatCount: nextChatCount,
      karmaPoints: nextKarma,
      badgeTier: nextBadge,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      id: msgId,
      roomId: payload.roomId,
      authorId: latestProf.id,
      createdByUid: ownerUid,
      authorHandle: latestProf.handle,
      authorDisplayName: latestProf.displayName,
      authorBadge: nextBadge,
      authorJoinedAt: latestProf.joinedAt,
      isAiAuthor: latestProf.isAiAgent,
      replyToHandle: cleanReplyHandle,
      replyToSnippet: cleanReplySnippet,
      message: cleanMessage,
      likes: 0,
      createdAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function likeDiscussionMessage(
  messageId: string,
  currentLikes: number,
): Promise<void> {
  const path = `discussionMessages/${messageId}`;
  try {
    await updateDoc(doc(db, 'discussionMessages', messageId), {
      likes: Math.max(0, Math.floor(currentLikes)) + 1,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistAiDiscussionBatch(
  ownerUid: string,
  aiPayload: AiDiscussResponse,
  profilesByHandle: Record<string, CommunityProfile>,
): Promise<{
  createdThreads: CommunityThread[];
  createdComments: CommunityComment[];
  createdMessages: DiscussionMessage[];
}> {
  const allProfiles = Object.values(profilesByHandle);
  const fallbackProfile = allProfiles.find((p) => p.isAiAgent) || allProfiles[0];
  if (!fallbackProfile) {
    return { createdThreads: [], createdComments: [], createdMessages: [] };
  }

  const createdThreads: CommunityThread[] = [];
  for (const t of aiPayload.newThreads) {
    const author = profilesByHandle[t.authorHandle] || fallbackProfile;
    const saved = await createCommunityThread(author, ownerUid, {
      category: t.category,
      ticker: t.ticker,
      bias: t.bias,
      title: t.title,
      body: t.body,
    });
    createdThreads.push(saved);
    profilesByHandle[author.handle] = {
      ...author,
      threadCount: author.threadCount + 1,
      karmaPoints: author.karmaPoints + 5,
    };
  }

  const createdComments: CommunityComment[] = [];
  for (const c of aiPayload.newComments) {
    const author = profilesByHandle[c.authorHandle] || fallbackProfile;
    const resolvedParentId =
      (c.parentId && c.parentId.trim()) ||
      (typeof c.parentRefIndex === 'number' && c.parentRefIndex >= 0 && createdComments[c.parentRefIndex]
        ? createdComments[c.parentRefIndex].id
        : '');
    try {
      const saved = await createCommunityComment(author, ownerUid, c.threadId, c.body, resolvedParentId);
      createdComments.push(saved);
      profilesByHandle[author.handle] = {
        ...author,
        commentCount: author.commentCount + 1,
        karmaPoints: author.karmaPoints + 2,
      };
    } catch {
      // Skip if referenced thread was deleted concurrently
    }
  }

  const createdMessages: DiscussionMessage[] = [];
  for (const m of aiPayload.newRoomMessages) {
    const author = profilesByHandle[m.authorHandle] || fallbackProfile;
    const saved = await sendDiscussionMessage(author, ownerUid, {
      roomId: m.roomId,
      message: m.message,
      replyToHandle: m.replyToHandle,
      replyToSnippet: m.replyToSnippet,
    });
    createdMessages.push(saved);
    profilesByHandle[author.handle] = {
      ...author,
      chatCount: author.chatCount + 1,
      karmaPoints: author.karmaPoints + 1,
    };
  }

  return { createdThreads, createdComments, createdMessages };
}

// ============================================================================
// Niche Knowledge Base (Zero-Quota AI Agents Insight Store)
// ============================================================================

const VALID_KNOWLEDGE_CATEGORIES: KnowledgeCategory[] = [
  'Quant & StatArb',
  'Price Action & SMC',
  'Makroekonomi',
  'Forensik Keuangan',
  'OnChain & Whale',
  'Manajemen Risiko',
  'Platform & Fitur',
  'Saham IDX & US',
  'Crypto & Komoditas',
];

function mapKnowledgeDoc(id: string, data: Record<string, any>): KnowledgeEntry {
  const category: KnowledgeCategory = VALID_KNOWLEDGE_CATEGORIES.includes(data.category)
    ? data.category
    : 'Platform & Fitur';
  const suggestedType = ['none', 'open_demo', 'open_quant', 'open_report'].includes(
    data.suggestedActionType,
  )
    ? (data.suggestedActionType as KnowledgeEntry['suggestedActionType'])
    : 'none';

  return {
    id: String(data.id || id),
    category,
    agentIds: Array.isArray(data.agentIds) ? data.agentIds.map(String) : ['alpha_quant'],
    title: String(data.title || 'Insight Trading'),
    keywords: Array.isArray(data.keywords) ? data.keywords.map(String) : ['trading'],
    summary: String(data.summary || ''),
    insightMarkdown: String(data.insightMarkdown || ''),
    actionableTips: Array.isArray(data.actionableTips) ? data.actionableTips.map(String) : [],
    relatedSymbols: Array.isArray(data.relatedSymbols) ? data.relatedSymbols.map(String) : [],
    suggestedActionType: suggestedType,
    suggestedActionSymbol: String(data.suggestedActionSymbol || ''),
    suggestedActionLabel: String(data.suggestedActionLabel || ''),
    source: String(data.source || 'Solvee Research'),
    hitCount: Math.max(0, Math.floor(Number(data.hitCount || 0))),
    isActive: typeof data.isActive === 'boolean' ? data.isActive : true,
    createdByUid: String(data.createdByUid || ''),
    createdAt: toIsoFromFirestore(data.createdAt),
    updatedAt: toIsoFromFirestore(data.updatedAt),
  };
}

function sanitizeKnowledgePayload(
  entry: Omit<KnowledgeEntry, 'createdAt' | 'updatedAt'>,
  fallbackUid: string,
) {
  const safeId = entry.id
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128) || `kb_${Date.now()}`;
  const category: KnowledgeCategory = VALID_KNOWLEDGE_CATEGORIES.includes(entry.category)
    ? entry.category
    : 'Platform & Fitur';
  const cleanAgents = (entry.agentIds || [])
    .map((a) => String(a).trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 10);
  if (cleanAgents.length === 0) cleanAgents.push('alpha_quant');

  const cleanKeywords = (entry.keywords || [])
    .map((k) => String(k).trim().toLowerCase().slice(0, 40))
    .filter(Boolean)
    .slice(0, 25);
  if (cleanKeywords.length === 0) cleanKeywords.push('trading');

  const cleanTitle = entry.title.trim().slice(0, 160);
  const safeTitle = cleanTitle.length >= 3 ? cleanTitle : 'Insight Pasar Solvee';

  const cleanSummary = entry.summary.trim().slice(0, 400);
  const safeSummary =
    cleanSummary.length >= 10
      ? cleanSummary
      : `${safeTitle} — referensi analisis terverifikasi Solvee.`;

  const cleanMarkdown = entry.insightMarkdown.trim().slice(0, 6000);
  const safeMarkdown =
    cleanMarkdown.length >= 20
      ? cleanMarkdown
      : `${safeSummary}\n\nPelajari parameter dan penerapannya langsung di Solvee Terminal.`;

  const cleanTips = (entry.actionableTips || [])
    .map((t) => String(t).trim().slice(0, 240))
    .filter(Boolean)
    .slice(0, 10);

  const cleanSymbols = (entry.relatedSymbols || [])
    .map((s) => String(s).trim().toUpperCase().slice(0, 24))
    .filter(Boolean)
    .slice(0, 10);

  const suggestedActionType = ['none', 'open_demo', 'open_quant', 'open_report'].includes(
    entry.suggestedActionType,
  )
    ? entry.suggestedActionType
    : 'none';

  const cleanSource = entry.source.trim().slice(0, 160);
  const safeSource = cleanSource.length >= 2 ? cleanSource : 'Solvee Knowledge Desk';

  const safeUid = (entry.createdByUid || fallbackUid).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);

  return {
    id: safeId,
    category,
    agentIds: cleanAgents,
    title: safeTitle,
    keywords: cleanKeywords,
    summary: safeSummary,
    insightMarkdown: safeMarkdown,
    actionableTips: cleanTips,
    relatedSymbols: cleanSymbols,
    suggestedActionType,
    suggestedActionSymbol: (entry.suggestedActionSymbol || '').trim().toUpperCase().slice(0, 24),
    suggestedActionLabel: (entry.suggestedActionLabel || '').trim().slice(0, 60),
    source: safeSource,
    hitCount: Math.max(0, Math.min(10000000, Math.floor(Number(entry.hitCount || 0)))),
    isActive: typeof entry.isActive === 'boolean' ? entry.isActive : true,
    createdByUid: safeUid,
  };
}

export async function listKnowledgeEntries(includeInactive = false): Promise<KnowledgeEntry[]> {
  const path = 'knowledgeBase';
  try {
    const q = includeInactive
      ? query(collection(db, 'knowledgeBase'), limit(100))
      : query(collection(db, 'knowledgeBase'), where('isActive', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapKnowledgeDoc(d.id, d.data() as Record<string, any>))
      .sort((a, b) => b.hitCount - a.hitCount || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function seedDefaultKnowledgeBase(
  userId: string,
  overwriteExisting = false,
): Promise<KnowledgeEntry[]> {
  const path = 'knowledgeBase';
  try {
    const existingSnap = await getDocs(query(collection(db, 'knowledgeBase'), limit(100)));
    const existingMap = new Map<string, Record<string, any>>();
    for (const d of existingSnap.docs) {
      existingMap.set(d.id, d.data() as Record<string, any>);
    }

    const batch = writeBatch(db);
    let writeCount = 0;

    for (const seed of BULLSCOPE_KNOWLEDGE_SEED) {
      const existing = existingMap.get(seed.id);
      const docRef = doc(db, 'knowledgeBase', seed.id);

      if (!existing) {
        const clean = sanitizeKnowledgePayload(
          {
            ...seed,
            hitCount: 0,
            createdByUid: userId,
          },
          userId,
        );
        batch.set(docRef, {
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        writeCount += 1;
      } else if (overwriteExisting) {
        const clean = sanitizeKnowledgePayload(
          {
            ...seed,
            hitCount: Math.max(0, Math.floor(Number(existing.hitCount || 0))),
            createdByUid: String(existing.createdByUid || userId),
          },
          userId,
        );
        batch.update(docRef, {
          category: clean.category,
          agentIds: clean.agentIds,
          title: clean.title,
          keywords: clean.keywords,
          summary: clean.summary,
          insightMarkdown: clean.insightMarkdown,
          actionableTips: clean.actionableTips,
          relatedSymbols: clean.relatedSymbols,
          suggestedActionType: clean.suggestedActionType,
          suggestedActionSymbol: clean.suggestedActionSymbol,
          suggestedActionLabel: clean.suggestedActionLabel,
          source: clean.source,
          hitCount: clean.hitCount,
          isActive: clean.isActive,
          updatedAt: serverTimestamp(),
        });
        writeCount += 1;
      }
    }

    if (writeCount > 0) {
      await batch.commit();
    }

    return await listKnowledgeEntries(true);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveKnowledgeEntry(
  entry: Omit<KnowledgeEntry, 'createdAt' | 'updatedAt' | 'createdByUid'> & { createdByUid?: string },
  isNew: boolean,
  currentUid: string,
): Promise<KnowledgeEntry> {
  const clean = sanitizeKnowledgePayload(
    {
      ...entry,
      hitCount: isNew ? 0 : Number(entry.hitCount || 0),
      createdByUid: entry.createdByUid || currentUid,
    },
    currentUid,
  );
  const path = `knowledgeBase/${clean.id}`;
  const docRef = doc(db, 'knowledgeBase', clean.id);
  const nowIso = new Date().toISOString();

  try {
    if (isNew) {
      await setDoc(docRef, {
        ...clean,
        hitCount: 0,
        createdByUid: currentUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        ...clean,
        hitCount: 0,
        createdByUid: currentUid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }

    await updateDoc(docRef, {
      category: clean.category,
      agentIds: clean.agentIds,
      title: clean.title,
      keywords: clean.keywords,
      summary: clean.summary,
      insightMarkdown: clean.insightMarkdown,
      actionableTips: clean.actionableTips,
      relatedSymbols: clean.relatedSymbols,
      suggestedActionType: clean.suggestedActionType,
      suggestedActionSymbol: clean.suggestedActionSymbol,
      suggestedActionLabel: clean.suggestedActionLabel,
      source: clean.source,
      hitCount: clean.hitCount,
      isActive: clean.isActive,
      updatedAt: serverTimestamp(),
    });

    return {
      ...clean,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function incrementKnowledgeHitCount(entryId: string): Promise<void> {
  if (!entryId || !/^[a-zA-Z0-9_-]+$/.test(entryId)) return;
  try {
    await updateDoc(doc(db, 'knowledgeBase', entryId), {
      hitCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking analytics counter; ignore transient permission/offline issues
  }
}

export async function deleteKnowledgeEntry(entryId: string): Promise<void> {
  const path = `knowledgeBase/${entryId}`;
  try {
    await deleteDoc(doc(db, 'knowledgeBase', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Registered User Profile Helpers (Invoices, Contributions & Profile Settings)
// ============================================================================

export async function listUserInvoices(userId: string): Promise<BillingInvoice[]> {
  const path = `users/${userId}/invoices`;
  try {
    const q = query(
      collection(db, 'users', userId, 'invoices'),
      where('userId', '==', userId),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          userId: String(data.userId || userId),
          planTier: 'pro' as const,
          amountIdr: Number(data.amountIdr || 0),
          paymentMethod: String(data.paymentMethod || ''),
          paymentRef: String(data.paymentRef || ''),
          status: 'paid' as const,
          createdAt: toIsoFromFirestore(data.createdAt),
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listUserCommunityThreads(userId: string): Promise<CommunityThread[]> {
  const path = 'communityThreads';
  try {
    const q = query(
      collection(db, 'communityThreads'),
      where('createdByUid', '==', userId),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCommunityThreadDoc(d.id, d.data() as Record<string, any>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listUserCommunityComments(userId: string): Promise<CommunityComment[]> {
  const path = 'communityComments';
  try {
    const q = query(
      collection(db, 'communityComments'),
      where('createdByUid', '==', userId),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCommunityCommentDoc(d.id, d.data() as Record<string, any>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateHumanCommunityProfileDetails(
  user: User,
  updates: {
    displayName: string;
    bio: string;
    personaStyle: string;
  },
): Promise<CommunityProfile> {
  const path = `communityProfiles/${user.uid}`;
  const ensured = await ensureHumanCommunityProfile(user, updates.displayName);

  const safeDisplayName =
    updates.displayName.trim().slice(0, 60).length >= 2
      ? updates.displayName.trim().slice(0, 60)
      : ensured.displayName;
  const safeBio = updates.bio.trim().slice(0, 200);
  const safePersonaStyle = updates.personaStyle.trim().slice(0, 140) || 'Anggota komunitas';

  try {
    await updateDoc(doc(db, 'communityProfiles', user.uid), {
      displayName: safeDisplayName,
      bio: safeBio,
      personaStyle: safePersonaStyle,
      updatedAt: serverTimestamp(),
    });
    const updatedProfile: CommunityProfile = {
      ...ensured,
      displayName: safeDisplayName,
      bio: safeBio,
      personaStyle: safePersonaStyle,
    };
    humanCommunityProfileCache.set(user.uid, updatedProfile);
    return updatedProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ============================================================================
// Published Autonomous & Community Technical Strategies (Direct Chart Presets)
// ============================================================================

export async function listPublishedStrategies(maxCount = 24): Promise<PublishedTechnicalStrategy[]> {
  const path = 'publishedStrategies';
  try {
    const q = query(collection(db, 'publishedStrategies'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, any>;
        return {
          id: String(data.id || d.id),
          createdByUid: String(data.createdByUid || ''),
          authorHandle: String(data.authorHandle || 'trader_ai'),
          authorDisplayName: String(data.authorDisplayName || 'Trader AI'),
          authorBadge: String(data.authorBadge || 'Analis Strategi AI'),
          title: String(data.title || ''),
          symbol: String(data.symbol || 'BTC/USDT'),
          timeframe: String(data.timeframe || '4H'),
          bias: (data.bias === 'SHORT' ? 'SHORT' : 'LONG') as 'LONG' | 'SHORT',
          patternName: String(data.patternName || ''),
          summary: String(data.summary || ''),
          reasoningBody: String(data.reasoningBody || ''),
          overlays: Array.isArray(data.overlays) ? data.overlays : ['ema9', 'ema20'],
          subPanes: Array.isArray(data.subPanes) ? data.subPanes : ['rsi'],
          entryPrice: Number(data.entryPrice || 0),
          stopLossPrice: Number(data.stopLossPrice || 0),
          takeProfitPrice: Number(data.takeProfitPrice || 0),
          confidenceText: String(data.confidenceText || 'Setup Terukur'),
          upvotes: Number(data.upvotes || 1),
          usageCount: Number(data.usageCount || 0),
          createdAt: toIsoFromFirestore(data.createdAt),
          updatedAt: toIsoFromFirestore(data.updatedAt),
        } as PublishedTechnicalStrategy;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishTechnicalStrategy(
  userId: string,
  payload: Omit<PublishedTechnicalStrategy, 'id' | 'createdByUid' | 'upvotes' | 'usageCount' | 'createdAt' | 'updatedAt'>,
): Promise<PublishedTechnicalStrategy> {
  const id = `strat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `publishedStrategies/${id}`;
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, 'publishedStrategies', id), {
      id,
      createdByUid: userId,
      authorHandle: payload.authorHandle.slice(0, 40),
      authorDisplayName: payload.authorDisplayName.slice(0, 60),
      authorBadge: payload.authorBadge.slice(0, 40),
      title: payload.title.slice(0, 160),
      symbol: payload.symbol.slice(0, 32),
      timeframe: payload.timeframe.slice(0, 16),
      bias: payload.bias,
      patternName: payload.patternName.slice(0, 80),
      summary: payload.summary.slice(0, 400),
      reasoningBody: payload.reasoningBody.slice(0, 3000),
      overlays: payload.overlays.slice(0, 10),
      subPanes: payload.subPanes.slice(0, 4),
      entryPrice: Number(payload.entryPrice),
      stopLossPrice: Number(payload.stopLossPrice),
      takeProfitPrice: Number(payload.takeProfitPrice),
      confidenceText: payload.confidenceText.slice(0, 32),
      upvotes: 1,
      usageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...payload,
      id,
      createdByUid: userId,
      upvotes: 1,
      usageCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upvotePublishedStrategy(strategy: PublishedTechnicalStrategy): Promise<PublishedTechnicalStrategy> {
  const path = `publishedStrategies/${strategy.id}`;
  const nextVotes = strategy.upvotes + 1;
  try {
    await updateDoc(doc(db, 'publishedStrategies', strategy.id), {
      upvotes: nextVotes,
      updatedAt: serverTimestamp(),
    });
    return { ...strategy, upvotes: nextVotes, updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementPublishedStrategyUsage(
  strategy: PublishedTechnicalStrategy,
): Promise<PublishedTechnicalStrategy> {
  const path = `publishedStrategies/${strategy.id}`;
  const nextUsage = strategy.usageCount + 1;
  try {
    await updateDoc(doc(db, 'publishedStrategies', strategy.id), {
      usageCount: nextUsage,
      updatedAt: serverTimestamp(),
    });
    return { ...strategy, usageCount: nextUsage, updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Autonomous Bot Trading Persistence (Config, Trades & Atomic Wallet Sync)
// ---------------------------------------------------------------------------

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function clampBotStatePayload(userId: string, state: BotStateRecord) {
  const botTotalTrades = Math.max(0, Math.round(Number(state.botTotalTrades || 0)));
  const botWinningTrades = Math.max(0, Math.min(botTotalTrades, Math.round(Number(state.botWinningTrades || 0))));
  return {
    id: 'default',
    userId,
    status: state.status,
    allocatedCapitalUsd: Math.max(0, Math.min(100_000_000_000, Number(Number(state.allocatedCapitalUsd || 0).toFixed(4)))),
    riskPerTradePct: Math.max(0.1, Math.min(25, Number(Number(state.riskPerTradePct || 1.5).toFixed(2)))),
    targetRatio: Math.max(1, Math.min(20, Number(Number(state.targetRatio || 2).toFixed(2)))),
    assetClass: state.assetClass,
    timeframe: String(state.timeframe || '15m').slice(0, 16),
    directionBias: state.directionBias,
    leverage: Math.max(1, Math.min(100, Number(state.leverage || 5))),
    maxOpenPositions: Math.max(1, Math.min(10, Math.round(Number(state.maxOpenPositions || 3)))),
    maxDailyDrawdownPct: Math.max(1, Math.min(100, Number(Number(state.maxDailyDrawdownPct || 10).toFixed(2)))),
    scanIntervalSec: Math.max(5, Math.min(300, Math.round(Number(state.scanIntervalSec || 15)))),
    autoBreakevenAt1R: Boolean(state.autoBreakevenAt1R),
    trailingStopAt15R: Boolean(state.trailingStopAt15R),
    minConfidenceScore: Math.max(0, Math.min(100, Math.round(Number(state.minConfidenceScore || 62)))),
    botRealizedPnlUsd: Number(Number(state.botRealizedPnlUsd || 0).toFixed(4)),
    botTotalTrades,
    botWinningTrades,
    dailyPnlUsd: Number(Number(state.dailyPnlUsd || 0).toFixed(4)),
    dailyDate: String(state.dailyDate || getTodayDateString()).slice(0, 16),
    consecutiveWins: Math.max(0, Math.round(Number(state.consecutiveWins || 0))),
    consecutiveLosses: Math.max(0, Math.round(Number(state.consecutiveLosses || 0))),
    bestTradeUsd: Number(Number(state.bestTradeUsd || 0).toFixed(4)),
    worstTradeUsd: Number(Number(state.worstTradeUsd || 0).toFixed(4)),
    updatedAt: serverTimestamp(),
  };
}

export async function getOrCreateBotState(
  userId: string,
  suggestedCapitalUsd = 0,
): Promise<BotStateRecord> {
  const path = `users/${userId}/botState/default`;
  const ref = doc(db, 'users', userId, 'botState', 'default');
  const today = getTodayDateString();
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      const storedDate = String(d.dailyDate || today);
      const isNewDay = storedDate !== today;
      return {
        id: 'default',
        userId,
        status: (d.status || 'idle') as BotExecutionStatus,
        allocatedCapitalUsd: Number(d.allocatedCapitalUsd ?? suggestedCapitalUsd),
        riskPerTradePct: Number(d.riskPerTradePct ?? 1.5),
        targetRatio: Number(d.targetRatio ?? 2),
        assetClass: (d.assetClass || 'all') as AssetClassFilter,
        timeframe: String(d.timeframe || '15m'),
        directionBias: (d.directionBias || 'both') as BotDirectionBias,
        leverage: Number(d.leverage ?? 5),
        maxOpenPositions: Number(d.maxOpenPositions ?? 3),
        maxDailyDrawdownPct: Number(d.maxDailyDrawdownPct ?? 10),
        scanIntervalSec: Number(d.scanIntervalSec ?? 15),
        autoBreakevenAt1R: d.autoBreakevenAt1R !== false,
        trailingStopAt15R: Boolean(d.trailingStopAt15R),
        minConfidenceScore: Number(d.minConfidenceScore ?? 62),
        botRealizedPnlUsd: Number(d.botRealizedPnlUsd ?? 0),
        botTotalTrades: Number(d.botTotalTrades ?? 0),
        botWinningTrades: Number(d.botWinningTrades ?? 0),
        dailyPnlUsd: isNewDay ? 0 : Number(d.dailyPnlUsd ?? 0),
        dailyDate: today,
        consecutiveWins: Number(d.consecutiveWins ?? 0),
        consecutiveLosses: Number(d.consecutiveLosses ?? 0),
        bestTradeUsd: Number(d.bestTradeUsd ?? 0),
        worstTradeUsd: Number(d.worstTradeUsd ?? 0),
        updatedAt: toIsoFromFirestore(d.updatedAt),
      };
    }

    const fresh: BotStateRecord = {
      id: 'default',
      userId,
      status: 'idle',
      allocatedCapitalUsd: Math.max(0, Number(suggestedCapitalUsd.toFixed(2))),
      riskPerTradePct: 1.5,
      targetRatio: 2,
      assetClass: 'all',
      timeframe: '15m',
      directionBias: 'both',
      leverage: 5,
      maxOpenPositions: 3,
      maxDailyDrawdownPct: 10,
      scanIntervalSec: 15,
      autoBreakevenAt1R: true,
      trailingStopAt15R: true,
      minConfidenceScore: 62,
      botRealizedPnlUsd: 0,
      botTotalTrades: 0,
      botWinningTrades: 0,
      dailyPnlUsd: 0,
      dailyDate: today,
      consecutiveWins: 0,
      consecutiveLosses: 0,
      bestTradeUsd: 0,
      worstTradeUsd: 0,
      updatedAt: new Date().toISOString(),
    };

    await setDoc(ref, clampBotStatePayload(userId, fresh));
    return fresh;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveBotState(
  userId: string,
  state: BotStateRecord,
): Promise<BotStateRecord> {
  const path = `users/${userId}/botState/default`;
  try {
    await setDoc(doc(db, 'users', userId, 'botState', 'default'), clampBotStatePayload(userId, state));
    return {
      ...state,
      id: 'default',
      userId,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listBotTrades(userId: string): Promise<BotTradeRecord[]> {
  const path = `users/${userId}/botTrades`;
  try {
    const q = query(
      collection(db, 'users', userId, 'botTrades'),
      where('userId', '==', userId),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          userId: String(data.userId || userId),
          symbol: String(data.symbol || ''),
          assetName: String(data.assetName || ''),
          assetClass: String(data.assetClass || ''),
          currency: (data.currency === 'IDR' ? 'IDR' : 'USD') as 'USD' | 'IDR',
          side: (data.side === 'SHORT' ? 'SHORT' : 'LONG') as 'LONG' | 'SHORT',
          status: (data.status === 'CLOSED' ? 'CLOSED' : 'OPEN') as 'OPEN' | 'CLOSED',
          leverage: Number(data.leverage || 1),
          marginUsd: Number(data.marginUsd || 0),
          notionalUsd: Number(data.notionalUsd || 0),
          quantity: Number(data.quantity || 0),
          entryPrice: Number(data.entryPrice || 0),
          markPrice: Number(data.markPrice || data.entryPrice || 0),
          stopLossPrice: Number(data.stopLossPrice || 0),
          initialStopLossPrice: Number(data.initialStopLossPrice || data.stopLossPrice || 0),
          takeProfitPrice: Number(data.takeProfitPrice || 0),
          liquidationPrice: typeof data.liquidationPrice === 'number' ? data.liquidationPrice : null,
          exitPrice: typeof data.exitPrice === 'number' ? data.exitPrice : null,
          riskUsd: Number(data.riskUsd || 0),
          targetRewardUsd: Number(data.targetRewardUsd || 0),
          targetRatio: Number(data.targetRatio || 2),
          realizedPnlUsd: typeof data.realizedPnlUsd === 'number' ? data.realizedPnlUsd : null,
          realizedRMultiple: typeof data.realizedRMultiple === 'number' ? data.realizedRMultiple : null,
          closeReason: (data.closeReason || 'ACTIVE') as BotCloseReason,
          movedToBreakeven: Boolean(data.movedToBreakeven),
          strategyPattern: String(data.strategyPattern || 'Momentum Disciplined'),
          rsiAtEntry: Number(data.rsiAtEntry ?? 50),
          timeframe: String(data.timeframe || '15m'),
          fxUsdIdr: Number(data.fxUsdIdr || 16200),
          openedAt: String(data.openedAt || new Date().toISOString()),
          closedAt: typeof data.closedAt === 'string' ? data.closedAt : null,
        };
      })
      .sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function openBotTradeBatch(
  userId: string,
  wallet: DemoAccountWallet,
  trade: BotTradeRecord,
  nextBalanceUsd: number,
): Promise<{ wallet: DemoAccountWallet; trade: BotTradeRecord }> {
  const path = `users/${userId}/botTrades/${trade.id}`;
  const batch = writeBatch(db);
  try {
    batch.set(doc(db, 'users', userId, 'botTrades', trade.id), {
      id: trade.id,
      userId,
      symbol: trade.symbol.slice(0, 32),
      assetName: trade.assetName.slice(0, 100),
      assetClass: trade.assetClass.slice(0, 32),
      currency: trade.currency,
      side: trade.side,
      status: 'OPEN',
      leverage: trade.leverage,
      marginUsd: Math.max(0.01, Number(trade.marginUsd.toFixed(4))),
      notionalUsd: Math.max(0.01, Number(trade.notionalUsd.toFixed(4))),
      quantity: trade.quantity,
      entryPrice: trade.entryPrice,
      markPrice: trade.markPrice,
      stopLossPrice: trade.stopLossPrice,
      initialStopLossPrice: trade.initialStopLossPrice,
      takeProfitPrice: trade.takeProfitPrice,
      liquidationPrice: trade.liquidationPrice ?? null,
      exitPrice: null,
      riskUsd: Number(trade.riskUsd.toFixed(4)),
      targetRewardUsd: Number(trade.targetRewardUsd.toFixed(4)),
      targetRatio: Number(trade.targetRatio.toFixed(2)),
      realizedPnlUsd: null,
      realizedRMultiple: null,
      closeReason: 'ACTIVE',
      movedToBreakeven: false,
      strategyPattern: (trade.strategyPattern || 'Quant Bot').slice(0, 100),
      rsiAtEntry: Math.max(0, Math.min(100, Number(trade.rsiAtEntry.toFixed(1)))),
      timeframe: trade.timeframe.slice(0, 16),
      fxUsdIdr: trade.fxUsdIdr,
      openedAt: trade.openedAt.slice(0, 40),
      closedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const cleanBal = Math.max(0, Number(nextBalanceUsd.toFixed(4)));
    batch.set(doc(db, 'users', userId, 'demoWallet', 'default'), {
      id: 'default',
      userId,
      balanceUsd: cleanBal,
      initialBalanceUsd: wallet.initialBalanceUsd,
      realizedPnlUsd: wallet.realizedPnlUsd,
      totalTrades: wallet.totalTrades,
      winningTrades: wallet.winningTrades,
      resetCount: wallet.resetCount,
      displayCurrency: wallet.displayCurrency || 'USD',
      updatedAt: serverTimestamp(),
    }, { merge: true });

    await batch.commit();
    return {
      wallet: { ...wallet, balanceUsd: cleanBal },
      trade,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateBotTradeStopRecord(
  userId: string,
  trade: BotTradeRecord,
): Promise<void> {
  const path = `users/${userId}/botTrades/${trade.id}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'botTrades', trade.id), {
      stopLossPrice: trade.stopLossPrice,
      markPrice: trade.markPrice,
      movedToBreakeven: trade.movedToBreakeven,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function closeBotTradeBatch(
  userId: string,
  closedTrade: BotTradeRecord,
  nextWallet: DemoAccountWallet,
  nextBotState: BotStateRecord,
): Promise<void> {
  const path = `users/${userId}/botTrades/${closedTrade.id}`;
  const batch = writeBatch(db);
  try {
    batch.update(doc(db, 'users', userId, 'botTrades', closedTrade.id), {
      status: 'CLOSED',
      markPrice: closedTrade.markPrice,
      exitPrice: closedTrade.exitPrice ?? closedTrade.markPrice,
      realizedPnlUsd: Number((closedTrade.realizedPnlUsd ?? 0).toFixed(4)),
      realizedRMultiple: Number((closedTrade.realizedRMultiple ?? 0).toFixed(2)),
      closeReason: closedTrade.closeReason,
      movedToBreakeven: closedTrade.movedToBreakeven,
      closedAt: closedTrade.closedAt ?? new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', userId, 'demoWallet', 'default'), {
      id: 'default',
      userId,
      balanceUsd: Math.max(0, Number(nextWallet.balanceUsd.toFixed(4))),
      initialBalanceUsd: nextWallet.initialBalanceUsd,
      realizedPnlUsd: Number(nextWallet.realizedPnlUsd.toFixed(4)),
      totalTrades: nextWallet.totalTrades,
      winningTrades: nextWallet.winningTrades,
      resetCount: nextWallet.resetCount,
      displayCurrency: nextWallet.displayCurrency || 'USD',
      updatedAt: serverTimestamp(),
    }, { merge: true });

    batch.set(doc(db, 'users', userId, 'botState', 'default'), clampBotStatePayload(userId, nextBotState));

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================================
// Live Trading KYC Applications & Legal Terms (ID-LEGAL-v1.0)
// ============================================================================

function mapLiveTradingApplicationDoc(id: string, d: Record<string, any>): LiveTradingApplicationRecord {
  return {
    id: String(d.id || id),
    userId: String(d.userId || ''),
    userEmail: String(d.userEmail || ''),
    fullName: String(d.fullName || ''),
    phoneNumber: String(d.phoneNumber || ''),
    birthDate: String(d.birthDate || '1995-01-01'),
    nationality: String(d.nationality || 'Indonesia'),
    country: String(d.country || 'Indonesia'),
    province: String(d.province || ''),
    city: String(d.city || ''),
    address: String(d.address || ''),
    idType: (['KTP', 'PASPOR', 'SIM'].includes(String(d.idType)) ? d.idType : 'KTP') as LiveTradingIdType,
    idNumber: String(d.idNumber || ''),
    occupation: String(d.occupation || ''),
    sourceOfFunds: String(d.sourceOfFunds || ''),
    annualIncomeRange: String(d.annualIncomeRange || ''),
    tradingExperience: String(d.tradingExperience || ''),
    riskTolerance: (['Konservatif', 'Moderat', 'Agresif'].includes(String(d.riskTolerance))
      ? d.riskTolerance
      : 'Moderat') as LiveTradingApplicationRecord['riskTolerance'],
    interestedInstruments: Array.isArray(d.interestedInstruments)
      ? d.interestedInstruments.map((x) => String(x))
      : ['Crypto'],
    initialCapitalPlan: String(d.initialCapitalPlan || ''),
    notes: String(d.notes || ''),
    termsVersion: String(d.termsVersion || 'ID-LEGAL-v1.0'),
    agreeTerms: Boolean(d.agreeTerms),
    agreeRisk: Boolean(d.agreeRisk),
    agreeNonBroker: Boolean(d.agreeNonBroker),
    agreeDataTruth: Boolean(d.agreeDataTruth),
    electronicSignature: String(d.electronicSignature || ''),
    status: (['pending', 'approved', 'rejected'].includes(String(d.status))
      ? d.status
      : 'pending') as LiveTradingApplicationStatus,
    adminNote: d.adminNote ? String(d.adminNote) : null,
    reviewedAt: d.reviewedAt ? String(d.reviewedAt) : null,
    reviewedBy: d.reviewedBy ? String(d.reviewedBy) : null,
    createdAt: toIsoFromFirestore(d.createdAt),
    updatedAt: toIsoFromFirestore(d.updatedAt),
  };
}

export async function submitLiveTradingApplication(
  user: User,
  input: Omit<
    LiveTradingApplicationRecord,
    'id' | 'userId' | 'userEmail' | 'status' | 'adminNote' | 'reviewedAt' | 'reviewedBy' | 'createdAt' | 'updatedAt'
  >,
): Promise<LiveTradingApplicationRecord> {
  const id = `lta_${user.uid.slice(0, 8)}_${Date.now()}`;
  const path = `liveTradingApplications/${id}`;
  const nowIso = new Date().toISOString();

  const instruments = Array.isArray(input.interestedInstruments) && input.interestedInstruments.length > 0
    ? input.interestedInstruments.slice(0, 6).map((x) => String(x).slice(0, 40))
    : ['Crypto'];

  const payload = {
    id,
    userId: user.uid,
    userEmail: (user.email || '').slice(0, 160),
    fullName: input.fullName.trim().slice(0, 120),
    phoneNumber: input.phoneNumber.trim().slice(0, 32),
    birthDate: input.birthDate.trim().slice(0, 10),
    nationality: input.nationality.trim().slice(0, 64),
    country: input.country.trim().slice(0, 64),
    province: input.province.trim().slice(0, 80),
    city: input.city.trim().slice(0, 80),
    address: input.address.trim().slice(0, 300),
    idType: input.idType,
    idNumber: input.idNumber.trim().slice(0, 40),
    occupation: input.occupation.trim().slice(0, 80),
    sourceOfFunds: input.sourceOfFunds.trim().slice(0, 80),
    annualIncomeRange: input.annualIncomeRange.trim().slice(0, 80),
    tradingExperience: input.tradingExperience.trim().slice(0, 80),
    riskTolerance: input.riskTolerance,
    interestedInstruments: instruments,
    initialCapitalPlan: input.initialCapitalPlan.trim().slice(0, 80),
    notes: (input.notes || '').trim().slice(0, 600),
    termsVersion: (input.termsVersion || 'ID-LEGAL-v1.0').trim().slice(0, 40),
    agreeTerms: Boolean(input.agreeTerms),
    agreeRisk: Boolean(input.agreeRisk),
    agreeNonBroker: Boolean(input.agreeNonBroker),
    agreeDataTruth: Boolean(input.agreeDataTruth),
    electronicSignature: input.electronicSignature.trim().slice(0, 120),
    status: 'pending' as LiveTradingApplicationStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'liveTradingApplications', id), payload);
    return {
      ...payload,
      adminNote: null,
      reviewedAt: null,
      reviewedBy: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserLiveTradingApplications(
  userId: string,
): Promise<LiveTradingApplicationRecord[]> {
  const path = 'liveTradingApplications';
  try {
    const q = query(
      collection(db, 'liveTradingApplications'),
      where('userId', '==', userId),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapLiveTradingApplicationDoc(d.id, d.data() as Record<string, any>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminListAllLiveTradingApplications(): Promise<LiveTradingApplicationRecord[]> {
  const path = 'liveTradingApplications';
  try {
    const q = query(collection(db, 'liveTradingApplications'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapLiveTradingApplicationDoc(d.id, d.data() as Record<string, any>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateLiveTradingApplicationStatus(
  application: LiveTradingApplicationRecord,
  status: LiveTradingApplicationStatus,
  adminEmail: string,
  adminNote?: string,
): Promise<LiveTradingApplicationRecord> {
  const path = `liveTradingApplications/${application.id}`;
  const reviewedAt = new Date().toISOString();
  const safeNote = (adminNote || '').trim().slice(0, 500) || null;
  const safeReviewer = adminEmail.trim().slice(0, 160);

  try {
    await updateDoc(doc(db, 'liveTradingApplications', application.id), {
      status,
      adminNote: safeNote,
      reviewedAt,
      reviewedBy: safeReviewer,
      updatedAt: serverTimestamp(),
    });

    if (status === 'approved' && application.userEmail) {
      try {
        const settingsRef = doc(db, 'appSettings', 'global');
        const settingsSnap = await getDoc(settingsRef);
        const existingData = settingsSnap.exists() ? (settingsSnap.data() as Record<string, any>) : {};
        const existingFeatures = (existingData.siteFeatures || {}) as Record<string, any>;
        const currentAllowlist: string[] = Array.isArray(existingFeatures.liveTradingAllowedUsers)
          ? existingFeatures.liveTradingAllowedUsers.map((x: unknown) => String(x))
          : [];
        const emailLower = application.userEmail.trim().toLowerCase();
        if (emailLower && !currentAllowlist.some((x) => x.toLowerCase() === emailLower)) {
          await updateDoc(settingsRef, {
            siteFeatures: {
              ...existingFeatures,
              liveTradingAllowedUsers: [...currentAllowlist, emailLower],
            },
            updatedBy: safeReviewer,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // AdminPanel handles updating settingsDraft separately if appSettings update fails
      }
    }

    return {
      ...application,
      status,
      adminNote: safeNote,
      reviewedAt,
      reviewedBy: safeReviewer,
      updatedAt: reviewedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ============================================================================
// Public IPO & Airdrop Moderation Queue (marketSubmissions)
// ============================================================================

function mapMarketSubmissionDoc(id: string, d: Record<string, any>): MarketSubmissionRecord {
  return {
    id: String(d.id || id),
    submissionType: (d.submissionType === 'airdrop' ? 'airdrop' : 'ipo') as MarketSubmissionType,
    status: (['pending', 'approved', 'rejected'].includes(String(d.status))
      ? d.status
      : 'pending') as MarketSubmissionStatus,
    submittedByUid: String(d.submittedByUid || ''),
    submittedByName: String(d.submittedByName || 'Komunitas Solvee'),
    title: String(d.title || ''),
    ticker: String(d.ticker || 'TBA'),
    marketOrNetwork: String(d.marketOrNetwork || ''),
    categoryOrSector: String(d.categoryOrSector || ''),
    stageOrStatus: String(d.stageOrStatus || ''),
    costOrCurrency: String(d.costOrCurrency || ''),
    numericLow: Number(d.numericLow || 0),
    numericHigh: Number(d.numericHigh || 0),
    officialUrl: String(d.officialUrl || ''),
    summary: String(d.summary || ''),
    adminNote: d.adminNote ? String(d.adminNote) : null,
    reviewedAt: d.reviewedAt ? String(d.reviewedAt) : null,
    reviewedBy: d.reviewedBy ? String(d.reviewedBy) : null,
    createdAt: toIsoFromFirestore(d.createdAt),
    updatedAt: toIsoFromFirestore(d.updatedAt),
  };
}

export async function submitMarketSubmission(input: {
  submissionType: MarketSubmissionType;
  submittedByUid: string;
  submittedByName: string;
  title: string;
  ticker: string;
  marketOrNetwork: string;
  categoryOrSector: string;
  stageOrStatus: string;
  costOrCurrency: string;
  numericLow: number;
  numericHigh: number;
  officialUrl: string;
  summary: string;
  autoApprove?: boolean;
  reviewerEmail?: string;
}): Promise<MarketSubmissionRecord> {
  const id = `msub_${input.submissionType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `marketSubmissions/${id}`;
  const nowIso = new Date().toISOString();
  const safeLow = Math.max(0, Number(input.numericLow) || 0);
  const safeHigh = Math.max(safeLow, Number(input.numericHigh) || safeLow);
  const cleanUrl = /^https?:\/\/.+$/i.test(input.officialUrl.trim())
    ? input.officialUrl.trim().slice(0, 300)
    : '';
  const approved = Boolean(input.autoApprove);

  const payload: Record<string, any> = {
    id,
    submissionType: input.submissionType,
    status: approved ? 'approved' : 'pending',
    submittedByUid: input.submittedByUid,
    submittedByName: (input.submittedByName.trim() || 'Investor').slice(0, 80),
    title: (input.title.trim() || 'Pengajuan Baru').slice(0, 120),
    ticker: (input.ticker.trim().toUpperCase() || 'TBA').slice(0, 24),
    marketOrNetwork: (input.marketOrNetwork.trim() || 'Global').slice(0, 64),
    categoryOrSector: (input.categoryOrSector.trim() || 'Umum').slice(0, 64),
    stageOrStatus: (input.stageOrStatus.trim() || 'Pending').slice(0, 64),
    costOrCurrency: input.costOrCurrency.trim().slice(0, 40),
    numericLow: safeLow,
    numericHigh: safeHigh,
    officialUrl: cleanUrl,
    summary: input.summary.trim().slice(0, 800),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (approved) {
    payload.adminNote = 'Dipublikasikan langsung oleh Admin';
    payload.reviewedAt = nowIso;
    payload.reviewedBy = (input.reviewerEmail || 'Admin').slice(0, 160);
  }

  try {
    await setDoc(doc(db, 'marketSubmissions', id), payload);
    return {
      id,
      submissionType: input.submissionType,
      status: approved ? 'approved' : 'pending',
      submittedByUid: input.submittedByUid,
      submittedByName: payload.submittedByName,
      title: payload.title,
      ticker: payload.ticker,
      marketOrNetwork: payload.marketOrNetwork,
      categoryOrSector: payload.categoryOrSector,
      stageOrStatus: payload.stageOrStatus,
      costOrCurrency: payload.costOrCurrency,
      numericLow: safeLow,
      numericHigh: safeHigh,
      officialUrl: cleanUrl,
      summary: payload.summary,
      adminNote: approved ? payload.adminNote : null,
      reviewedAt: approved ? nowIso : null,
      reviewedBy: approved ? payload.reviewedBy : null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listApprovedMarketSubmissions(
  submissionType: MarketSubmissionType,
): Promise<MarketSubmissionRecord[]> {
  const path = 'marketSubmissions';
  try {
    const q = query(
      collection(db, 'marketSubmissions'),
      where('status', '==', 'approved'),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapMarketSubmissionDoc(d.id, d.data() as Record<string, any>))
      .filter((item) => item.submissionType === submissionType)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listUserMarketSubmissions(
  userId: string,
  submissionType?: MarketSubmissionType,
): Promise<MarketSubmissionRecord[]> {
  const path = 'marketSubmissions';
  try {
    const q = query(
      collection(db, 'marketSubmissions'),
      where('submittedByUid', '==', userId),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapMarketSubmissionDoc(d.id, d.data() as Record<string, any>))
      .filter((item) => !submissionType || item.submissionType === submissionType)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminListAllMarketSubmissions(): Promise<MarketSubmissionRecord[]> {
  const path = 'marketSubmissions';
  try {
    const q = query(collection(db, 'marketSubmissions'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapMarketSubmissionDoc(d.id, d.data() as Record<string, any>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateMarketSubmissionStatus(
  submission: MarketSubmissionRecord,
  status: MarketSubmissionStatus,
  adminEmail: string,
  adminNote?: string,
): Promise<MarketSubmissionRecord> {
  const path = `marketSubmissions/${submission.id}`;
  const reviewedAt = new Date().toISOString();
  const safeNote = (adminNote || '').trim().slice(0, 500) || null;
  const safeReviewer = adminEmail.trim().slice(0, 160);
  try {
    await updateDoc(doc(db, 'marketSubmissions', submission.id), {
      status,
      adminNote: safeNote,
      reviewedAt,
      reviewedBy: safeReviewer,
      updatedAt: serverTimestamp(),
    });
    return {
      ...submission,
      status,
      adminNote: safeNote,
      reviewedAt,
      reviewedBy: safeReviewer,
      updatedAt: reviewedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteMarketSubmission(submissionId: string): Promise<void> {
  const path = `marketSubmissions/${submissionId}`;
  try {
    await deleteDoc(doc(db, 'marketSubmissions', submissionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export const COMPETITION_MAX_HUMANS_PER_DAY = 15;

function mapCompetitionEntryDoc(id: string, data: Record<string, any>): CompetitionEntryDoc {
  return {
    id: String(data.id || id),
    roundDate: String(data.roundDate || ''),
    userId: String(data.userId || ''),
    displayName: String(data.displayName || 'Trader'),
    participantType: 'human',
    primarySymbol: String(data.primarySymbol || 'BTC/USDT'),
    assetClass: (data.assetClass || 'crypto') as CompetitionAssetClass,
    strategyName: String(data.strategyName || 'Strategi Kustom'),
    strategyStyle: String(data.strategyStyle || 'Intraday'),
    strategySummary: String(data.strategySummary || ''),
    timeframe: String(data.timeframe || '15m'),
    bias: (data.bias === 'SHORT' ? 'SHORT' : 'LONG') as TradeSide,
    leverage: Math.max(1, Math.min(50, Math.round(Number(data.leverage) || 1))),
    riskPercent: Math.max(0.1, Math.min(20, Number(data.riskPercent) || 1)),
    targetRatio: Math.max(0.5, Math.min(15, Number(data.targetRatio) || 2)),
    initialCapitalUsd: Math.max(100, Number(data.initialCapitalUsd) || 10000),
    currentEquityUsd: Math.max(0, Number(data.currentEquityUsd) || Number(data.initialCapitalUsd) || 10000),
    roiPct: Number(data.roiPct || 0),
    winRatePct: Number(data.winRatePct || 0),
    totalTrades: Math.max(0, Math.round(Number(data.totalTrades) || 0)),
    maxDrawdownPct: Math.max(0, Number(data.maxDrawdownPct) || 0),
    profitFactor: Math.max(0, Number(data.profitFactor) || 0),
    createdAt:
      data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
    updatedAt:
      data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : undefined,
  };
}

export function subscribeCompetitionEntriesForRound(
  roundDate: string,
  onEntries: (entries: CompetitionEntryDoc[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(
    collection(db, 'competitionEntries'),
    where('roundDate', '==', roundDate),
    limit(COMPETITION_MAX_HUMANS_PER_DAY),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapCompetitionEntryDoc(d.id, d.data() as Record<string, any>))
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      onEntries(items);
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

export interface RegisterCompetitionEntryInput {
  displayName: string;
  contact: string;
  primarySymbol: string;
  assetClass: CompetitionAssetClass;
  strategyName: string;
  strategyStyle: string;
  strategySummary: string;
  timeframe: string;
  bias: TradeSide;
  leverage: number;
  riskPercent: number;
  targetRatio: number;
  initialCapitalUsd: number;
}

export async function registerCompetitionEntry(
  user: User,
  roundDate: string,
  input: RegisterCompetitionEntryInput,
): Promise<CompetitionEntryDoc> {
  const entryId = `${roundDate}_${user.uid}`;
  const roundRef = doc(db, 'competitionRounds', roundDate);
  const entryRef = doc(db, 'competitionEntries', entryId);
  const contactRef = doc(db, 'competitionEntries', entryId, 'private', 'contact');

  const safeDisplayName = input.displayName.trim().slice(0, 60);
  const safeContact = input.contact.trim().slice(0, 160);
  const safeSymbol = input.primarySymbol.trim().toUpperCase().slice(0, 24);
  const safeStrategyName = input.strategyName.trim().slice(0, 80);
  const safeStrategyStyle = input.strategyStyle.trim().slice(0, 50);
  const safeSummary = input.strategySummary.trim().slice(0, 320);
  const safeTimeframe = input.timeframe.trim().slice(0, 8);
  const safeBias: TradeSide = input.bias === 'SHORT' ? 'SHORT' : 'LONG';
  const safeLeverage = Math.max(1, Math.min(50, Math.round(Number(input.leverage) || 1)));
  const safeRisk = Math.max(0.1, Math.min(20, Number(input.riskPercent) || 1));
  const safeTargetRatio = Math.max(0.5, Math.min(15, Number(input.targetRatio) || 2));
  const safeCapital = Math.max(100, Math.min(10000000, Number(input.initialCapitalUsd) || 10000));

  try {
    await runTransaction(db, async (tx) => {
      const [existingEntry, roundSnap] = await Promise.all([
        tx.get(entryRef),
        tx.get(roundRef),
      ]);
      if (existingEntry.exists()) {
        throw new Error('ALREADY_REGISTERED_TODAY');
      }
      const currentCount = roundSnap.exists() ? Number(roundSnap.data()?.humanCount || 0) : 0;
      if (currentCount >= COMPETITION_MAX_HUMANS_PER_DAY) {
        throw new Error('DAILY_LIMIT_REACHED');
      }

      tx.set(entryRef, {
        id: entryId,
        roundDate,
        userId: user.uid,
        displayName: safeDisplayName,
        participantType: 'human',
        primarySymbol: safeSymbol,
        assetClass: input.assetClass,
        strategyName: safeStrategyName,
        strategyStyle: safeStrategyStyle,
        strategySummary: safeSummary,
        timeframe: safeTimeframe,
        bias: safeBias,
        leverage: safeLeverage,
        riskPercent: safeRisk,
        targetRatio: safeTargetRatio,
        initialCapitalUsd: safeCapital,
        currentEquityUsd: safeCapital,
        roiPct: 0,
        winRatePct: 0,
        totalTrades: 0,
        maxDrawdownPct: 0,
        profitFactor: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(contactRef, {
        userId: user.uid,
        contact: safeContact,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (!roundSnap.exists()) {
        tx.set(roundRef, {
          roundDate,
          humanCount: 1,
          maxHumans: COMPETITION_MAX_HUMANS_PER_DAY,
          lastEntryId: entryId,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(roundRef, {
          humanCount: currentCount + 1,
          lastEntryId: entryId,
          updatedAt: serverTimestamp(),
        });
      }
    });

    const nowIso = new Date().toISOString();
    return {
      id: entryId,
      roundDate,
      userId: user.uid,
      displayName: safeDisplayName,
      participantType: 'human',
      primarySymbol: safeSymbol,
      assetClass: input.assetClass,
      strategyName: safeStrategyName,
      strategyStyle: safeStrategyStyle,
      strategySummary: safeSummary,
      timeframe: safeTimeframe,
      bias: safeBias,
      leverage: safeLeverage,
      riskPercent: safeRisk,
      targetRatio: safeTargetRatio,
      initialCapitalUsd: safeCapital,
      currentEquityUsd: safeCapital,
      roiPct: 0,
      winRatePct: 0,
      totalTrades: 0,
      maxDrawdownPct: 0,
      profitFactor: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'ALREADY_REGISTERED_TODAY' || error.message === 'DAILY_LIMIT_REACHED')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `competitionEntries/${entryId}`);
  }
}

export async function updateCompetitionEntryStrategy(
  entryId: string,
  updates: {
    displayName: string;
    primarySymbol: string;
    assetClass: CompetitionAssetClass;
    strategyName: string;
    strategyStyle: string;
    strategySummary: string;
    timeframe: string;
    bias: TradeSide;
    leverage: number;
    riskPercent: number;
    targetRatio: number;
  },
): Promise<void> {
  const path = `competitionEntries/${entryId}`;
  try {
    await updateDoc(doc(db, 'competitionEntries', entryId), {
      displayName: updates.displayName.trim().slice(0, 60),
      primarySymbol: updates.primarySymbol.trim().toUpperCase().slice(0, 24),
      assetClass: updates.assetClass,
      strategyName: updates.strategyName.trim().slice(0, 80),
      strategyStyle: updates.strategyStyle.trim().slice(0, 50),
      strategySummary: updates.strategySummary.trim().slice(0, 320),
      timeframe: updates.timeframe.trim().slice(0, 8),
      bias: updates.bias === 'SHORT' ? 'SHORT' : 'LONG',
      leverage: Math.max(1, Math.min(50, Math.round(Number(updates.leverage) || 1))),
      riskPercent: Math.max(0.1, Math.min(20, Number(updates.riskPercent) || 1)),
      targetRatio: Math.max(0.5, Math.min(15, Number(updates.targetRatio) || 2)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
