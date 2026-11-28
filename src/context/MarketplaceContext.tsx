import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  DEMO_SELLER_UIDS,
  SEED_APPLICATIONS,
  SEED_BANNERS,
  SEED_COMMISSION_RULES,
  SEED_COMPLAINTS,
  SEED_COUPONS,
  SEED_DELIVERY_ZONES,
  SEED_NOTIFICATIONS,
  SEED_ORDERS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
  SEED_SALONS,
  SEED_SALON_BOOKINGS,
  SEED_SETTLEMENTS,
  SEED_STORES,
  SEED_SUBORDERS,
} from '../shared/marketplaceSeed';
import type {
  AppRoute,
  ApprovalStatus,
  Banner,
  BeautyBoxStatus,
  BeautyBoxSubscription,
  BeautyBoxTierId,
  BeautyQuizAnswers,
  BusinessType,
  CartItem,
  CommissionRule,
  Complaint,
  Coupon,
  DeliveryModel,
  DeliveryZone,
  Locale,
  LoyaltyRedemption,
  MarketplaceCategory,
  MarketplaceNotification,
  MarketplaceUser,
  Order,
  PaymentMethod,
  PharmacyVerificationStatus,
  Product,
  Review,
  RoutineTimeOfDay,
  RoutineTrack,
  Salon,
  SalonBooking,
  SalonBookingStatus,
  SalonVisitMode,
  SavedAddress,
  SellerApplication,
  SettlementRecord,
  SettlementStatus,
  Store,
  Suborder,
  SuborderStatus,
  UserRole,
  UserRoutineItem,
} from '../shared/marketplaceTypes';
import {
  checkProductPurchaseEligibility,
  checkSalonReviewEligibility,
  computeCustomerLoyaltySummary,
  computeNextBeautyBoxDispatchDate,
  computeSalonBookingTotal,
  computeSalonRatingSummary,
  getBeautyBoxTier,
  groupCartByVendor,
  isSalonSlotBooked,
  LOYALTY_REWARD_CATALOG,
  moveRoutineItemSlot,
  normalizeRoutineOrders,
  reorderRoutineItem,
  slugifyStoreName,
  validateProductCompliance,
  type MultiVendorCheckoutSummary,
  type ParsedCsvProductRow,
} from '../utils/marketplaceLogic';

function formatTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString().slice(0, 10);
  }
  if (typeof val === 'string' && val.length >= 10) {
    return val.slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function parseHashRoute(hash: string): AppRoute {
  const clean = hash.replace(/^#/, '') || '/';
  const [pathname, queryStr] = clean.split('?');
  const params = new URLSearchParams(queryStr ?? '');

  if (pathname.startsWith('/store/')) {
    const slug = decodeURIComponent(pathname.replace('/store/', '').replace(/\/$/, ''));
    if (slug) return { page: 'storefront', slug };
  }
  if (pathname === '/stores') {
    const type = params.get('type') as BusinessType | 'All' | null;
    return { page: 'stores', filterType: type ?? 'All' };
  }
  if (pathname === '/pharmacy') {
    return { page: 'pharmacy' };
  }
  if (pathname === '/salons') {
    return { page: 'salons', salonId: params.get('salon') ?? undefined };
  }
  if (pathname === '/quiz') {
    return { page: 'quiz' };
  }
  if (pathname === '/beauty-box') {
    return { page: 'beauty-box' };
  }
  if (pathname === '/shop') {
    return {
      page: 'shop',
      department: (params.get('department') as 'beauty' | 'pharmacy' | 'all') ?? 'all',
      category: params.get('category') ?? undefined,
      productId: params.get('product') ?? undefined,
    };
  }
  if (pathname === '/sell') return { page: 'sell' };
  if (pathname === '/account') return { page: 'account', tab: params.get('tab') ?? undefined };
  if (pathname === '/seller-dashboard') return { page: 'seller-dashboard', tab: params.get('tab') ?? undefined };
  if (pathname === '/pharmacy-portal') return { page: 'pharmacy-portal', tab: params.get('tab') ?? undefined };
  if (pathname === '/admin') return { page: 'admin', tab: params.get('tab') ?? undefined };
  return { page: 'home' };
}

function routeToHash(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return '#/';
    case 'stores':
      return route.filterType && route.filterType !== 'All'
        ? `#/stores?type=${encodeURIComponent(route.filterType)}`
        : '#/stores';
    case 'storefront':
      return `#/store/${encodeURIComponent(route.slug)}`;
    case 'shop': {
      const p = new URLSearchParams();
      if (route.department && route.department !== 'all') p.set('department', route.department);
      if (route.category) p.set('category', route.category);
      if (route.productId) p.set('product', route.productId);
      const q = p.toString();
      return q ? `#/shop?${q}` : '#/shop';
    }
    case 'pharmacy':
      return '#/pharmacy';
    case 'salons':
      return route.salonId ? `#/salons?salon=${encodeURIComponent(route.salonId)}` : '#/salons';
    case 'quiz':
      return '#/quiz';
    case 'beauty-box':
      return '#/beauty-box';
    case 'sell':
      return '#/sell';
    case 'account':
      return route.tab ? `#/account?tab=${encodeURIComponent(route.tab)}` : '#/account';
    case 'seller-dashboard':
      return route.tab
        ? `#/seller-dashboard?tab=${encodeURIComponent(route.tab)}`
        : '#/seller-dashboard';
    case 'pharmacy-portal':
      return route.tab
        ? `#/pharmacy-portal?tab=${encodeURIComponent(route.tab)}`
        : '#/pharmacy-portal';
    case 'admin':
      return route.tab ? `#/admin?tab=${encodeURIComponent(route.tab)}` : '#/admin';
  }
}

const DEFAULT_DEMO_USER: MarketplaceUser = {
  uid: DEMO_SELLER_UIDS.customerDemo,
  displayName: 'Salma El-Sherif (Demo)',
  email: 'salma@glowly.demo',
  phone: '+20 101 552 8419',
  role: 'customer',
  preferredLocale: 'en',
  addresses: [
    {
      id: 'addr-zamalek',
      label: 'Home — Zamalek',
      recipientName: 'Salma El-Sherif',
      phone: '+20 101 552 8419',
      governorate: 'Cairo',
      city: 'Zamalek',
      streetAddress: '18 Hassan Sabry St, Apt 4B, Zamalek',
      isDefault: true,
    },
    {
      id: 'addr-newcairo',
      label: 'Office — New Cairo',
      recipientName: 'Salma El-Sherif',
      phone: '+20 101 552 8419',
      governorate: 'Cairo',
      city: 'New Cairo',
      streetAddress: 'Building 4, Cairo Festival City Business Park',
      isDefault: false,
    },
  ],
  wishlistIds: ['prod-nb-niacinamide', 'prod-shifa-dermo-balm', 'prod-mb-velvet-lip'],
  savedStoreIds: ['store-nour-beauty', 'store-al-shifa-pharmacy'],
  routineItems: [
    {
      id: 'rtn-seed-am-1',
      productId: 'prod-nb-cleanser',
      timeOfDay: 'morning',
      track: 'skincare',
      stepOrder: 1,
      note: '60-second gentle lukewarm cleanse',
    },
    {
      id: 'rtn-seed-am-2',
      productId: 'prod-nb-niacinamide',
      timeOfDay: 'morning',
      track: 'skincare',
      stepOrder: 2,
      note: '3 drops on damp skin before SPF',
    },
    {
      id: 'rtn-seed-am-3',
      productId: 'prod-nb-spf',
      timeOfDay: 'morning',
      track: 'skincare',
      stepOrder: 3,
      note: 'Two-finger amount across face & neck',
    },
    {
      id: 'rtn-seed-am-mk-1',
      productId: 'prod-mb-velvet-lip',
      timeOfDay: 'morning',
      track: 'makeup',
      stepOrder: 1,
      note: 'Blot once for soft-focus rose tint',
    },
    {
      id: 'rtn-seed-pm-1',
      productId: 'prod-nb-cleanser',
      timeOfDay: 'evening',
      track: 'skincare',
      stepOrder: 1,
      note: 'Dissolves daily SPF cleanly',
    },
    {
      id: 'rtn-seed-pm-2',
      productId: 'prod-shifa-dermo-balm',
      timeOfDay: 'evening',
      track: 'skincare',
      stepOrder: 2,
      note: 'Thin soothing seal over dry areas',
    },
  ],
  beautyQuizAnswers: undefined,
  beautyBoxSubscription: undefined,
  isDemoPreview: true,
};

const QUIZ_STORAGE_KEY = 'glowly_beauty_quiz_answers_v1';

function readStoredQuizAnswers(): BeautyQuizAnswers | undefined {
  try {
    const raw = localStorage.getItem(QUIZ_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<BeautyQuizAnswers>;
    if (!parsed.skinType || !Array.isArray(parsed.goals) || parsed.goals.length === 0) {
      return undefined;
    }
    return {
      skinType: parsed.skinType,
      goals: parsed.goals.slice(0, 3),
      climate: parsed.climate ?? 'mixed',
      formulaPreference: parsed.formulaPreference ?? 'balanced_mix',
      budget: parsed.budget ?? 'complete',
    };
  } catch {
    return undefined;
  }
}

function mergeById<T extends { id: string }>(seed: T[], remote: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of seed) map.set(item.id, item);
  for (const item of remote) map.set(item.id, item);
  return Array.from(map.values());
}

export interface CheckoutFormInput {
  customerName: string;
  customerPhone: string;
  governorate: string;
  address: string;
  paymentMethod: PaymentMethod;
  couponCode: string;
}

export interface BookSalonAppointmentInput {
  salonId: string;
  serviceId: string;
  specialistName?: string;
  appointmentDate: string;
  timeSlot: string;
  visitMode: SalonVisitMode;
  customerName: string;
  customerPhone: string;
  governorate?: string;
  homeAddress?: string;
  notes?: string;
}

export interface MarketplaceContextValue {
  route: AppRoute;
  navigate: (route: AppRoute) => void;
  locale: Locale;
  setLocale: (loc: Locale) => void;
  toggleLocale: () => void;

  // Auth & Role Preview
  firebaseUser: User | null;
  authReady: boolean;
  currentUser: MarketplaceUser;
  activePortalRole: UserRole;
  activeSellerStoreId: string;
  switchPreviewPortal: (role: UserRole, storeId?: string) => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;

  // Core Entities
  stores: Store[];
  products: Product[];
  applications: SellerApplication[];
  orders: Order[];
  suborders: Suborder[];
  settlements: SettlementRecord[];
  commissionRules: CommissionRule[];
  deliveryZones: DeliveryZone[];
  coupons: Coupon[];
  banners: Banner[];
  reviews: Review[];
  complaints: Complaint[];
  notifications: MarketplaceNotification[];
  salons: Salon[];
  salonBookings: SalonBooking[];
  loyaltyRedemptions: LoyaltyRedemption[];

  // Cart & Compare & Drawers
  cart: CartItem[];
  cartSummary: MultiVendorCheckoutSummary;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  couponInput: string;
  setCouponInput: (code: string) => void;
  compareIds: string[];
  compareOpen: boolean;
  setCompareOpen: (open: boolean) => void;
  addToCart: (productId: string, quantity?: number, selectedVariant?: string) => void;
  updateCartQuantity: (productId: string, quantity: number, selectedVariant?: string) => void;
  removeFromCart: (productId: string, selectedVariant?: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  toggleSavedStore: (storeId: string) => Promise<void>;
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;

  // Customer Actions
  placeMultiVendorOrder: (
    input: CheckoutFormInput,
  ) => Promise<{ order: Order; suborders: Suborder[] } | null>;
  cancelSuborderAsCustomer: (suborderId: string) => Promise<void>;
  saveAddress: (addr: Omit<SavedAddress, 'id'> & { id?: string }) => Promise<void>;
  deleteAddress: (addressId: string) => Promise<void>;
  submitReview: (
    targetType: 'product' | 'store' | 'salon',
    targetId: string,
    rating: number,
    comment: string,
    options?: {
      suborderId?: string;
      verifiedPurchase?: boolean;
      purchasedVariant?: string;
      serviceName?: string;
    },
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteReview: (reviewId: string) => Promise<void>;
  submitComplaint: (input: { suborderId?: string; storeName?: string; subject: string; message: string }) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  bookSalonAppointment: (
    input: BookSalonAppointmentInput,
  ) => Promise<{ ok: boolean; booking?: SalonBooking; error?: string }>;
  cancelSalonBooking: (bookingId: string) => Promise<void>;
  toggleSalonBookingReminder: (bookingId: string) => Promise<void>;
  redeemLoyaltyReward: (
    rewardId: string,
  ) => Promise<{ ok: boolean; redemption?: LoyaltyRedemption; error?: string }>;
  applyLoyaltyVoucherToBag: (couponCode: string) => void;
  addProductToRoutine: (
    productId: string,
    timeOfDay: RoutineTimeOfDay,
    track: RoutineTrack,
    note?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  removeRoutineItem: (itemId: string) => Promise<void>;
  reorderUserRoutineItem: (itemId: string, direction: 'up' | 'down') => Promise<void>;
  moveUserRoutineItem: (
    itemId: string,
    targetTimeOfDay: RoutineTimeOfDay,
    targetTrack: RoutineTrack,
  ) => Promise<void>;
  updateRoutineItemNote: (itemId: string, note: string) => Promise<void>;
  saveBeautyQuizAnswers: (answers: BeautyQuizAnswers) => Promise<void>;
  subscribeToBeautyBox: (input: {
    tierId: BeautyBoxTierId;
    deliveryDayOfMonth: number;
    addressId?: string;
    addressSummary: string;
    governorate: string;
    paymentMethod: PaymentMethod;
    includePharmacyMinis: boolean;
    includeMakeupSamples: boolean;
  }) => Promise<void>;
  updateBeautyBoxPreferences: (
    patch: Partial<
      Pick<
        BeautyBoxSubscription,
        | 'tierId'
        | 'deliveryDayOfMonth'
        | 'addressId'
        | 'addressSummary'
        | 'governorate'
        | 'paymentMethod'
        | 'includePharmacyMinis'
        | 'includeMakeupSamples'
      >
    >,
  ) => Promise<void>;
  setBeautyBoxStatus: (status: BeautyBoxStatus) => Promise<void>;
  toggleSkipBeautyBoxMonth: (monthKey: string) => Promise<void>;

  // Onboarding ("Sell on Glowly")
  submitSellerApplication: (
    app: Omit<SellerApplication, 'id' | 'applicantUid' | 'status' | 'createdAt'>,
  ) => Promise<SellerApplication>;

  // Seller & Pharmacy Actions
  createVendorProduct: (
    storeId: string,
    payload: Omit<
      Product,
      'id' | 'storeId' | 'sellerUid' | 'storeName' | 'rating' | 'reviewCount' | 'moderationStatus' | 'createdAt' | 'prescriptionRequired'
    > & { prescriptionRequired?: boolean },
  ) => Promise<{ ok: boolean; error?: string; product?: Product }>;
  bulkImportCsvProducts: (storeId: string, rows: ParsedCsvProductRow[]) => Promise<number>;
  updateVendorProduct: (productId: string, patch: Partial<Product>) => Promise<void>;
  deleteVendorProduct: (productId: string) => Promise<void>;
  advanceSuborderStatus: (
    suborderId: string,
    status: SuborderStatus,
    courierName?: string,
    trackingCode?: string,
  ) => Promise<void>;
  updateStoreProfile: (storeId: string, patch: Partial<Store>) => Promise<void>;
  createVendorCoupon: (
    storeId: string,
    payload: { code: string; title: string; discountPercent: number; minSpendEgp: number },
  ) => Promise<void>;

  // Admin Governance Actions
  reviewSellerApplication: (
    appId: string,
    decision: 'approved' | 'rejected',
    notes?: string,
  ) => Promise<void>;
  updateStoreGovernance: (
    storeId: string,
    patch: {
      approvalStatus?: ApprovalStatus;
      pharmacyVerificationStatus?: PharmacyVerificationStatus;
      featured?: boolean;
    },
  ) => Promise<void>;
  moderateProduct: (
    productId: string,
    patch: { moderationStatus?: 'pending' | 'approved' | 'rejected'; featured?: boolean },
  ) => Promise<void>;
  saveCommissionRule: (rule: Omit<CommissionRule, 'id' | 'updatedAt'> & { id?: string }) => Promise<void>;
  toggleCommissionRule: (ruleId: string, active: boolean) => Promise<void>;
  updateSettlementStatus: (settlementId: string, status: SettlementStatus) => Promise<void>;
  saveDeliveryZone: (zone: DeliveryZone) => Promise<void>;
  saveBanner: (banner: Banner) => Promise<void>;
  saveAdminCoupon: (coupon: Omit<Coupon, 'id'> & { id?: string }) => Promise<void>;
  updateComplaintStatus: (
    complaintId: string,
    status: Complaint['status'],
    resolutionNote?: string,
  ) => Promise<void>;
  syncSeedToFirestore: () => Promise<void>;

  // Toast
  toast: { message: string; tone: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute(window.location.hash));
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = localStorage.getItem('glowly_locale');
    return saved === 'ar' ? 'ar' : 'en';
  });

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<MarketplaceUser>(() => ({
    ...DEFAULT_DEMO_USER,
    beautyQuizAnswers: readStoredQuizAnswers(),
  }));
  const [previewRoleOverride, setPreviewRoleOverride] = useState<UserRole | null>(null);
  const [activeSellerStoreId, setActiveSellerStoreId] = useState<string>('store-nour-beauty');

  const [stores, setStores] = useState<Store[]>(SEED_STORES);
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [applications, setApplications] = useState<SellerApplication[]>(SEED_APPLICATIONS);
  const [orders, setOrders] = useState<Order[]>(SEED_ORDERS);
  const [suborders, setSuborders] = useState<Suborder[]>(SEED_SUBORDERS);
  const [settlements, setSettlements] = useState<SettlementRecord[]>(SEED_SETTLEMENTS);
  const [commissionRules, setCommissionRules] = useState<CommissionRule[]>(SEED_COMMISSION_RULES);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>(SEED_DELIVERY_ZONES);
  const [coupons, setCoupons] = useState<Coupon[]>(SEED_COUPONS);
  const [banners, setBanners] = useState<Banner[]>(SEED_BANNERS);
  const [reviews, setReviews] = useState<Review[]>(SEED_REVIEWS);
  const [complaints, setComplaints] = useState<Complaint[]>(SEED_COMPLAINTS);
  const [notifications, setNotifications] = useState<MarketplaceNotification[]>(SEED_NOTIFICATIONS);
  const [salons] = useState<Salon[]>(SEED_SALONS);
  const [salonBookings, setSalonBookings] = useState<SalonBooking[]>(SEED_SALON_BOOKINGS);
  const [loyaltyRedemptions, setLoyaltyRedemptions] = useState<LoyaltyRedemption[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem('glowly_mv_cart');
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' | 'info' } | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Sync RTL / LTR direction & language attribute
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('glowly_locale', locale);
  }, [locale]);

  const setLocale = useCallback((loc: Locale) => setLocaleState(loc), []);
  const toggleLocale = useCallback(() => setLocaleState((prev) => (prev === 'en' ? 'ar' : 'en')), []);

  // Persist cart locally
  useEffect(() => {
    try {
      localStorage.setItem('glowly_mv_cart', JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  // Hash routing listener
  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
      setCartOpen(false);
      setSearchOpen(false);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    const nextHash = routeToHash(nextRoute);
    setCartOpen(false);
    setSearchOpen(false);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Hydrate public Firestore marketplace collections cleanly
  const loadPublicFirestoreData = useCallback(async () => {
    try {
      const [storesSnap, prodSnap, zonesSnap, cpnSnap, bnrSnap, revSnap, commSnap] = await Promise.all([
        getDocs(query(collection(db, 'stores'), where('approvalStatus', '==', 'approved'))),
        getDocs(query(collection(db, 'products'), where('moderationStatus', '==', 'approved'))),
        getDocs(query(collection(db, 'deliveryZones'), where('active', '==', true))),
        getDocs(query(collection(db, 'coupons'), where('active', '==', true))),
        getDocs(query(collection(db, 'banners'), where('active', '==', true))),
        getDocs(query(collection(db, 'reviews'), where('rating', '>=', 1))),
        getDocs(query(collection(db, 'commissions'), where('active', '==', true))),
      ]);

      if (!storesSnap.empty) {
        const remoteStores = storesSnap.docs.map((d) => {
          const x = d.data();
          return {
            ...x,
            id: d.id,
            createdAt: formatTimestamp(x.createdAt),
          } as Store;
        });
        setStores((prev) => mergeById(prev, remoteStores));
      }

      if (!prodSnap.empty) {
        const remoteProds = prodSnap.docs.map((d) => {
          const x = d.data();
          return {
            ...x,
            id: d.id,
            variants: Array.isArray(x.variants) ? x.variants : [],
            createdAt: formatTimestamp(x.createdAt),
          } as Product;
        });
        setProducts((prev) => mergeById(prev, remoteProds));
      }

      if (!zonesSnap.empty) {
        const remoteZones = zonesSnap.docs.map((d) => ({ ...d.data(), id: d.id } as DeliveryZone));
        setDeliveryZones((prev) => mergeById(prev, remoteZones));
      }
      if (!cpnSnap.empty) {
        const remoteCoupons = cpnSnap.docs.map((d) => ({ ...d.data(), id: d.id } as Coupon));
        setCoupons((prev) => mergeById(prev, remoteCoupons));
      }
      if (!bnrSnap.empty) {
        const remoteBanners = bnrSnap.docs.map((d) => ({ ...d.data(), id: d.id } as Banner));
        setBanners((prev) => mergeById(prev, remoteBanners));
      }
      if (!revSnap.empty) {
        const remoteRevs = revSnap.docs.map((d) => {
          const x = d.data();
          return { ...x, id: d.id, createdAt: formatTimestamp(x.createdAt) } as Review;
        });
        setReviews((prev) => mergeById(prev, remoteRevs));
      }
      if (!commSnap.empty) {
        const remoteRules = commSnap.docs.map((d) => {
          const x = d.data();
          return { ...x, id: d.id, updatedAt: formatTimestamp(x.updatedAt) } as CommissionRule;
        });
        setCommissionRules((prev) => mergeById(prev, remoteRules));
      }
    } catch (err) {
      console.warn('Public Firestore hydration skipped or unavailable:', err);
    }
  }, []);

  useEffect(() => {
    void loadPublicFirestoreData();
  }, [loadPublicFirestoreData]);

  // Firebase Auth listener & user profile bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUserProfile({
          ...DEFAULT_DEMO_USER,
          beautyQuizAnswers: readStoredQuizAnswers(),
        });
        setAuthReady(true);
        return;
      }

      const isBootstrapAdmin =
        fbUser.emailVerified && fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

      try {
        const userRef = doc(db, 'users', fbUser.uid);
        const privRef = doc(db, 'users', fbUser.uid, 'private', 'profile');
        const [pubSnap, privSnap] = await Promise.all([getDoc(userRef), getDoc(privRef)]);

        let resolvedRole: UserRole = isBootstrapAdmin ? 'admin' : 'customer';
        let storeId: string | undefined;

        if (!pubSnap.exists()) {
          await setDoc(userRef, {
            uid: fbUser.uid,
            displayName: fbUser.displayName || 'Glowly Member',
            role: resolvedRole,
            preferredLocale: locale,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = pubSnap.data();
          resolvedRole = isBootstrapAdmin ? 'admin' : ((data.role as UserRole) || 'customer');
          storeId = typeof data.storeId === 'string' ? data.storeId : undefined;
        }

        let addresses: SavedAddress[] = DEFAULT_DEMO_USER.addresses;
        let wishlistIds: string[] = [];
        let savedStoreIds: string[] = [];
        let routineItems: UserRoutineItem[] = [];
        let beautyQuizAnswers: BeautyQuizAnswers | undefined = readStoredQuizAnswers();
        let beautyBoxSubscription: BeautyBoxSubscription | undefined;
        let phone = '';

        if (!privSnap.exists()) {
          await setDoc(privRef, {
            uid: fbUser.uid,
            email: fbUser.email || '',
            phone: '',
            addresses: DEFAULT_DEMO_USER.addresses,
            wishlistIds: [],
            savedStoreIds: [],
            routineItems: [],
            ...(beautyQuizAnswers ? { beautyQuizAnswers } : {}),
            updatedAt: serverTimestamp(),
          });
        } else {
          const p = privSnap.data();
          addresses = Array.isArray(p.addresses) ? (p.addresses as SavedAddress[]) : [];
          wishlistIds = Array.isArray(p.wishlistIds) ? (p.wishlistIds as string[]) : [];
          savedStoreIds = Array.isArray(p.savedStoreIds) ? (p.savedStoreIds as string[]) : [];
          routineItems = Array.isArray(p.routineItems) ? (p.routineItems as UserRoutineItem[]) : [];
          if (p.beautyQuizAnswers && typeof p.beautyQuizAnswers === 'object') {
            beautyQuizAnswers = p.beautyQuizAnswers as BeautyQuizAnswers;
          }
          if (p.beautyBoxSubscription && typeof p.beautyBoxSubscription === 'object') {
            beautyBoxSubscription = p.beautyBoxSubscription as BeautyBoxSubscription;
          }
          phone = typeof p.phone === 'string' ? p.phone : '';
        }

        setUserProfile({
          uid: fbUser.uid,
          displayName: fbUser.displayName || 'Glowly Member',
          email: fbUser.email || '',
          phone,
          role: resolvedRole,
          preferredLocale: locale,
          storeId,
          addresses,
          wishlistIds,
          savedStoreIds,
          routineItems,
          beautyQuizAnswers,
          beautyBoxSubscription,
          isDemoPreview: false,
        });

        if (storeId) setActiveSellerStoreId(storeId);

        // Hydrate private role-scoped Firestore records
        if (resolvedRole === 'admin') {
          const [
            allStoresSnap,
            allProdsSnap,
            allAppsSnap,
            allOrdSnap,
            allSubSnap,
            allSetSnap,
            allCmpSnap,
            allBookingsSnap,
            allRedemptionsSnap,
          ] = await Promise.all([
            getDocs(collection(db, 'stores')),
            getDocs(collection(db, 'products')),
            getDocs(collection(db, 'sellerApplications')),
            getDocs(collection(db, 'orders')),
            getDocs(collection(db, 'suborders')),
            getDocs(collection(db, 'settlements')),
            getDocs(collection(db, 'complaints')),
            getDocs(collection(db, 'salonBookings')),
            getDocs(collection(db, 'loyaltyRedemptions')),
          ]);

          if (!allStoresSnap.empty) {
            setStores((prev) =>
              mergeById(
                prev,
                allStoresSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as Store)),
              ),
            );
          }
          if (!allProdsSnap.empty) {
            setProducts((prev) =>
              mergeById(
                prev,
                allProdsSnap.docs.map((d) => ({ ...d.data(), id: d.id, variants: d.data().variants ?? [], createdAt: formatTimestamp(d.data().createdAt) } as Product)),
              ),
            );
          }
          if (!allAppsSnap.empty) {
            setApplications((prev) =>
              mergeById(
                prev,
                allAppsSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as SellerApplication)),
              ),
            );
          }
          if (!allOrdSnap.empty) {
            setOrders((prev) =>
              mergeById(
                prev,
                allOrdSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as Order)),
              ),
            );
          }
          if (!allSubSnap.empty) {
            setSuborders((prev) =>
              mergeById(
                prev,
                allSubSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt), updatedAt: formatTimestamp(d.data().updatedAt) } as Suborder)),
              ),
            );
          }
          if (!allSetSnap.empty) {
            setSettlements((prev) =>
              mergeById(
                prev,
                allSetSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as SettlementRecord)),
              ),
            );
          }
          if (!allCmpSnap.empty) {
            setComplaints((prev) =>
              mergeById(
                prev,
                allCmpSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as Complaint)),
              ),
            );
          }
          if (!allBookingsSnap.empty) {
            setSalonBookings((prev) =>
              mergeById(
                prev,
                allBookingsSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as SalonBooking)),
              ),
            );
          }
          if (!allRedemptionsSnap.empty) {
            setLoyaltyRedemptions((prev) =>
              mergeById(
                prev,
                allRedemptionsSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as LoyaltyRedemption)),
              ),
            );
          }
        } else {
          // Customer / Seller own scoped queries
          const [myOrdSnap, myCustSubSnap, myAppsSnap, myCmpSnap, myBookingsSnap, myRedemptionsSnap] =
            await Promise.all([
              getDocs(query(collection(db, 'orders'), where('customerUid', '==', fbUser.uid))),
              getDocs(query(collection(db, 'suborders'), where('customerUid', '==', fbUser.uid))),
              getDocs(query(collection(db, 'sellerApplications'), where('applicantUid', '==', fbUser.uid))),
              getDocs(query(collection(db, 'complaints'), where('customerUid', '==', fbUser.uid))),
              getDocs(query(collection(db, 'salonBookings'), where('customerUid', '==', fbUser.uid))),
              getDocs(query(collection(db, 'loyaltyRedemptions'), where('customerUid', '==', fbUser.uid))),
            ]);

          if (!myOrdSnap.empty) {
            setOrders((prev) =>
              mergeById(
                prev,
                myOrdSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as Order)),
              ),
            );
          }
          if (!myCustSubSnap.empty) {
            setSuborders((prev) =>
              mergeById(
                prev,
                myCustSubSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt), updatedAt: formatTimestamp(d.data().updatedAt) } as Suborder)),
              ),
            );
          }
          if (!myAppsSnap.empty) {
            setApplications((prev) =>
              mergeById(
                prev,
                myAppsSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as SellerApplication)),
              ),
            );
          }
          if (!myCmpSnap.empty) {
            setComplaints((prev) =>
              mergeById(
                prev,
                myCmpSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as Complaint)),
              ),
            );
          }
          if (!myBookingsSnap.empty) {
            setSalonBookings((prev) =>
              mergeById(
                prev,
                myBookingsSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as SalonBooking)),
              ),
            );
          }
          if (!myRedemptionsSnap.empty) {
            setLoyaltyRedemptions((prev) =>
              mergeById(
                prev,
                myRedemptionsSnap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: formatTimestamp(d.data().createdAt) } as LoyaltyRedemption)),
              ),
            );
          }
        }
      } catch (err) {
        console.warn('Firestore user profile sync note:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, [locale]);

  const activePortalRole: UserRole = previewRoleOverride ?? userProfile.role;

  const switchPreviewPortal = useCallback(
    (role: UserRole, storeId?: string) => {
      setPreviewRoleOverride(role);
      if (role === 'pharmacy') {
        setActiveSellerStoreId(storeId || 'store-al-shifa-pharmacy');
        navigate({ page: 'pharmacy-portal' });
      } else if (role === 'seller') {
        setActiveSellerStoreId(storeId || 'store-nour-beauty');
        navigate({ page: 'seller-dashboard' });
      } else if (role === 'admin') {
        navigate({ page: 'admin' });
      } else {
        navigate({ page: 'account' });
      }
    },
    [navigate],
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setPreviewRoleOverride(null);
      showToast('Signed in with Google — live Firebase persistence active.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      showToast(msg, 'error');
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    try {
      await firebaseSignOut(auth);
      setPreviewRoleOverride(null);
      showToast('Signed out cleanly.');
      navigate({ page: 'home' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-out failed.';
      showToast(msg, 'error');
    }
  }, [navigate, showToast]);

  const effectiveCoupons = useMemo<Coupon[]>(() => {
    const activeUid = firebaseUser?.uid ?? userProfile.uid;
    const loyaltyCoupons: Coupon[] = loyaltyRedemptions
      .filter((r) => r.customerUid === activeUid && r.status === 'active')
      .map((r) => ({
        id: r.id,
        code: r.couponCode,
        title: locale === 'ar' ? r.titleAr : r.titleEn,
        discountPercent: r.discountPercent,
        minSpendEgp: r.minSpendEgp,
        active: true,
      }));
    return [...coupons, ...loyaltyCoupons];
  }, [coupons, firebaseUser?.uid, locale, loyaltyRedemptions, userProfile.uid]);

  const cartSummary = useMemo(
    () => groupCartByVendor(cart, products, stores, commissionRules, effectiveCoupons, couponInput),
    [cart, products, stores, commissionRules, effectiveCoupons, couponInput],
  );

  const addToCart = useCallback(
    (productId: string, quantity = 1, selectedVariant?: string) => {
      const prod = products.find((p) => p.id === productId);
      if (!prod) return;
      if (prod.stock <= 0) {
        showToast('This product is currently out of stock.', 'error');
        return;
      }
      const variantLabel = selectedVariant ?? prod.variants[0]?.label;
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === productId && i.selectedVariant === variantLabel,
        );
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: Math.min(prod.stock, copy[idx].quantity + quantity) };
          return copy;
        }
        return [...prev, { productId, storeId: prod.storeId, quantity, selectedVariant: variantLabel }];
      });
      showToast(
        locale === 'ar'
          ? `تمت إضافة ${prod.nameAr} من ${prod.storeName}`
          : `Added ${prod.nameEn} from ${prod.storeName}`,
      );
    },
    [locale, products, showToast],
  );

  const updateCartQuantity = useCallback(
    (productId: string, quantity: number, selectedVariant?: string) => {
      if (quantity <= 0) {
        setCart((prev) =>
          prev.filter((i) => !(i.productId === productId && i.selectedVariant === selectedVariant)),
        );
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && i.selectedVariant === selectedVariant
            ? { ...i, quantity: Math.min(20, quantity) }
            : i,
        ),
      );
    },
    [],
  );

  const removeFromCart = useCallback((productId: string, selectedVariant?: string) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.selectedVariant === selectedVariant)),
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setCouponInput('');
  }, []);

  const persistPrivateProfilePatch = useCallback(
    async (patch: Partial<MarketplaceUser>) => {
      if (!firebaseUser) return;
      try {
        const privRef = doc(db, 'users', firebaseUser.uid, 'private', 'profile');
        const nextQuiz = patch.beautyQuizAnswers ?? userProfile.beautyQuizAnswers;
        const nextBox = patch.beautyBoxSubscription ?? userProfile.beautyBoxSubscription;
        const payload: Record<string, unknown> = {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          phone: patch.phone ?? userProfile.phone ?? '',
          addresses: patch.addresses ?? userProfile.addresses,
          wishlistIds: patch.wishlistIds ?? userProfile.wishlistIds,
          savedStoreIds: patch.savedStoreIds ?? userProfile.savedStoreIds,
          routineItems: patch.routineItems ?? userProfile.routineItems,
          updatedAt: serverTimestamp(),
        };
        if (nextQuiz) {
          payload.beautyQuizAnswers = {
            skinType: nextQuiz.skinType,
            goals: nextQuiz.goals.slice(0, 3),
            climate: nextQuiz.climate,
            formulaPreference: nextQuiz.formulaPreference,
            budget: nextQuiz.budget,
          };
        }
        if (nextBox) {
          const sanitizedBox: Record<string, unknown> = {
            status: nextBox.status,
            tierId: nextBox.tierId,
            monthlyPriceEgp: nextBox.monthlyPriceEgp,
            deliveryDayOfMonth: nextBox.deliveryDayOfMonth,
            nextDispatchDate: nextBox.nextDispatchDate,
            addressSummary: nextBox.addressSummary.slice(0, 350),
            governorate: nextBox.governorate.slice(0, 80),
            paymentMethod: nextBox.paymentMethod,
            includePharmacyMinis: Boolean(nextBox.includePharmacyMinis),
            includeMakeupSamples: Boolean(nextBox.includeMakeupSamples),
            skippedMonths: (nextBox.skippedMonths ?? []).slice(0, 12),
            subscribedAt: nextBox.subscribedAt.slice(0, 30),
            updatedAt: nextBox.updatedAt.slice(0, 30),
          };
          if (nextBox.addressId) {
            sanitizedBox.addressId = nextBox.addressId.slice(0, 128);
          }
          payload.beautyBoxSubscription = sanitizedBox;
        }
        await setDoc(privRef, payload, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}/private/profile`);
      }
    },
    [firebaseUser, userProfile],
  );

  const saveBeautyQuizAnswers = useCallback(
    async (answers: BeautyQuizAnswers) => {
      const normalized: BeautyQuizAnswers = {
        skinType: answers.skinType,
        goals: answers.goals.length > 0 ? answers.goals.slice(0, 3) : ['glow'],
        climate: answers.climate,
        formulaPreference: answers.formulaPreference,
        budget: answers.budget,
      };
      try {
        localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // ignore storage quota errors
      }
      setUserProfile((prev) => ({ ...prev, beautyQuizAnswers: normalized }));
      if (firebaseUser) {
        await persistPrivateProfilePatch({ beautyQuizAnswers: normalized });
      }
    },
    [firebaseUser, persistPrivateProfilePatch],
  );

  const subscribeToBeautyBox = useCallback(
    async (input: {
      tierId: BeautyBoxTierId;
      deliveryDayOfMonth: number;
      addressId?: string;
      addressSummary: string;
      governorate: string;
      paymentMethod: PaymentMethod;
      includePharmacyMinis: boolean;
      includeMakeupSamples: boolean;
    }) => {
      const tier = getBeautyBoxTier(input.tierId);
      const todayIso = new Date().toISOString().slice(0, 10);
      const safeDay = Math.min(28, Math.max(1, Math.round(input.deliveryDayOfMonth)));
      const nextDispatchDate = computeNextBeautyBoxDispatchDate(safeDay, []);
      const subscription: BeautyBoxSubscription = {
        status: 'active',
        tierId: tier.id,
        monthlyPriceEgp: tier.monthlyPriceEgp,
        deliveryDayOfMonth: safeDay,
        nextDispatchDate,
        ...(input.addressId ? { addressId: input.addressId } : {}),
        addressSummary: input.addressSummary.trim().slice(0, 350),
        governorate: input.governorate.trim().slice(0, 80) || 'Cairo',
        paymentMethod: input.paymentMethod,
        includePharmacyMinis: Boolean(input.includePharmacyMinis),
        includeMakeupSamples: Boolean(input.includeMakeupSamples),
        skippedMonths: [],
        subscribedAt: userProfile.beautyBoxSubscription?.subscribedAt ?? todayIso,
        updatedAt: todayIso,
      };
      setUserProfile((prev) => ({ ...prev, beautyBoxSubscription: subscription }));
      if (firebaseUser) {
        await persistPrivateProfilePatch({ beautyBoxSubscription: subscription });
      }
      showToast(
        locale === 'ar'
          ? `تم تفعيل اشتراك ${tier.nameAr} الشهري! موعد أول شحنة: ${nextDispatchDate}.`
          : `Subscribed to ${tier.nameEn}! Your first travel-sized box ships on ${nextDispatchDate}.`,
      );
    },
    [firebaseUser, locale, persistPrivateProfilePatch, showToast, userProfile.beautyBoxSubscription?.subscribedAt],
  );

  const updateBeautyBoxPreferences = useCallback(
    async (
      patch: Partial<
        Pick<
          BeautyBoxSubscription,
          | 'tierId'
          | 'deliveryDayOfMonth'
          | 'addressId'
          | 'addressSummary'
          | 'governorate'
          | 'paymentMethod'
          | 'includePharmacyMinis'
          | 'includeMakeupSamples'
        >
      >,
    ) => {
      const current = userProfile.beautyBoxSubscription;
      if (!current) return;
      const nextTierId = patch.tierId ?? current.tierId;
      const tier = getBeautyBoxTier(nextTierId);
      const nextDay = Math.min(
        28,
        Math.max(1, Math.round(patch.deliveryDayOfMonth ?? current.deliveryDayOfMonth)),
      );
      const nextDispatchDate = computeNextBeautyBoxDispatchDate(nextDay, current.skippedMonths);
      const todayIso = new Date().toISOString().slice(0, 10);
      const updated: BeautyBoxSubscription = {
        ...current,
        ...patch,
        tierId: tier.id,
        monthlyPriceEgp: tier.monthlyPriceEgp,
        deliveryDayOfMonth: nextDay,
        nextDispatchDate,
        updatedAt: todayIso,
      };
      setUserProfile((prev) => ({ ...prev, beautyBoxSubscription: updated }));
      if (firebaseUser) {
        await persistPrivateProfilePatch({ beautyBoxSubscription: updated });
      }
      showToast(
        locale === 'ar'
          ? 'تم تحديث تفضيلات صندوق الجمال الشهري.'
          : 'Monthly Beauty Box preferences updated.',
      );
    },
    [firebaseUser, locale, persistPrivateProfilePatch, showToast, userProfile.beautyBoxSubscription],
  );

  const setBeautyBoxStatus = useCallback(
    async (status: BeautyBoxStatus) => {
      const current = userProfile.beautyBoxSubscription;
      if (!current) return;
      const todayIso = new Date().toISOString().slice(0, 10);
      const updated: BeautyBoxSubscription = {
        ...current,
        status,
        nextDispatchDate:
          status === 'active'
            ? computeNextBeautyBoxDispatchDate(current.deliveryDayOfMonth, current.skippedMonths)
            : current.nextDispatchDate,
        updatedAt: todayIso,
      };
      setUserProfile((prev) => ({ ...prev, beautyBoxSubscription: updated }));
      if (firebaseUser) {
        await persistPrivateProfilePatch({ beautyBoxSubscription: updated });
      }
      const msg =
        status === 'paused'
          ? locale === 'ar'
            ? 'تم إيقاف اشتراك صندوق الجمال مؤقتاً.'
            : 'Beauty Box subscription paused.'
          : status === 'cancelled'
            ? locale === 'ar'
              ? 'تم إلغاء اشتراك صندوق الجمال.'
              : 'Beauty Box subscription cancelled.'
            : locale === 'ar'
              ? 'تم استئناف اشتراك صندوق الجمال الشهري.'
              : 'Beauty Box subscription resumed!';
      showToast(msg);
    },
    [firebaseUser, locale, persistPrivateProfilePatch, showToast, userProfile.beautyBoxSubscription],
  );

  const toggleSkipBeautyBoxMonth = useCallback(
    async (monthKey: string) => {
      const current = userProfile.beautyBoxSubscription;
      if (!current) return;
      const alreadySkipped = current.skippedMonths.includes(monthKey);
      const nextSkipped = alreadySkipped
        ? current.skippedMonths.filter((m) => m !== monthKey)
        : [...current.skippedMonths, monthKey].slice(0, 12);
      const nextDispatchDate = computeNextBeautyBoxDispatchDate(
        current.deliveryDayOfMonth,
        nextSkipped,
      );
      const todayIso = new Date().toISOString().slice(0, 10);
      const updated: BeautyBoxSubscription = {
        ...current,
        skippedMonths: nextSkipped,
        nextDispatchDate,
        updatedAt: todayIso,
      };
      setUserProfile((prev) => ({ ...prev, beautyBoxSubscription: updated }));
      if (firebaseUser) {
        await persistPrivateProfilePatch({ beautyBoxSubscription: updated });
      }
      showToast(
        alreadySkipped
          ? locale === 'ar'
            ? `تمت إعادة جدولة شحنة ${monthKey}.`
            : `Reinstated your ${monthKey} Beauty Box shipment.`
          : locale === 'ar'
            ? `تم تخطي شحنة ${monthKey}. الشحنة القادمة: ${nextDispatchDate}.`
            : `Skipped ${monthKey}. Next box ships on ${nextDispatchDate}.`,
      );
    },
    [firebaseUser, locale, persistPrivateProfilePatch, showToast, userProfile.beautyBoxSubscription],
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const exists = userProfile.wishlistIds.includes(productId);
      const next = exists
        ? userProfile.wishlistIds.filter((id) => id !== productId)
        : [productId, ...userProfile.wishlistIds];
      setUserProfile((prev) => ({ ...prev, wishlistIds: next }));
      if (firebaseUser) await persistPrivateProfilePatch({ wishlistIds: next });
      showToast(exists ? 'Removed from wishlist.' : 'Saved to wishlist.');
    },
    [firebaseUser, persistPrivateProfilePatch, showToast, userProfile.wishlistIds],
  );

  const toggleSavedStore = useCallback(
    async (storeId: string) => {
      const exists = userProfile.savedStoreIds.includes(storeId);
      const next = exists
        ? userProfile.savedStoreIds.filter((id) => id !== storeId)
        : [storeId, ...userProfile.savedStoreIds];
      setUserProfile((prev) => ({ ...prev, savedStoreIds: next }));
      if (firebaseUser) await persistPrivateProfilePatch({ savedStoreIds: next });
      showToast(exists ? 'Removed store from saved list.' : 'Store saved to your favorites.');
    },
    [firebaseUser, persistPrivateProfilePatch, showToast, userProfile.savedStoreIds],
  );

  const addProductToRoutine = useCallback(
    async (
      productId: string,
      timeOfDay: RoutineTimeOfDay,
      track: RoutineTrack,
      note?: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      const prod = products.find((p) => p.id === productId);
      if (!prod) {
        return { ok: false, error: 'Product not found.' };
      }
      if (userProfile.routineItems.length >= 40) {
        const error =
          locale === 'ar'
            ? 'وصلت للحد الأقصى (40 خطوة) في روتينك.'
            : 'You have reached the 40-step routine limit.';
        showToast(error, 'error');
        return { ok: false, error };
      }

      const duplicate = userProfile.routineItems.some(
        (item) =>
          item.productId === productId &&
          item.timeOfDay === timeOfDay &&
          item.track === track,
      );
      if (duplicate) {
        const error =
          locale === 'ar'
            ? 'هذا المنتج موجود بالفعل في نفس الخطوة والوقت.'
            : 'This product is already in that routine slot.';
        showToast(error, 'info');
        return { ok: false, error };
      }

      const bucketCount = userProfile.routineItems.filter(
        (item) => item.timeOfDay === timeOfDay && item.track === track,
      ).length;
      const trimmedNote = note?.trim().slice(0, 140);
      const newItem: UserRoutineItem = {
        id: makeId('rtn'),
        productId,
        timeOfDay,
        track,
        stepOrder: bucketCount + 1,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      };
      const next = normalizeRoutineOrders([...userProfile.routineItems, newItem]);
      setUserProfile((prev) => ({ ...prev, routineItems: next }));
      if (firebaseUser) await persistPrivateProfilePatch({ routineItems: next });

      const slotLabel =
        locale === 'ar'
          ? `${timeOfDay === 'morning' ? 'صباحي' : 'مسائي'} · ${track === 'skincare' ? 'العناية بالبشرة' : 'المكياج'}`
          : `${timeOfDay === 'morning' ? 'Morning' : 'Evening'} ${track === 'skincare' ? 'Skincare' : 'Makeup'}`;
      showToast(
        locale === 'ar'
          ? `تمت إضافة ${prod.nameAr} إلى روتينك (${slotLabel}).`
          : `Added ${prod.nameEn} to ${slotLabel}.`,
      );
      return { ok: true };
    },
    [firebaseUser, locale, persistPrivateProfilePatch, products, showToast, userProfile.routineItems],
  );

  const removeRoutineItem = useCallback(
    async (itemId: string) => {
      const next = normalizeRoutineOrders(
        userProfile.routineItems.filter((item) => item.id !== itemId),
      );
      setUserProfile((prev) => ({ ...prev, routineItems: next }));
      if (firebaseUser) await persistPrivateProfilePatch({ routineItems: next });
      showToast(locale === 'ar' ? 'تمت إزالة المنتج من روتينك.' : 'Removed step from your routine.');
    },
    [firebaseUser, locale, persistPrivateProfilePatch, showToast, userProfile.routineItems],
  );

  const reorderUserRoutineItem = useCallback(
    async (itemId: string, direction: 'up' | 'down') => {
      const next = reorderRoutineItem(userProfile.routineItems, itemId, direction);
      if (next === userProfile.routineItems) return;
      setUserProfile((prev) => ({ ...prev, routineItems: next }));
      if (firebaseUser) await persistPrivateProfilePatch({ routineItems: next });
    },
    [firebaseUser, persistPrivateProfilePatch, userProfile.routineItems],
  );

  const moveUserRoutineItem = useCallback(
    async (itemId: string, targetTimeOfDay: RoutineTimeOfDay, targetTrack: RoutineTrack) => {
      const res = moveRoutineItemSlot(userProfile.routineItems, itemId, targetTimeOfDay, targetTrack);
      if (res.duplicate) {
        showToast(
          locale === 'ar'
            ? 'هذا المنتج موجود بالفعل في الروتين المستهدف.'
            : 'This product is already in that target routine.',
          'info',
        );
        return;
      }
      setUserProfile((prev) => ({ ...prev, routineItems: res.items }));
      if (firebaseUser) await persistPrivateProfilePatch({ routineItems: res.items });
      const slotLabel =
        locale === 'ar'
          ? `${targetTimeOfDay === 'morning' ? 'الصباح' : 'المساء'} (${targetTrack === 'skincare' ? 'بشرة' : 'مكياج'})`
          : `${targetTimeOfDay === 'morning' ? 'Morning' : 'Evening'} ${targetTrack === 'skincare' ? 'Skincare' : 'Makeup'}`;
      showToast(
        locale === 'ar' ? `تم النقل إلى ${slotLabel}.` : `Moved step to ${slotLabel}.`,
      );
    },
    [firebaseUser, locale, persistPrivateProfilePatch, showToast, userProfile.routineItems],
  );

  const updateRoutineItemNote = useCallback(
    async (itemId: string, note: string) => {
      const trimmed = note.trim().slice(0, 140);
      const next = userProfile.routineItems.map((item) => {
        if (item.id !== itemId) return item;
        if (!trimmed) {
          const { note: _removed, ...rest } = item;
          return rest;
        }
        return { ...item, note: trimmed };
      });
      setUserProfile((prev) => ({ ...prev, routineItems: next }));
      if (firebaseUser) await persistPrivateProfilePatch({ routineItems: next });
      showToast(locale === 'ar' ? 'تم حفظ ملاحظة الخطوة.' : 'Routine note saved.');
    },
    [firebaseUser, locale, persistPrivateProfilePatch, showToast, userProfile.routineItems],
  );

  const toggleCompare = useCallback(
    (productId: string) => {
      setCompareIds((prev) => {
        if (prev.includes(productId)) {
          return prev.filter((id) => id !== productId);
        }
        if (prev.length >= 4) {
          showToast('You can compare up to 4 products at once.', 'info');
          return prev;
        }
        return [...prev, productId];
      });
    },
    [showToast],
  );

  const clearCompare = useCallback(() => setCompareIds([]), []);

  // Multi-Vendor Unified Checkout -> 1 Parent Order + N Vendor Suborders + N Settlements
  const placeMultiVendorOrder = useCallback(
    async (input: CheckoutFormInput) => {
      const summary = groupCartByVendor(
        cart,
        products,
        stores,
        commissionRules,
        effectiveCoupons,
        input.couponCode,
      );
      if (summary.groups.length === 0) {
        showToast('Your shopping bag is empty.', 'error');
        return null;
      }

      const today = new Date().toISOString().slice(0, 10);
      const parentOrderId = makeId('ORD');
      const generatedSuborders: Suborder[] = [];
      const generatedSettlements: SettlementRecord[] = [];
      const customerUid = firebaseUser?.uid ?? userProfile.uid;

      summary.groups.forEach((grp, idx) => {
        const subId = `${parentOrderId}-V${idx + 1}`;
        const setId = `SET-${subId}`;

        const sub: Suborder = {
          id: subId,
          parentOrderId,
          customerUid,
          sellerUid: grp.store.ownerUid,
          storeId: grp.store.id,
          storeName: grp.store.nameEn,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone.trim(),
          governorate: input.governorate,
          address: input.address.trim(),
          items: grp.lines.map((l) => ({
            productId: l.product.id,
            nameEn: l.product.nameEn,
            nameAr: l.product.nameAr,
            sku: l.product.sku,
            unitPriceEgp: l.unitPriceEgp,
            quantity: l.cartItem.quantity,
            selectedVariant: l.cartItem.selectedVariant,
            imageUrl: l.product.imageUrl,
          })),
          subtotalEgp: grp.subtotalEgp,
          discountEgp: grp.discountEgp,
          deliveryFeeEgp: grp.deliveryFeeEgp,
          commissionRatePercent: grp.commissionRatePercent,
          commissionEgp: grp.commissionEgp,
          netSellerAmountEgp: grp.netSellerAmountEgp,
          deliveryModel: grp.store.deliveryModel,
          courierName:
            grp.store.deliveryModel === 'Seller Delivery'
              ? `${grp.store.nameEn} Dispatch (Demo)`
              : grp.store.deliveryModel === 'Marketplace Delivery'
                ? 'Glowly Fleet Dispatch (Demo)'
                : 'Egypt Express Courier (Demo)',
          trackingCode: `TRK-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          status: 'Pending',
          createdAt: today,
          updatedAt: today,
        };
        generatedSuborders.push(sub);

        generatedSettlements.push({
          id: setId,
          suborderId: subId,
          sellerUid: grp.store.ownerUid,
          storeId: grp.store.id,
          storeName: grp.store.nameEn,
          grossAmountEgp: grp.subtotalEgp,
          discountEgp: grp.discountEgp,
          commissionEgp: grp.commissionEgp,
          deliveryFeeEgp: grp.deliveryFeeEgp,
          refundEgp: 0,
          netSellerAmountEgp: grp.netSellerAmountEgp,
          status: 'Pending Clearance',
          createdAt: today,
        });
      });

      const parentOrder: Order = {
        id: parentOrderId,
        customerUid,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        governorate: input.governorate,
        address: input.address.trim(),
        paymentMethod: input.paymentMethod,
        couponCode: summary.appliedCoupon?.code,
        subtotalEgp: summary.subtotalEgp,
        discountEgp: summary.discountEgp,
        totalDeliveryFeeEgp: summary.totalDeliveryFeeEgp,
        grandTotalEgp: summary.grandTotalEgp,
        suborderIds: generatedSuborders.map((s) => s.id),
        status: 'Pending',
        createdAt: today,
      };

      // Atomic Firestore writeBatch when signed in
      if (firebaseUser) {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'orders', parentOrder.id), {
            ...parentOrder,
            couponCode: parentOrder.couponCode ?? '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          for (const sub of generatedSuborders) {
            batch.set(doc(db, 'suborders', sub.id), {
              ...sub,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          for (const st of generatedSettlements) {
            batch.set(doc(db, 'settlements', st.id), {
              ...st,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `orders/${parentOrder.id}`);
        }
      }

      // Mark redeemed loyalty voucher as used if applied on this order
      const appliedCode = summary.appliedCoupon?.code?.toUpperCase();
      const matchedVoucher = appliedCode
        ? loyaltyRedemptions.find(
            (r) =>
              r.customerUid === customerUid &&
              r.status === 'active' &&
              r.couponCode.toUpperCase() === appliedCode,
          )
        : undefined;

      if (matchedVoucher) {
        if (firebaseUser && matchedVoucher.customerUid === firebaseUser.uid) {
          try {
            await updateDoc(doc(db, 'loyaltyRedemptions', matchedVoucher.id), {
              status: 'used',
              usedOrderId: parentOrder.id,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            console.warn('Firestore loyalty voucher consumption fallback:', err);
          }
        }
        setLoyaltyRedemptions((prev) =>
          prev.map((r) =>
            r.id === matchedVoucher.id
              ? { ...r, status: 'used', usedOrderId: parentOrder.id }
              : r,
          ),
        );
      }

      // Decrement local visible stock
      setProducts((prev) =>
        prev.map((p) => {
          const cartQty = cart
            .filter((ci) => ci.productId === p.id)
            .reduce((s, ci) => s + ci.quantity, 0);
          return cartQty > 0 ? { ...p, stock: Math.max(0, p.stock - cartQty) } : p;
        }),
      );

      setOrders((prev) => [parentOrder, ...prev]);
      setSuborders((prev) => [...generatedSuborders, ...prev]);
      setSettlements((prev) => [...generatedSettlements, ...prev]);
      setNotifications((prev) => [
        {
          id: makeId('notif'),
          recipientUid: customerUid,
          title: `Order #${parentOrder.id} placed`,
          body: `Split into ${generatedSuborders.length} independent vendor suborder(s) totaling EGP ${parentOrder.grandTotalEgp.toLocaleString('en-US')}.`,
          category: 'Order',
          read: false,
          createdAt: today,
        },
        ...prev,
      ]);

      clearCart();
      showToast(`Order #${parentOrder.id} placed across ${generatedSuborders.length} vendor(s)!`);
      return { order: parentOrder, suborders: generatedSuborders };
    },
    [
      cart,
      clearCart,
      commissionRules,
      effectiveCoupons,
      firebaseUser,
      loyaltyRedemptions,
      products,
      showToast,
      stores,
      userProfile.uid,
    ],
  );

  const redeemLoyaltyReward = useCallback(
    async (
      rewardId: string,
    ): Promise<{ ok: boolean; redemption?: LoyaltyRedemption; error?: string }> => {
      const reward = LOYALTY_REWARD_CATALOG.find((item) => item.id === rewardId);
      if (!reward) {
        const error = locale === 'ar' ? 'المكافأة المختارة غير متوفرة.' : 'Selected reward is not available.';
        showToast(error, 'error');
        return { ok: false, error };
      }

      const customerUid = firebaseUser?.uid ?? userProfile.uid;
      const myOrders = orders.filter((o) => o.customerUid === customerUid);
      const myBookings = salonBookings.filter((b) => b.customerUid === customerUid);
      const myRedemptions = loyaltyRedemptions.filter((r) => r.customerUid === customerUid);
      const summary = computeCustomerLoyaltySummary(myOrders, myBookings, myRedemptions);

      if (summary.availablePoints < reward.pointsCost) {
        const shortfall = reward.pointsCost - summary.availablePoints;
        const error =
          locale === 'ar'
            ? `تحتاج ${shortfall} نقطة إضافية لاستبدال هذه القسيمة.`
            : `You need ${shortfall} more points to redeem this reward.`;
        showToast(error, 'error');
        return { ok: false, error };
      }

      const today = new Date().toISOString().slice(0, 10);
      const codeSuffix = String(Math.floor(1000 + Math.random() * 9000));
      const couponCode = `${reward.codePrefix}-${codeSuffix}`;
      const redemption: LoyaltyRedemption = {
        id: makeId('LOY'),
        customerUid,
        rewardId: reward.id,
        titleEn: reward.titleEn,
        titleAr: reward.titleAr,
        pointsCost: reward.pointsCost,
        discountPercent: reward.discountPercent,
        minSpendEgp: reward.minSpendEgp,
        couponCode,
        status: 'active',
        createdAt: today,
      };

      if (firebaseUser) {
        try {
          await setDoc(doc(db, 'loyaltyRedemptions', redemption.id), {
            id: redemption.id,
            customerUid: redemption.customerUid,
            rewardId: redemption.rewardId,
            titleEn: redemption.titleEn,
            titleAr: redemption.titleAr,
            pointsCost: redemption.pointsCost,
            discountPercent: redemption.discountPercent,
            minSpendEgp: redemption.minSpendEgp,
            couponCode: redemption.couponCode,
            status: redemption.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `loyaltyRedemptions/${redemption.id}`);
        }
      }

      setLoyaltyRedemptions((prev) => [redemption, ...prev]);
      setNotifications((prev) => [
        {
          id: makeId('notif'),
          recipientUid: customerUid,
          title:
            locale === 'ar'
              ? `تم إصدار قسيمة ولاء ${couponCode}`
              : `Loyalty Voucher ${couponCode} Unlocked`,
          body:
            locale === 'ar'
              ? `تم استبدال ${reward.pointsCost} نقطة للحصول على خصم ${reward.discountPercent}% (الحد الأدنى ${reward.minSpendEgp} ج.م).`
              : `Redeemed ${reward.pointsCost} pts for ${reward.discountPercent}% off orders of EGP ${reward.minSpendEgp.toLocaleString('en-US')}+.`,
          category: 'Offer',
          read: false,
          createdAt: today,
        },
        ...prev,
      ]);

      showToast(
        locale === 'ar'
          ? `تم استبدال ${reward.pointsCost} نقطة بنجاح — كود القسيمة: ${couponCode}`
          : `Redeemed ${reward.pointsCost} pts — voucher ${couponCode} is ready to use!`,
      );
      return { ok: true, redemption };
    },
    [firebaseUser, locale, loyaltyRedemptions, orders, salonBookings, showToast, userProfile.uid],
  );

  const applyLoyaltyVoucherToBag = useCallback(
    (couponCode: string) => {
      setCouponInput(couponCode);
      if (cart.length > 0) {
        setCartOpen(true);
        showToast(
          locale === 'ar'
            ? `تم تطبيق قسيمة ${couponCode} في حقيبة التسوق.`
            : `Voucher ${couponCode} applied to your shopping bag.`,
        );
      } else {
        showToast(
          locale === 'ar'
            ? `تم حفظ كود ${couponCode} — أضف منتجات للحقيبة وسيُطبّق الخصم تلقائياً.`
            : `Code ${couponCode} saved — add items to your bag and the discount will apply automatically.`,
          'info',
        );
      }
    },
    [cart.length, locale, showToast],
  );

  const cancelSuborderAsCustomer = useCallback(
    async (suborderId: string) => {
      const target = suborders.find((s) => s.id === suborderId);
      if (!target || target.status !== 'Pending') {
        showToast('Only pending suborders can be cancelled by customers.', 'error');
        return;
      }
      if (firebaseUser && target.customerUid === firebaseUser.uid) {
        try {
          await updateDoc(doc(db, 'suborders', suborderId), {
            status: 'Cancelled',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Firestore suborder cancel fallback (demo record):', err);
        }
      }
      setSuborders((prev) =>
        prev.map((s) => (s.id === suborderId ? { ...s, status: 'Cancelled' } : s)),
      );
      showToast(`Suborder #${suborderId} cancelled.`);
    },
    [firebaseUser, showToast, suborders],
  );

  const bookSalonAppointment = useCallback(
    async (
      input: BookSalonAppointmentInput,
    ): Promise<{ ok: boolean; booking?: SalonBooking; error?: string }> => {
      const salon = salons.find((s) => s.id === input.salonId);
      const service = salon?.services.find((srv) => srv.id === input.serviceId);
      if (!salon || !service) {
        const error = locale === 'ar' ? 'الصالون أو الخدمة غير متوفرة.' : 'Selected salon or service was not found.';
        showToast(error, 'error');
        return { ok: false, error };
      }

      const customerName = input.customerName.trim().slice(0, 120);
      const customerPhone = input.customerPhone.trim().slice(0, 40);
      const appointmentDate = input.appointmentDate.trim().slice(0, 20);
      const timeSlot = input.timeSlot.trim().slice(0, 30);

      if (!customerName || !customerPhone || !appointmentDate || !timeSlot) {
        const error =
          locale === 'ar'
            ? 'يرجى استكمال الاسم ورقم الهاتف والتاريخ والوقت.'
            : 'Please fill in your name, phone number, date, and time slot.';
        showToast(error, 'error');
        return { ok: false, error };
      }

      if (input.visitMode === 'Home Service' && !salon.homeServiceAvailable) {
        const error =
          locale === 'ar'
            ? 'هذا الصالون لا يقدم خدمة منزلية حالياً.'
            : 'Home service is not available for this salon.';
        showToast(error, 'error');
        return { ok: false, error };
      }

      if (isSalonSlotBooked(salonBookings, salon.id, appointmentDate, timeSlot)) {
        const error =
          locale === 'ar'
            ? 'هذا الموعد محجوز بالفعل. يرجى اختيار وقت آخر.'
            : 'This time slot is already booked. Please select another slot.';
        showToast(error, 'error');
        return { ok: false, error };
      }

      const homeAddr = input.homeAddress?.trim() ?? '';
      if (input.visitMode === 'Home Service' && !homeAddr) {
        const error =
          locale === 'ar'
            ? 'يرجى إدخال عنوان الزيارة المنزلية.'
            : 'Please provide your address for Home Service.';
        showToast(error, 'error');
        return { ok: false, error };
      }

      const id = makeId('BKG');
      const today = new Date().toISOString().slice(0, 10);
      const customerUid = firebaseUser?.uid ?? userProfile.uid;
      const totalPriceEgp = computeSalonBookingTotal(
        service.priceEgp,
        input.visitMode,
        salon.homeServiceFeeEgp,
      );
      const cleanSpecialist = input.specialistName?.trim().slice(0, 100);
      const cleanNotes = input.notes?.trim().slice(0, 500);
      const resolvedGov = (input.visitMode === 'Home Service' && input.governorate
        ? input.governorate
        : salon.governorate
      ).slice(0, 80);
      const resolvedLocation = (
        input.visitMode === 'Home Service'
          ? `Home Visit — ${homeAddr}`
          : `${salon.addressEn}`
      ).slice(0, 160);

      const initialStatus: SalonBookingStatus =
        input.visitMode === 'Home Service' ? 'Pending' : 'Confirmed';

      const booking: SalonBooking = {
        id,
        customerUid,
        customerName,
        customerPhone,
        salonId: salon.id,
        salonName: salon.nameEn.slice(0, 140),
        serviceId: service.id,
        serviceName: service.nameEn.slice(0, 140),
        ...(cleanSpecialist ? { specialistName: cleanSpecialist } : {}),
        governorate: resolvedGov,
        locationLabel: resolvedLocation,
        appointmentDate,
        timeSlot,
        durationMins: service.durationMins,
        priceEgp: totalPriceEgp,
        visitMode: input.visitMode,
        ...(cleanNotes ? { notes: cleanNotes } : {}),
        status: initialStatus,
        reminderEnabled: true,
        createdAt: today,
      };

      if (firebaseUser) {
        try {
          const firestorePayload: Record<string, unknown> = {
            id: booking.id,
            customerUid: booking.customerUid,
            customerName: booking.customerName,
            customerPhone: booking.customerPhone,
            salonId: booking.salonId,
            salonName: booking.salonName,
            serviceId: booking.serviceId,
            serviceName: booking.serviceName,
            governorate: booking.governorate,
            locationLabel: booking.locationLabel,
            appointmentDate: booking.appointmentDate,
            timeSlot: booking.timeSlot,
            durationMins: booking.durationMins,
            priceEgp: booking.priceEgp,
            visitMode: booking.visitMode,
            status: initialStatus,
            reminderEnabled: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (booking.specialistName) firestorePayload.specialistName = booking.specialistName;
          if (booking.notes) firestorePayload.notes = booking.notes;

          await setDoc(doc(db, 'salonBookings', booking.id), firestorePayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `salonBookings/${booking.id}`);
        }
      }

      setSalonBookings((prev) => [booking, ...prev]);
      setNotifications((prev) => [
        {
          id: makeId('notif'),
          recipientUid: customerUid,
          title:
            initialStatus === 'Pending'
              ? locale === 'ar'
                ? `تم استلام طلب زيارة منزلية من ${salon.nameAr} (قيد الانتظار)`
                : `Home visit request received at ${salon.nameEn} (Pending)`
              : locale === 'ar'
                ? `تم تأكيد حجز صالون ${salon.nameAr}`
                : `Salon booking confirmed at ${salon.nameEn}`,
          body: `${service.nameEn} · ${appointmentDate} at ${timeSlot} (${input.visitMode})`,
          category: 'Order',
          read: false,
          createdAt: today,
        },
        ...prev,
      ]);

      showToast(
        initialStatus === 'Pending'
          ? locale === 'ar'
            ? `تم استلام طلبك رقم ${booking.id} (قيد تأكيد الأخصائية) مع تفعيل التذكير.`
            : `Home-visit request #${booking.id} submitted (Pending) with reminder enabled.`
          : locale === 'ar'
            ? `تم تأكيد حجزك في ${salon.nameAr} بنجاح وتفعيل التذكير!`
            : `Appointment #${booking.id} confirmed at ${salon.nameEn} with reminder enabled!`,
      );
      return { ok: true, booking };
    },
    [firebaseUser, locale, salonBookings, salons, showToast, userProfile.uid],
  );

  const cancelSalonBooking = useCallback(
    async (bookingId: string) => {
      const target = salonBookings.find((b) => b.id === bookingId);
      if (!target || (target.status !== 'Confirmed' && target.status !== 'Pending')) {
        showToast(
          locale === 'ar'
            ? 'يمكن إلغاء الحجوزات قيد الانتظار أو المؤكدة فقط.'
            : 'Only pending or confirmed salon appointments can be cancelled.',
          'error',
        );
        return;
      }

      if (firebaseUser && target.customerUid === firebaseUser.uid) {
        try {
          await updateDoc(doc(db, 'salonBookings', bookingId), {
            status: 'Cancelled',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Firestore salon booking cancel fallback (demo record):', err);
        }
      }

      setSalonBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId ? { ...b, status: 'Cancelled', reminderEnabled: false } : b,
        ),
      );
      showToast(
        locale === 'ar'
          ? `تم إلغاء الحجز رقم ${bookingId}.`
          : `Salon booking #${bookingId} cancelled.`,
      );
    },
    [firebaseUser, locale, salonBookings, showToast],
  );

  const toggleSalonBookingReminder = useCallback(
    async (bookingId: string) => {
      const target = salonBookings.find((b) => b.id === bookingId);
      if (!target || (target.status !== 'Confirmed' && target.status !== 'Pending')) {
        return;
      }
      const nextEnabled = !(target.reminderEnabled ?? true);

      if (firebaseUser && target.customerUid === firebaseUser.uid) {
        try {
          await updateDoc(doc(db, 'salonBookings', bookingId), {
            reminderEnabled: nextEnabled,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Firestore reminder toggle fallback (demo record):', err);
        }
      }

      setSalonBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, reminderEnabled: nextEnabled } : b)),
      );
      showToast(
        nextEnabled
          ? locale === 'ar'
            ? `تم تفعيل التذكير للموعد ${bookingId}.`
            : `Appointment reminder enabled for #${bookingId}.`
          : locale === 'ar'
            ? `تم إيقاف التذكير مؤقتاً للموعد ${bookingId}.`
            : `Appointment reminder paused for #${bookingId}.`,
      );
    },
    [firebaseUser, locale, salonBookings, showToast],
  );

  const saveAddress = useCallback(
    async (addr: Omit<SavedAddress, 'id'> & { id?: string }) => {
      const id = addr.id ?? makeId('addr');
      const next = addr.id
        ? userProfile.addresses.map((a) =>
            a.id === id ? { ...addr, id } : addr.isDefault ? { ...a, isDefault: false } : a,
          )
        : [
            { ...addr, id },
            ...userProfile.addresses.map((a) => (addr.isDefault ? { ...a, isDefault: false } : a)),
          ];
      setUserProfile((prev) => ({ ...prev, addresses: next }));
      if (firebaseUser) await persistPrivateProfilePatch({ addresses: next });
      showToast('Address saved.');
    },
    [firebaseUser, persistPrivateProfilePatch, showToast, userProfile.addresses],
  );

  const deleteAddress = useCallback(
    async (addressId: string) => {
      const next = userProfile.addresses.filter((a) => a.id !== addressId);
      setUserProfile((prev) => ({ ...prev, addresses: next }));
      if (firebaseUser) await persistPrivateProfilePatch({ addresses: next });
      showToast('Address removed.');
    },
    [firebaseUser, persistPrivateProfilePatch, showToast, userProfile.addresses],
  );

  const submitReview = useCallback(
    async (
      targetType: 'product' | 'store' | 'salon',
      targetId: string,
      rating: number,
      comment: string,
      options?: {
        suborderId?: string;
        verifiedPurchase?: boolean;
        purchasedVariant?: string;
        serviceName?: string;
      },
    ): Promise<{ ok: boolean; error?: string }> => {
      const trimmedComment = comment.trim().slice(0, 800);
      if (trimmedComment.length < 3) {
        const error =
          locale === 'ar'
            ? 'يرجى كتابة تقييم لا يقل عن 3 أحرف.'
            : 'Please write a review of at least 3 characters.';
        showToast(error, 'error');
        return { ok: false, error };
      }

      const activeUid = firebaseUser?.uid ?? userProfile.uid;
      let resolvedSuborderId = options?.suborderId;
      let resolvedVerifiedPurchase = options?.verifiedPurchase;
      let resolvedVariant = options?.purchasedVariant;
      let resolvedServiceName = options?.serviceName?.trim().slice(0, 140) || undefined;

      if (targetType === 'product' && userProfile.role !== 'admin') {
        const eligibility = checkProductPurchaseEligibility(targetId, activeUid, suborders, reviews);
        if (!eligibility.hasPurchased || !eligibility.qualifyingSuborder) {
          const error =
            locale === 'ar'
              ? 'يمكن للمشترين الموثقين فقط كتابة تقييم لهذا المنتج.'
              : 'Only verified purchasers of this product can leave a review.';
          showToast(error, 'error');
          return { ok: false, error };
        }
        if (eligibility.existingReview) {
          const error =
            locale === 'ar'
              ? 'لقد قمت بتقييم هذا المنتج مسبقاً.'
              : 'You have already submitted a review for this product.';
          showToast(error, 'info');
          return { ok: false, error };
        }
        resolvedSuborderId = eligibility.qualifyingSuborder.id;
        resolvedVerifiedPurchase = true;
        resolvedVariant = resolvedVariant ?? eligibility.purchasedVariant;
      }

      if (targetType === 'salon') {
        const salonElig = checkSalonReviewEligibility(targetId, activeUid, salonBookings, reviews);
        if (salonElig.existingReview && userProfile.role !== 'admin') {
          const error =
            locale === 'ar'
              ? 'لقد قمتِ بتقييم هذا الصالون مسبقاً.'
              : 'You have already submitted a review for this salon.';
          showToast(error, 'info');
          return { ok: false, error };
        }
        if (salonElig.verifiedVisit) {
          resolvedVerifiedPurchase = true;
        }
        if (!resolvedServiceName && salonElig.visitedServiceName) {
          resolvedServiceName = salonElig.visitedServiceName.slice(0, 140);
        }
      }

      const id = makeId('rev');
      const today = new Date().toISOString().slice(0, 10);
      const clampedRating = Math.min(5, Math.max(1, Math.round(rating)));
      const rev: Review = {
        id,
        authorUid: activeUid,
        authorName: userProfile.displayName.slice(0, 120),
        targetType,
        targetId,
        rating: clampedRating,
        comment: trimmedComment,
        ...(resolvedSuborderId ? { suborderId: resolvedSuborderId } : {}),
        ...(typeof resolvedVerifiedPurchase === 'boolean'
          ? { verifiedPurchase: resolvedVerifiedPurchase }
          : {}),
        ...(resolvedVariant ? { purchasedVariant: resolvedVariant.slice(0, 100) } : {}),
        ...(resolvedServiceName ? { serviceName: resolvedServiceName } : {}),
        createdAt: today,
      };

      if (firebaseUser) {
        try {
          const firestorePayload: Record<string, unknown> = {
            id: rev.id,
            authorUid: rev.authorUid,
            authorName: rev.authorName,
            targetType: rev.targetType,
            targetId: rev.targetId,
            rating: rev.rating,
            comment: rev.comment,
            createdAt: serverTimestamp(),
          };
          if (rev.suborderId) firestorePayload.suborderId = rev.suborderId;
          if (typeof rev.verifiedPurchase === 'boolean') {
            firestorePayload.verifiedPurchase = rev.verifiedPurchase;
          }
          if (rev.purchasedVariant) firestorePayload.purchasedVariant = rev.purchasedVariant;
          if (rev.serviceName) firestorePayload.serviceName = rev.serviceName;

          await setDoc(doc(db, 'reviews', id), firestorePayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
          return { ok: false, error: 'Unable to publish review right now.' };
        }
      }

      setReviews((prev) => [rev, ...prev]);
      if (targetType === 'product') {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === targetId
              ? {
                  ...p,
                  reviewCount: p.reviewCount + 1,
                  rating: Number(
                    ((p.rating * p.reviewCount + rev.rating) / (p.reviewCount + 1)).toFixed(1),
                  ),
                }
              : p,
          ),
        );
      } else if (targetType === 'store') {
        setStores((prev) =>
          prev.map((s) =>
            s.id === targetId
              ? {
                  ...s,
                  reviewCount: s.reviewCount + 1,
                  rating: Number(
                    ((s.rating * s.reviewCount + rev.rating) / (s.reviewCount + 1)).toFixed(1),
                  ),
                }
              : s,
          ),
        );
      }
      showToast(
        locale === 'ar'
          ? 'شكراً لك — تم نشر تقييمك بنجاح.'
          : targetType === 'salon'
            ? 'Thank you — your salon review has been published.'
            : 'Thank you — your verified review has been published.',
      );
      return { ok: true };
    },
    [
      firebaseUser,
      locale,
      reviews,
      salonBookings,
      showToast,
      suborders,
      userProfile.displayName,
      userProfile.role,
      userProfile.uid,
    ],
  );

  const deleteReview = useCallback(
    async (reviewId: string) => {
      const target = reviews.find((r) => r.id === reviewId);
      if (!target) return;
      const activeUid = firebaseUser?.uid ?? userProfile.uid;
      if (target.authorUid !== activeUid && userProfile.role !== 'admin') {
        showToast('You can only delete your own reviews.', 'error');
        return;
      }

      if (firebaseUser) {
        try {
          await deleteDoc(doc(db, 'reviews', reviewId));
        } catch (err) {
          console.warn('Firestore review delete skipped (demo seed record):', err);
        }
      }

      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      if (target.targetType === 'product') {
        setProducts((prev) =>
          prev.map((p) => {
            if (p.id !== target.targetId) return p;
            const nextCount = Math.max(0, p.reviewCount - 1);
            const nextRating =
              nextCount > 0
                ? Number(
                    Math.min(
                      5,
                      Math.max(1, (p.rating * p.reviewCount - target.rating) / nextCount),
                    ).toFixed(1),
                  )
                : 0;
            return { ...p, reviewCount: nextCount, rating: nextRating };
          }),
        );
      }
      showToast(locale === 'ar' ? 'تم حذف التقييم.' : 'Review removed.');
    },
    [firebaseUser, locale, reviews, showToast, userProfile.role, userProfile.uid],
  );

  const submitComplaint = useCallback(
    async (input: { suborderId?: string; storeName?: string; subject: string; message: string }) => {
      const id = makeId('CMP');
      const today = new Date().toISOString().slice(0, 10);
      const comp: Complaint = {
        id,
        customerUid: firebaseUser?.uid ?? userProfile.uid,
        customerName: userProfile.displayName,
        suborderId: input.suborderId,
        storeName: input.storeName,
        subject: input.subject.trim(),
        message: input.message.trim(),
        status: 'Open',
        createdAt: today,
      };
      if (firebaseUser) {
        try {
          await setDoc(doc(db, 'complaints', id), {
            ...comp,
            suborderId: comp.suborderId ?? '',
            storeName: comp.storeName ?? '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `complaints/${id}`);
        }
      }
      setComplaints((prev) => [comp, ...prev]);
      showToast(`Support ticket #${id} submitted to Glowly Administration.`);
    },
    [firebaseUser, showToast, userProfile.displayName, userProfile.uid],
  );

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  // Sell on Glowly onboarding application
  const submitSellerApplication = useCallback(
    async (app: Omit<SellerApplication, 'id' | 'applicantUid' | 'status' | 'createdAt'>) => {
      const id = makeId('app');
      const today = new Date().toISOString().slice(0, 10);
      const created: SellerApplication = {
        ...app,
        id,
        applicantUid: firebaseUser?.uid ?? userProfile.uid,
        status: 'pending',
        createdAt: today,
      };
      if (firebaseUser) {
        try {
          await setDoc(doc(db, 'sellerApplications', id), {
            ...created,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `sellerApplications/${id}`);
        }
      }
      setApplications((prev) => [created, ...prev]);
      showToast('Application submitted! Pending review by Glowly Administration.');
      return created;
    },
    [firebaseUser, showToast, userProfile.uid],
  );

  // Seller & Pharmacy Product Creation with Regulatory Guard
  const createVendorProduct = useCallback(
    async (
      storeId: string,
      payload: Omit<
        Product,
        'id' | 'storeId' | 'sellerUid' | 'storeName' | 'rating' | 'reviewCount' | 'moderationStatus' | 'createdAt' | 'prescriptionRequired'
      > & { prescriptionRequired?: boolean },
    ) => {
      const store = stores.find((s) => s.id === storeId);
      if (!store) return { ok: false, error: 'Store not found.' };

      const compliance = validateProductCompliance({
        department: payload.department,
        regulatoryClass: payload.regulatoryClass,
        prescriptionRequired: Boolean(payload.prescriptionRequired),
        store,
        nameEn: payload.nameEn,
      });
      if (!compliance.allowed) {
        showToast(compliance.reason || 'Listing blocked by compliance rules.', 'error');
        return { ok: false, error: compliance.reason };
      }

      const id = makeId('prod');
      const today = new Date().toISOString().slice(0, 10);
      const newProduct: Product = {
        ...payload,
        id,
        storeId: store.id,
        sellerUid: store.ownerUid,
        storeName: store.nameEn,
        prescriptionRequired: false,
        rating: 5.0,
        reviewCount: 0,
        moderationStatus: 'approved',
        createdAt: today,
      };

      if (firebaseUser && (userProfile.role === 'admin' || store.ownerUid === firebaseUser.uid)) {
        try {
          const payloadDoc: Record<string, unknown> = {
            ...newProduct,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (payloadDoc.discountPriceEgp === undefined) delete payloadDoc.discountPriceEgp;
          if (!payloadDoc.expiryDate) delete payloadDoc.expiryDate;
          if (!payloadDoc.batchNumber) delete payloadDoc.batchNumber;
          if (!payloadDoc.barcode) delete payloadDoc.barcode;
          await setDoc(doc(db, 'products', id), payloadDoc);
        } catch (err) {
          console.warn('Firestore product create skipped for demo store:', err);
        }
      }

      setProducts((prev) => [newProduct, ...prev]);
      showToast(`Published "${newProduct.nameEn}" to ${store.nameEn}.`);
      return { ok: true, product: newProduct };
    },
    [firebaseUser, showToast, stores, userProfile.role],
  );

  const bulkImportCsvProducts = useCallback(
    async (storeId: string, rows: ParsedCsvProductRow[]) => {
      const store = stores.find((s) => s.id === storeId);
      if (!store || rows.length === 0) return 0;
      const today = new Date().toISOString().slice(0, 10);
      const created: Product[] = rows.map((row) => ({
        id: makeId('prod'),
        storeId: store.id,
        sellerUid: store.ownerUid,
        storeName: store.nameEn,
        nameEn: row.nameEn,
        nameAr: row.nameAr,
        brand: row.brand,
        department: store.businessType === 'Pharmacy' ? 'pharmacy' : 'beauty',
        category: row.category,
        regulatoryClass: row.regulatoryClass,
        prescriptionRequired: false,
        descriptionEn: `${row.nameEn} by ${row.brand} — listed via CSV catalog import.`,
        descriptionAr: `${row.nameAr} من ${row.brand} — تم استيراده عبر ملف CSV.`,
        imageUrl:
          store.businessType === 'Pharmacy'
            ? '/src/assets/images/product_pharmacy_dermo_1795766591180.jpg'
            : '/src/assets/images/product_skincare_serum_1795764143533.jpg',
        priceEgp: row.priceEgp,
        sku: row.sku,
        stock: row.stock,
        expiryDate: row.expiryDate,
        batchNumber: row.batchNumber,
        variants: [{ id: 'v-default', label: 'Standard' }],
        ingredients: 'See outer packaging for full INCI / supplement facts.',
        specifications: `SKU ${row.sku} · Bulk CSV imported`,
        rating: 5.0,
        reviewCount: 0,
        featured: false,
        trending: false,
        bestseller: false,
        moderationStatus: 'approved',
        createdAt: today,
      }));
      setProducts((prev) => [...created, ...prev]);
      showToast(`Imported ${created.length} compliant product(s) to ${store.nameEn}.`);
      return created.length;
    },
    [showToast, stores],
  );

  const updateVendorProduct = useCallback(
    async (productId: string, patch: Partial<Product>) => {
      setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...patch } : p)));
      if (firebaseUser && userProfile.role === 'admin') {
        try {
          await updateDoc(doc(db, 'products', productId), {
            ...patch,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Demo seed doc not yet in Firestore
        }
      }
      showToast('Product updated.');
    },
    [firebaseUser, showToast, userProfile.role],
  );

  const deleteVendorProduct = useCallback(
    async (productId: string) => {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      if (firebaseUser && userProfile.role === 'admin') {
        try {
          await deleteDoc(doc(db, 'products', productId));
        } catch {
          // ignore if demo only
        }
      }
      showToast('Product removed from store catalog.');
    },
    [firebaseUser, showToast, userProfile.role],
  );

  const advanceSuborderStatus = useCallback(
    async (
      suborderId: string,
      status: SuborderStatus,
      courierName?: string,
      trackingCode?: string,
    ) => {
      const today = new Date().toISOString().slice(0, 10);
      setSuborders((prev) =>
        prev.map((s) =>
          s.id === suborderId
            ? {
                ...s,
                status,
                courierName: courierName ?? s.courierName,
                trackingCode: trackingCode ?? s.trackingCode,
                updatedAt: today,
              }
            : s,
        ),
      );

      // Update settlement readiness when delivered or refunded
      if (status === 'Delivered' || status === 'Refunded') {
        setSettlements((prev) =>
          prev.map((st) =>
            st.suborderId === suborderId
              ? { ...st, status: status === 'Delivered' ? 'Ready for Settlement' : 'Refunded' }
              : st,
          ),
        );
      }

      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'suborders', suborderId), {
            status,
            ...(courierName ? { courierName } : {}),
            ...(trackingCode ? { trackingCode } : {}),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Demo seed record
        }
      }
      showToast(`Suborder #${suborderId} updated to "${status}".`);
    },
    [firebaseUser, showToast],
  );

  const updateStoreProfile = useCallback(
    async (storeId: string, patch: Partial<Store>) => {
      setStores((prev) => prev.map((s) => (s.id === storeId ? { ...s, ...patch } : s)));
      if (firebaseUser && userProfile.role === 'admin') {
        try {
          await updateDoc(doc(db, 'stores', storeId), {
            ...patch,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Demo seed record
        }
      }
      showToast('Storefront profile updated.');
    },
    [firebaseUser, showToast, userProfile.role],
  );

  const createVendorCoupon = useCallback(
    async (
      storeId: string,
      payload: { code: string; title: string; discountPercent: number; minSpendEgp: number },
    ) => {
      const store = stores.find((s) => s.id === storeId);
      if (!store) return;
      const cpn: Coupon = {
        id: makeId('cpn'),
        code: payload.code.trim().toUpperCase(),
        title: payload.title.trim(),
        discountPercent: Math.min(80, Math.max(1, Math.round(payload.discountPercent))),
        minSpendEgp: Math.max(0, Math.round(payload.minSpendEgp)),
        storeId: store.id,
        sellerUid: store.ownerUid,
        active: true,
      };
      setCoupons((prev) => [cpn, ...prev]);
      showToast(`Store coupon "${cpn.code}" is now active.`);
    },
    [showToast, stores],
  );

  // Admin Governance
  const reviewSellerApplication = useCallback(
    async (appId: string, decision: 'approved' | 'rejected', notes?: string) => {
      const app = applications.find((a) => a.id === appId);
      if (!app) return;

      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: decision, reviewNotes: notes } : a)),
      );

      if (decision === 'approved') {
        const slug = slugifyStoreName(app.storeName);
        const newStoreId = `store-${slug}`;
        const isPharmacy = app.businessType === 'Pharmacy';
        const newStore: Store = {
          id: newStoreId,
          slug,
          ownerUid: app.applicantUid,
          businessName: app.businessName,
          nameEn: app.storeName,
          nameAr: app.storeNameAr || app.storeName,
          businessType: app.businessType,
          descriptionEn: app.description || `Independent ${app.businessType} storefront on Glowly.`,
          descriptionAr: app.description || `متجر ${app.storeNameAr || app.storeName} المعتمد على جلوولي.`,
          logoUrl:
            app.logoUrl ||
            (isPharmacy
              ? '/src/assets/images/product_pharmacy_dermo_1795766591180.jpg'
              : '/src/assets/images/product_skincare_serum_1795764143533.jpg'),
          coverUrl:
            app.coverUrl ||
            (isPharmacy
              ? '/src/assets/images/pharmacy_modern_boutique_1795766590884.jpg'
              : '/src/assets/images/storefront_cosmetics_atelier_1795766591066.jpg'),
          governorate: app.governorate,
          city: app.governorate,
          deliveryAreas: [app.governorate, 'Cairo', 'Giza'],
          categories: app.categories.length ? app.categories : isPharmacy ? ['Dermocosmetics', 'OTC Permitted'] : ['Skincare'],
          deliveryModel: app.deliveryModel,
          deliveryFeeEgp: isPharmacy ? 45 : 55,
          freeDeliveryThresholdEgp: 1000,
          estimatedDeliveryTime: isPharmacy ? '60–90 mins' : '2–4 hours',
          businessHours: 'Daily, 10:00 AM – 10:00 PM',
          isOpen: true,
          featured: false,
          newlyAdded: true,
          rating: 5.0,
          reviewCount: 0,
          approvalStatus: 'approved',
          pharmacyLicenseNumber: app.pharmacyLicenseNumber,
          pharmacyVerificationStatus: isPharmacy ? 'verified' : 'not_applicable',
          contactPhone: app.phone,
          contactEmail: app.email,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        setStores((prev) => [newStore, ...prev.filter((s) => s.id !== newStore.id)]);

        if (firebaseUser && userProfile.role === 'admin') {
          try {
            const batch = writeBatch(db);
            batch.set(
              doc(db, 'stores', newStore.id),
              { ...newStore, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
              { merge: true },
            );
            await batch.commit();
          } catch {
            // Demo application
          }
        }
        showToast(
          isPharmacy
            ? `Approved & verified pharmacy "${app.storeName}" — live at /store/${slug}`
            : `Approved storefront "${app.storeName}" — live at /store/${slug}`,
        );
      } else {
        showToast(`Application for "${app.storeName}" rejected.`, 'info');
      }
    },
    [applications, firebaseUser, showToast, userProfile.role],
  );

  const updateStoreGovernance = useCallback(
    async (
      storeId: string,
      patch: {
        approvalStatus?: ApprovalStatus;
        pharmacyVerificationStatus?: PharmacyVerificationStatus;
        featured?: boolean;
      },
    ) => {
      setStores((prev) => prev.map((s) => (s.id === storeId ? { ...s, ...patch } : s)));
      if (firebaseUser && userProfile.role === 'admin') {
        try {
          await updateDoc(doc(db, 'stores', storeId), { ...patch, updatedAt: serverTimestamp() });
        } catch {
          // Demo store
        }
      }
      showToast('Store governance status updated.');
    },
    [firebaseUser, showToast, userProfile.role],
  );

  const moderateProduct = useCallback(
    async (
      productId: string,
      patch: { moderationStatus?: 'pending' | 'approved' | 'rejected'; featured?: boolean },
    ) => {
      setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...patch } : p)));
      showToast('Product moderation status updated.');
    },
    [showToast],
  );

  const saveCommissionRule = useCallback(
    async (rule: Omit<CommissionRule, 'id' | 'updatedAt'> & { id?: string }) => {
      const id = rule.id ?? makeId('comm');
      const full: CommissionRule = {
        ...rule,
        id,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      setCommissionRules((prev) => {
        const exists = prev.some((r) => r.id === id);
        return exists ? prev.map((r) => (r.id === id ? full : r)) : [full, ...prev];
      });
      if (firebaseUser && userProfile.role === 'admin') {
        try {
          await setDoc(doc(db, 'commissions', id), { ...full, updatedAt: serverTimestamp() });
        } catch {
          // ignore if rules mismatch
        }
      }
      showToast(`Commission rule "${full.label}" (${full.ratePercent}%) saved.`);
    },
    [firebaseUser, showToast, userProfile.role],
  );

  const toggleCommissionRule = useCallback(
    async (ruleId: string, active: boolean) => {
      setCommissionRules((prev) => prev.map((r) => (r.id === ruleId ? { ...r, active } : r)));
      showToast(active ? 'Commission rule activated.' : 'Commission rule paused.', 'info');
    },
    [showToast],
  );

  const updateSettlementStatus = useCallback(
    async (settlementId: string, status: SettlementStatus) => {
      setSettlements((prev) =>
        prev.map((s) => (s.id === settlementId ? { ...s, status } : s)),
      );
      showToast(`Settlement #${settlementId} ledger status set to "${status}".`);
    },
    [showToast],
  );

  const saveDeliveryZone = useCallback(
    async (zone: DeliveryZone) => {
      setDeliveryZones((prev) => {
        const exists = prev.some((z) => z.id === zone.id);
        return exists ? prev.map((z) => (z.id === zone.id ? zone : z)) : [...prev, zone];
      });
      if (firebaseUser && userProfile.role === 'admin') {
        try {
          await setDoc(doc(db, 'deliveryZones', zone.id), {
            ...zone,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore
        }
      }
      showToast(`Delivery zone "${zone.governorateEn}" updated.`);
    },
    [firebaseUser, showToast, userProfile.role],
  );

  const saveBanner = useCallback(
    async (banner: Banner) => {
      setBanners((prev) => {
        const exists = prev.some((b) => b.id === banner.id);
        return exists ? prev.map((b) => (b.id === banner.id ? banner : b)) : [banner, ...prev];
      });
      if (firebaseUser && userProfile.role === 'admin') {
        try {
          await setDoc(doc(db, 'banners', banner.id), { ...banner, updatedAt: serverTimestamp() });
        } catch {
          // ignore
        }
      }
      showToast('Homepage campaign banner saved.');
    },
    [firebaseUser, showToast, userProfile.role],
  );

  const saveAdminCoupon = useCallback(
    async (coupon: Omit<Coupon, 'id'> & { id?: string }) => {
      const id = coupon.id ?? makeId('cpn');
      const full: Coupon = { ...coupon, id, code: coupon.code.trim().toUpperCase() };
      setCoupons((prev) => {
        const exists = prev.some((c) => c.id === id);
        return exists ? prev.map((c) => (c.id === id ? full : c)) : [full, ...prev];
      });
      if (firebaseUser && userProfile.role === 'admin') {
        try {
          const payload: Record<string, unknown> = { ...full, updatedAt: serverTimestamp() };
          if (!payload.storeId) delete payload.storeId;
          if (!payload.sellerUid) delete payload.sellerUid;
          await setDoc(doc(db, 'coupons', id), payload);
        } catch {
          // ignore
        }
      }
      showToast(`Coupon "${full.code}" saved.`);
    },
    [firebaseUser, showToast, userProfile.role],
  );

  const updateComplaintStatus = useCallback(
    async (complaintId: string, status: Complaint['status'], resolutionNote?: string) => {
      setComplaints((prev) =>
        prev.map((c) =>
          c.id === complaintId ? { ...c, status, resolutionNote: resolutionNote ?? c.resolutionNote } : c,
        ),
      );
      showToast(`Complaint #${complaintId} marked as ${status}.`);
    },
    [showToast],
  );

  const syncSeedToFirestore = useCallback(async () => {
    if (!firebaseUser || userProfile.role !== 'admin') {
      showToast('Sign in as Platform Admin (egymad4@gmail.com) to sync seed data to Cloud Firestore.', 'error');
      return;
    }
    try {
      const batch = writeBatch(db);
      for (const s of stores) {
        const { newlyAdded: _na, ...cleanStore } = s;
        batch.set(doc(db, 'stores', s.id), {
          ...cleanStore,
          pharmacyLicenseNumber: cleanStore.pharmacyLicenseNumber ?? '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const p of products) {
        const cleanProd: Record<string, unknown> = {
          ...p,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanProd.discountPriceEgp === undefined) delete cleanProd.discountPriceEgp;
        if (!cleanProd.expiryDate) delete cleanProd.expiryDate;
        if (!cleanProd.batchNumber) delete cleanProd.batchNumber;
        if (!cleanProd.barcode) delete cleanProd.barcode;
        batch.set(doc(db, 'products', p.id), cleanProd);
      }
      for (const rule of commissionRules) {
        batch.set(doc(db, 'commissions', rule.id), { ...rule, updatedAt: serverTimestamp() });
      }
      for (const z of deliveryZones) {
        batch.set(doc(db, 'deliveryZones', z.id), { ...z, updatedAt: serverTimestamp() });
      }
      for (const b of banners) {
        batch.set(doc(db, 'banners', b.id), { ...b, updatedAt: serverTimestamp() });
      }
      await batch.commit();
      showToast('Synced marketplace stores, products, commissions, zones & banners to Cloud Firestore!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'marketplace-seed-batch');
    }
  }, [banners, commissionRules, deliveryZones, firebaseUser, products, showToast, stores, userProfile.role]);

  const salonsWithLiveRatings = useMemo(
    () =>
      salons.map((salon) => {
        const summary = computeSalonRatingSummary(reviews, salon.id);
        return summary.totalCount > 0
          ? { ...salon, rating: summary.averageRating, reviewCount: summary.totalCount }
          : salon;
      }),
    [reviews, salons],
  );

  const value: MarketplaceContextValue = {
    route,
    navigate,
    locale,
    setLocale,
    toggleLocale,
    firebaseUser,
    authReady,
    currentUser: userProfile,
    activePortalRole,
    activeSellerStoreId,
    switchPreviewPortal,
    signInWithGoogle,
    signOut,
    stores,
    products,
    applications,
    orders,
    suborders,
    settlements,
    commissionRules,
    deliveryZones,
    coupons,
    banners,
    reviews,
    complaints,
    notifications,
    salons: salonsWithLiveRatings,
    salonBookings,
    loyaltyRedemptions,
    cart,
    cartSummary,
    cartOpen,
    setCartOpen,
    searchOpen,
    setSearchOpen,
    couponInput,
    setCouponInput,
    compareIds,
    compareOpen,
    setCompareOpen,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    toggleWishlist,
    toggleSavedStore,
    toggleCompare,
    clearCompare,
    placeMultiVendorOrder,
    cancelSuborderAsCustomer,
    saveAddress,
    deleteAddress,
    submitReview,
    deleteReview,
    submitComplaint,
    markAllNotificationsRead,
    bookSalonAppointment,
    cancelSalonBooking,
    toggleSalonBookingReminder,
    redeemLoyaltyReward,
    applyLoyaltyVoucherToBag,
    addProductToRoutine,
    removeRoutineItem,
    reorderUserRoutineItem,
    moveUserRoutineItem,
    updateRoutineItemNote,
    saveBeautyQuizAnswers,
    subscribeToBeautyBox,
    updateBeautyBoxPreferences,
    setBeautyBoxStatus,
    toggleSkipBeautyBoxMonth,
    submitSellerApplication,
    createVendorProduct,
    bulkImportCsvProducts,
    updateVendorProduct,
    deleteVendorProduct,
    advanceSuborderStatus,
    updateStoreProfile,
    createVendorCoupon,
    reviewSellerApplication,
    updateStoreGovernance,
    moderateProduct,
    saveCommissionRule,
    toggleCommissionRule,
    updateSettlementStatus,
    saveDeliveryZone,
    saveBanner,
    saveAdminCoupon,
    updateComplaintStatus,
    syncSeedToFirestore,
    toast,
    showToast,
  };

  return <MarketplaceContext.Provider value={value}>{children}</MarketplaceContext.Provider>;
}

export function useMarketplace(): MarketplaceContextValue {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error('useMarketplace must be used inside MarketplaceProvider');
  return ctx;
}
