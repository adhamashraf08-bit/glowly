import type {
  BeautyBoxTierId,
  BeautyQuizAnswers,
  BusinessType,
  CartItem,
  CommissionRule,
  Coupon,
  Department,
  Locale,
  LoyaltyRedemption,
  LoyaltyTierId,
  MarketplaceCategory,
  Order,
  Product,
  RegulatoryClass,
  Review,
  RoutineTimeOfDay,
  RoutineTrack,
  Salon,
  SalonBooking,
  SalonService,
  SalonSpecialty,
  SalonVisitMode,
  Store,
  Suborder,
  UserRoutineItem,
} from '../shared/marketplaceTypes';

export function formatEGP(amount: number, locale: Locale = 'en'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (locale === 'ar') {
    return `${safe.toLocaleString('en-US')} ج.م`;
  }
  return `EGP ${safe.toLocaleString('en-US')}`;
}

export function slugifyStoreName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || `store-${Date.now().toString(36)}`;
}

export function getEffectivePrice(product: Product): number {
  if (
    typeof product.discountPriceEgp === 'number' &&
    product.discountPriceEgp > 0 &&
    product.discountPriceEgp < product.priceEgp
  ) {
    return product.discountPriceEgp;
  }
  return product.priceEgp;
}

export interface CommissionResolution {
  ratePercent: number;
  ruleLabel: string;
  scope: CommissionRule['scope'];
}

/**
 * Resolves commission priority:
 * 1. Promotional rule matching storeId or category
 * 2. Seller-specific rule matching storeId
 * 3. Category rule matching primary category
 * 4. Default marketplace commission rule (fallback 12%)
 */
export function resolveCommissionRate(
  rules: CommissionRule[],
  storeId: string,
  primaryCategory: MarketplaceCategory,
): CommissionResolution {
  const activeRules = rules.filter((r) => r.active);

  const promo = activeRules.find(
    (r) =>
      r.scope === 'promotional' &&
      (r.targetKey === storeId || r.targetKey === primaryCategory || r.targetKey === 'all'),
  );
  if (promo) {
    return { ratePercent: promo.ratePercent, ruleLabel: promo.label, scope: promo.scope };
  }

  const sellerRule = activeRules.find(
    (r) => r.scope === 'seller' && r.targetKey === storeId,
  );
  if (sellerRule) {
    return {
      ratePercent: sellerRule.ratePercent,
      ruleLabel: sellerRule.label,
      scope: sellerRule.scope,
    };
  }

  const categoryRule = activeRules.find(
    (r) => r.scope === 'category' && r.targetKey === primaryCategory,
  );
  if (categoryRule) {
    return {
      ratePercent: categoryRule.ratePercent,
      ruleLabel: categoryRule.label,
      scope: categoryRule.scope,
    };
  }

  const defaultRule = activeRules.find((r) => r.scope === 'default');
  if (defaultRule) {
    return {
      ratePercent: defaultRule.ratePercent,
      ruleLabel: defaultRule.label,
      scope: defaultRule.scope,
    };
  }

  return { ratePercent: 12, ruleLabel: 'Standard Default', scope: 'default' };
}

export interface VendorCartLine {
  cartItem: CartItem;
  product: Product;
  unitPriceEgp: number;
  lineTotalEgp: number;
}

export interface VendorCartGroup {
  store: Store;
  lines: VendorCartLine[];
  subtotalEgp: number;
  discountEgp: number;
  deliveryFeeEgp: number;
  freeDeliveryQualified: boolean;
  commissionRatePercent: number;
  commissionEgp: number;
  netSellerAmountEgp: number;
  vendorTotalPayableEgp: number;
}

export interface MultiVendorCheckoutSummary {
  groups: VendorCartGroup[];
  subtotalEgp: number;
  discountEgp: number;
  totalDeliveryFeeEgp: number;
  grandTotalEgp: number;
  appliedCoupon: Coupon | null;
  couponError: string | null;
  itemCount: number;
}

export function groupCartByVendor(
  cart: CartItem[],
  products: Product[],
  stores: Store[],
  commissionRules: CommissionRule[],
  coupons: Coupon[],
  couponCodeInput: string,
): MultiVendorCheckoutSummary {
  const storeMap = new Map(stores.map((s) => [s.id, s]));
  const productMap = new Map(products.map((p) => [p.id, p]));

  const linesByStore = new Map<string, VendorCartLine[]>();
  let itemCount = 0;

  for (const ci of cart) {
    const prod = productMap.get(ci.productId);
    if (!prod) continue;
    const store = storeMap.get(prod.storeId);
    if (!store) continue;
    const qty = Math.max(1, Math.floor(ci.quantity));
    const variantObj = prod.variants.find((v) => v.label === ci.selectedVariant);
    const unitPriceEgp = getEffectivePrice(prod) + (variantObj?.priceDeltaEgp ?? 0);
    const lineTotalEgp = unitPriceEgp * qty;
    itemCount += qty;

    const existing = linesByStore.get(store.id) ?? [];
    existing.push({ cartItem: ci, product: prod, unitPriceEgp, lineTotalEgp });
    linesByStore.set(store.id, existing);
  }

  const trimmedCode = couponCodeInput.trim().toUpperCase();
  let appliedCoupon: Coupon | null = null;
  let couponError: string | null = null;

  const rawSubtotal = Array.from(linesByStore.values())
    .flat()
    .reduce((sum, line) => sum + line.lineTotalEgp, 0);

  if (trimmedCode) {
    const found = coupons.find((c) => c.active && c.code.toUpperCase() === trimmedCode);
    if (!found) {
      couponError = 'Invalid or inactive coupon code.';
    } else {
      const eligibleSubtotal = found.storeId
        ? (linesByStore.get(found.storeId) ?? []).reduce((s, l) => s + l.lineTotalEgp, 0)
        : rawSubtotal;
      if (eligibleSubtotal === 0) {
        couponError = 'This coupon applies to a specific store not in your bag.';
      } else if (eligibleSubtotal < found.minSpendEgp) {
        couponError = `Minimum eligible spend is EGP ${found.minSpendEgp}.`;
      } else {
        appliedCoupon = found;
      }
    }
  }

  const groups: VendorCartGroup[] = [];

  for (const [storeId, lines] of linesByStore.entries()) {
    const store = storeMap.get(storeId)!;
    const subtotalEgp = lines.reduce((sum, l) => sum + l.lineTotalEgp, 0);

    let discountEgp = 0;
    if (appliedCoupon) {
      const appliesToStore = !appliedCoupon.storeId || appliedCoupon.storeId === store.id;
      if (appliesToStore) {
        discountEgp = Math.round((subtotalEgp * appliedCoupon.discountPercent) / 100);
      }
    }

    const freeDeliveryQualified =
      store.freeDeliveryThresholdEgp > 0 && subtotalEgp >= store.freeDeliveryThresholdEgp;
    const deliveryFeeEgp = freeDeliveryQualified ? 0 : store.deliveryFeeEgp;

    const primaryCategory = lines[0].product.category;
    const commissionInfo = resolveCommissionRate(commissionRules, store.id, primaryCategory);
    const commissionBase = Math.max(0, subtotalEgp - discountEgp);
    const commissionEgp = Math.round((commissionBase * commissionInfo.ratePercent) / 100);
    const netSellerAmountEgp = Math.max(0, commissionBase - commissionEgp);
    const vendorTotalPayableEgp = commissionBase + deliveryFeeEgp;

    groups.push({
      store,
      lines,
      subtotalEgp,
      discountEgp,
      deliveryFeeEgp,
      freeDeliveryQualified,
      commissionRatePercent: commissionInfo.ratePercent,
      commissionEgp,
      netSellerAmountEgp,
      vendorTotalPayableEgp,
    });
  }

  const subtotalEgp = groups.reduce((s, g) => s + g.subtotalEgp, 0);
  const discountEgp = groups.reduce((s, g) => s + g.discountEgp, 0);
  const totalDeliveryFeeEgp = groups.reduce((s, g) => s + g.deliveryFeeEgp, 0);
  const grandTotalEgp = Math.max(0, subtotalEgp - discountEgp) + totalDeliveryFeeEgp;

  return {
    groups,
    subtotalEgp,
    discountEgp,
    totalDeliveryFeeEgp,
    grandTotalEgp,
    appliedCoupon,
    couponError,
    itemCount,
  };
}

export interface ProductComplianceInput {
  department: Department;
  regulatoryClass: RegulatoryClass;
  prescriptionRequired: boolean;
  store: Pick<Store, 'businessType' | 'approvalStatus' | 'pharmacyVerificationStatus'>;
  nameEn: string;
}

export interface ComplianceCheckResult {
  allowed: boolean;
  reason?: string;
}

const PROHIBITED_RX_KEYWORDS = [
  'prescription',
  'rx-only',
  'antibiotic',
  'amoxicillin',
  'azithromycin',
  'isotretinoin',
  'roaccutane',
  'controlled substance',
  'tramadol',
  'insulin',
];

export function validateProductCompliance(input: ProductComplianceInput): ComplianceCheckResult {
  if (input.prescriptionRequired) {
    return {
      allowed: false,
      reason:
        'Prescription-only (Rx) medications are strictly prohibited on Glowly. Only permitted OTC, dermocosmetics, wellness, and medical supplies may be listed.',
    };
  }

  const lowerName = input.nameEn.toLowerCase();
  const flaggedKeyword = PROHIBITED_RX_KEYWORDS.find((kw) => lowerName.includes(kw));
  if (flaggedKeyword) {
    return {
      allowed: false,
      reason: `Listing blocked by regulatory screening: "${flaggedKeyword}" indicates a restricted or prescription-only medication.`,
    };
  }

  if (input.store.approvalStatus !== 'approved') {
    return {
      allowed: false,
      reason: 'Store must be approved by Glowly Administration before publishing products.',
    };
  }

  if (input.department === 'pharmacy') {
    if (input.store.businessType !== 'Pharmacy') {
      return {
        allowed: false,
        reason: 'Only licensed Pharmacy storefronts may publish items in the Pharmacy department.',
      };
    }
    if (input.store.pharmacyVerificationStatus !== 'verified') {
      return {
        allowed: false,
        reason:
          'Pharmacy license verification is required before publishing regulated OTC, dermocosmetic, or medical supply listings.',
      };
    }
  }

  return { allowed: true };
}

export interface ParsedCsvProductRow {
  rowNumber: number;
  nameEn: string;
  nameAr: string;
  brand: string;
  category: MarketplaceCategory;
  regulatoryClass: RegulatoryClass;
  priceEgp: number;
  sku: string;
  stock: number;
  expiryDate?: string;
  batchNumber?: string;
  error?: string;
}

export function parseProductsCsv(
  csvText: string,
  store: Pick<Store, 'businessType' | 'approvalStatus' | 'pharmacyVerificationStatus'>,
): { valid: ParsedCsvProductRow[]; invalid: ParsedCsvProductRow[] } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return { valid: [], invalid: [] };

  const startIdx = lines[0].toLowerCase().includes('nameen') || lines[0].toLowerCase().includes('sku') ? 1 : 0;
  const valid: ParsedCsvProductRow[] = [];
  const invalid: ParsedCsvProductRow[] = [];

  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const [
      nameEn = '',
      nameAr = '',
      brand = '',
      rawCategory = 'Skincare',
      rawPrice = '0',
      sku = '',
      rawStock = '0',
      expiryDate = '',
      batchNumber = '',
      rawRx = 'false',
    ] = cols;

    const priceEgp = Number(rawPrice);
    const stock = Number(rawStock);
    const prescriptionRequired = rawRx.toLowerCase() === 'true' || rawRx.toLowerCase() === 'yes';
    const isPharmacyCat = [
      'OTC Permitted',
      'Dermocosmetics',
      'Vitamins & Wellness',
      'Medical Supplies',
      'Pharmacy Personal Care',
    ].includes(rawCategory);
    const department: Department = isPharmacyCat ? 'pharmacy' : 'beauty';
    const regulatoryClass: RegulatoryClass = isPharmacyCat
      ? rawCategory === 'Dermocosmetics'
        ? 'Dermocosmetic'
        : rawCategory === 'Medical Supplies'
          ? 'Medical Supply'
          : rawCategory === 'Pharmacy Personal Care'
            ? 'Personal Care'
            : (rawCategory as RegulatoryClass)
      : 'Cosmetic';

    const row: ParsedCsvProductRow = {
      rowNumber: i + 1,
      nameEn,
      nameAr: nameAr || nameEn,
      brand: brand || 'Independent Brand',
      category: rawCategory as MarketplaceCategory,
      regulatoryClass,
      priceEgp: Number.isFinite(priceEgp) ? Math.round(priceEgp) : 0,
      sku: sku || `SKU-${i + 1}`,
      stock: Number.isFinite(stock) ? Math.max(0, Math.floor(stock)) : 0,
      expiryDate: expiryDate || undefined,
      batchNumber: batchNumber || undefined,
    };

    if (!nameEn || !sku || !Number.isFinite(priceEgp) || priceEgp <= 0) {
      row.error = 'Missing required Name, SKU, or valid positive EGP price.';
      invalid.push(row);
      continue;
    }

    const compliance = validateProductCompliance({
      department,
      regulatoryClass,
      prescriptionRequired,
      store,
      nameEn,
    });
    if (!compliance.allowed) {
      row.error = compliance.reason;
      invalid.push(row);
      continue;
    }

    valid.push(row);
  }

  return { valid, invalid };
}

export interface ProductFilterOptions {
  search?: string;
  department?: Department | 'all';
  category?: string;
  brand?: string;
  storeId?: string;
  maxPrice?: number;
  inStockOnly?: boolean;
  sortBy?: 'popularity' | 'price-asc' | 'price-desc' | 'rating';
}

export function filterAndSortMarketplaceProducts(
  products: Product[],
  options: ProductFilterOptions,
): Product[] {
  const q = (options.search ?? '').trim().toLowerCase();

  const filtered = products.filter((p) => {
    if (p.moderationStatus !== 'approved') return false;
    if (options.department && options.department !== 'all' && p.department !== options.department) {
      return false;
    }
    if (options.category && options.category !== 'All' && p.category !== options.category) {
      return false;
    }
    if (options.brand && options.brand !== 'All' && p.brand !== options.brand) {
      return false;
    }
    if (options.storeId && options.storeId !== 'All' && p.storeId !== options.storeId) {
      return false;
    }
    if (typeof options.maxPrice === 'number' && options.maxPrice > 0 && getEffectivePrice(p) > options.maxPrice) {
      return false;
    }
    if (options.inStockOnly && p.stock <= 0) {
      return false;
    }
    if (q) {
      const hay = `${p.nameEn} ${p.nameAr} ${p.brand} ${p.storeName} ${p.category} ${p.ingredients}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (options.sortBy) {
    case 'price-asc':
      sorted.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
      break;
    case 'price-desc':
      sorted.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
      break;
    case 'rating':
      sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    case 'popularity':
    default:
      sorted.sort((a, b) => b.reviewCount - a.reviewCount || b.rating - a.rating);
      break;
  }
  return sorted;
}

export function filterStores(
  stores: Store[],
  opts: {
    search?: string;
    businessType?: BusinessType | 'All';
    governorate?: string;
    openOnly?: boolean;
  },
): Store[] {
  const q = (opts.search ?? '').trim().toLowerCase();
  return stores.filter((s) => {
    if (s.approvalStatus !== 'approved') return false;
    if (opts.businessType && opts.businessType !== 'All' && s.businessType !== opts.businessType) {
      return false;
    }
    if (opts.governorate && opts.governorate !== 'All' && s.governorate !== opts.governorate) {
      return false;
    }
    if (opts.openOnly && !s.isOpen) return false;
    if (q) {
      const hay = `${s.nameEn} ${s.nameAr} ${s.businessType} ${s.city} ${s.governorate} ${s.categories.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function computeStoreAnalytics(storeId: string, suborders: Suborder[]) {
  const own = suborders.filter((s) => s.storeId === storeId);
  const active = own.filter((s) => s.status !== 'Cancelled' && s.status !== 'Refunded');
  const grossSalesEgp = active.reduce((sum, s) => sum + s.subtotalEgp, 0);
  const totalDiscountsEgp = active.reduce((sum, s) => sum + s.discountEgp, 0);
  const totalCommissionEgp = active.reduce((sum, s) => sum + s.commissionEgp, 0);
  const netEarningsEgp = active.reduce((sum, s) => sum + s.netSellerAmountEgp, 0);
  const pendingCount = own.filter((s) =>
    ['Pending', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Out for Delivery'].includes(s.status),
  ).length;
  const completedCount = own.filter((s) => s.status === 'Delivered').length;
  const cancelledCount = own.filter((s) => s.status === 'Cancelled' || s.status === 'Refunded').length;

  return {
    totalSuborders: own.length,
    pendingCount,
    completedCount,
    cancelledCount,
    grossSalesEgp,
    totalDiscountsEgp,
    totalCommissionEgp,
    netEarningsEgp,
  };
}

export function getExpiryStatus(expiryDate?: string, referenceDate = '2026-11-27'): 'ok' | 'expiring_soon' | 'expired' | 'none' {
  if (!expiryDate) return 'none';
  const ref = new Date(referenceDate).getTime();
  const exp = new Date(expiryDate).getTime();
  if (Number.isNaN(exp)) return 'none';
  const diffDays = Math.floor((exp - ref) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'expired';
  if (diffDays <= 90) return 'expiring_soon';
  return 'ok';
}

export interface ProductPurchaseEligibility {
  eligible: boolean;
  hasPurchased: boolean;
  qualifyingSuborder: Suborder | null;
  purchasedVariant?: string;
  existingReview: Review | null;
}

/**
 * Checks whether a given user has purchased a specific product in a non-cancelled,
 * non-refunded suborder and whether they have already published a review for it.
 */
export function checkProductPurchaseEligibility(
  productId: string,
  userUid: string | undefined,
  suborders: Suborder[],
  reviews: Review[],
): ProductPurchaseEligibility {
  if (!userUid) {
    return {
      eligible: false,
      hasPurchased: false,
      qualifyingSuborder: null,
      existingReview: null,
    };
  }

  const existingReview =
    reviews.find(
      (r) => r.targetType === 'product' && r.targetId === productId && r.authorUid === userUid,
    ) ?? null;

  const matchingSuborders = suborders.filter(
    (s) =>
      s.customerUid === userUid &&
      s.status !== 'Cancelled' &&
      s.status !== 'Refunded' &&
      s.items.some((it) => it.productId === productId),
  );

  if (matchingSuborders.length === 0) {
    return {
      eligible: false,
      hasPurchased: false,
      qualifyingSuborder: null,
      existingReview,
    };
  }

  // Prefer Delivered suborders first, then most recent
  const sorted = [...matchingSuborders].sort((a, b) => {
    if (a.status === 'Delivered' && b.status !== 'Delivered') return -1;
    if (b.status === 'Delivered' && a.status !== 'Delivered') return 1;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const qualifyingSuborder = sorted[0];
  const matchedItem = qualifyingSuborder.items.find((it) => it.productId === productId);

  return {
    eligible: !existingReview,
    hasPurchased: true,
    qualifyingSuborder,
    purchasedVariant: matchedItem?.selectedVariant,
    existingReview,
  };
}

export interface RatingBreakdownRow {
  stars: 5 | 4 | 3 | 2 | 1;
  count: number;
  percent: number;
}

export interface ProductRatingSummary {
  averageRating: number;
  totalCount: number;
  breakdown: RatingBreakdownRow[];
}

export function computeProductRatingSummary(productReviews: Review[]): ProductRatingSummary {
  const totalCount = productReviews.length;
  const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;

  for (const r of productReviews) {
    const clamped = Math.min(5, Math.max(1, Math.round(r.rating)));
    counts[clamped] = (counts[clamped] ?? 0) + 1;
    sum += clamped;
  }

  const averageRating = totalCount > 0 ? Number((sum / totalCount).toFixed(1)) : 0;
  const starsOrder: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];
  const breakdown: RatingBreakdownRow[] = starsOrder.map((stars) => ({
    stars,
    count: counts[stars] ?? 0,
    percent: totalCount > 0 ? Math.round(((counts[stars] ?? 0) / totalCount) * 100) : 0,
  }));

  return { averageRating, totalCount, breakdown };
}

export type ReviewSortOption = 'recent' | 'highest' | 'lowest';

export function sortAndFilterProductReviews(
  productReviews: Review[],
  options: { starFilter: number | 'all'; sortBy: ReviewSortOption },
): Review[] {
  const filtered =
    options.starFilter === 'all'
      ? [...productReviews]
      : productReviews.filter((r) => Math.round(r.rating) === options.starFilter);

  switch (options.sortBy) {
    case 'highest':
      filtered.sort((a, b) => b.rating - a.rating || b.createdAt.localeCompare(a.createdAt));
      break;
    case 'lowest':
      filtered.sort((a, b) => a.rating - b.rating || b.createdAt.localeCompare(a.createdAt));
      break;
    case 'recent':
    default:
      filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
  }

  return filtered;
}

export function getSalonReviews(reviews: Review[], salonId: string): Review[] {
  return reviews.filter((r) => r.targetType === 'salon' && r.targetId === salonId);
}

export function computeSalonRatingSummary(
  reviews: Review[],
  salonId: string,
): ProductRatingSummary {
  const salonReviews = getSalonReviews(reviews, salonId);
  return computeProductRatingSummary(salonReviews);
}

export interface SalonReviewEligibility {
  canReview: boolean;
  verifiedVisit: boolean;
  qualifyingBooking: SalonBooking | null;
  visitedServiceName?: string;
  existingReview: Review | null;
}

export function checkSalonReviewEligibility(
  salonId: string,
  userUid: string | undefined,
  bookings: SalonBooking[],
  reviews: Review[],
): SalonReviewEligibility {
  if (!userUid) {
    return {
      canReview: false,
      verifiedVisit: false,
      qualifyingBooking: null,
      existingReview: null,
    };
  }

  const existingReview =
    reviews.find(
      (r) => r.targetType === 'salon' && r.targetId === salonId && r.authorUid === userUid,
    ) ?? null;

  const matchingBookings = bookings.filter(
    (b) =>
      b.salonId === salonId &&
      b.customerUid === userUid &&
      b.status !== 'Cancelled',
  );

  // Prefer Completed bookings first, then Confirmed/Pending by most recent
  const sortedBookings = [...matchingBookings].sort((a, b) => {
    if (a.status === 'Completed' && b.status !== 'Completed') return -1;
    if (b.status === 'Completed' && a.status !== 'Completed') return 1;
    return b.appointmentDate.localeCompare(a.appointmentDate);
  });

  const qualifyingBooking = sortedBookings[0] ?? null;

  return {
    canReview: !existingReview,
    verifiedVisit: Boolean(qualifyingBooking),
    qualifyingBooking,
    visitedServiceName: qualifyingBooking?.serviceName,
    existingReview,
  };
}

export function filterSalons(
  salons: Salon[],
  opts: {
    search?: string;
    specialty?: SalonSpecialty | 'All';
    governorate?: string;
    homeServiceOnly?: boolean;
  },
): Salon[] {
  const q = (opts.search ?? '').trim().toLowerCase();
  return salons.filter((salon) => {
    if (opts.specialty && opts.specialty !== 'All' && !salon.specialties.includes(opts.specialty)) {
      return false;
    }
    if (opts.governorate && opts.governorate !== 'All' && salon.governorate !== opts.governorate) {
      return false;
    }
    if (opts.homeServiceOnly && !salon.homeServiceAvailable) {
      return false;
    }
    if (q) {
      const servicesHay = salon.services.map((s) => `${s.nameEn} ${s.nameAr}`).join(' ');
      const hay = `${salon.nameEn} ${salon.nameAr} ${salon.city} ${salon.governorate} ${salon.specialties.join(' ')} ${servicesHay}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function isSalonSlotBooked(
  bookings: SalonBooking[],
  salonId: string,
  appointmentDate: string,
  timeSlot: string,
): boolean {
  return bookings.some(
    (b) =>
      b.salonId === salonId &&
      b.appointmentDate === appointmentDate &&
      b.timeSlot === timeSlot &&
      b.status !== 'Cancelled',
  );
}

export function computeSalonBookingTotal(
  servicePriceEgp: number,
  visitMode: SalonVisitMode,
  homeServiceFeeEgp: number,
): number {
  const base = Math.max(0, Math.round(servicePriceEgp));
  const homeFee = visitMode === 'Home Service' ? Math.max(0, Math.round(homeServiceFeeEgp)) : 0;
  return base + homeFee;
}

export function formatDuration(durationMins: number, locale: Locale = 'en'): string {
  const mins = Math.max(0, Math.round(durationMins));
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;

  if (locale === 'ar') {
    if (hrs === 0) return `${rem} دقيقة`;
    if (rem === 0) return hrs === 1 ? '1 ساعة' : `${hrs} ساعات`;
    return `${hrs} ساعة و${rem} دقيقة`;
  }

  if (hrs === 0) return `${rem} mins`;
  const hrLabel = hrs === 1 ? '1 hr' : `${hrs} hrs`;
  if (rem === 0) return hrLabel;
  return `${hrLabel} ${rem} mins`;
}

export type SalonServiceSortOption = 'curated' | 'price-asc' | 'price-desc' | 'duration-asc';

export function filterAndSortSalonServices(
  services: SalonService[],
  options: {
    specialty?: SalonSpecialty | 'All';
    search?: string;
    sortBy?: SalonServiceSortOption;
  },
): SalonService[] {
  const q = (options.search ?? '').trim().toLowerCase();
  const filtered = services.filter((srv) => {
    if (options.specialty && options.specialty !== 'All' && srv.specialty !== options.specialty) {
      return false;
    }
    if (q) {
      const highlights = [...(srv.highlightsEn ?? []), ...(srv.highlightsAr ?? [])].join(' ');
      const hay = `${srv.nameEn} ${srv.nameAr} ${srv.descriptionEn} ${srv.descriptionAr} ${srv.specialty} ${highlights}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (options.sortBy) {
    case 'price-asc':
      sorted.sort((a, b) => a.priceEgp - b.priceEgp || a.durationMins - b.durationMins);
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.priceEgp - a.priceEgp || b.durationMins - a.durationMins);
      break;
    case 'duration-asc':
      sorted.sort((a, b) => a.durationMins - b.durationMins || a.priceEgp - b.priceEgp);
      break;
    case 'curated':
    default:
      break;
  }
  return sorted;
}

export interface SalonMenuStats {
  serviceCount: number;
  minPriceEgp: number;
  maxPriceEgp: number;
  minDurationMins: number;
  maxDurationMins: number;
  categories: SalonSpecialty[];
}

export function getSalonMenuStats(salon: Pick<Salon, 'services'>): SalonMenuStats {
  if (salon.services.length === 0) {
    return {
      serviceCount: 0,
      minPriceEgp: 0,
      maxPriceEgp: 0,
      minDurationMins: 0,
      maxDurationMins: 0,
      categories: [],
    };
  }
  const prices = salon.services.map((s) => s.priceEgp);
  const durations = salon.services.map((s) => s.durationMins);
  const seen = new Set<SalonSpecialty>();
  const categories: SalonSpecialty[] = [];
  for (const s of salon.services) {
    if (!seen.has(s.specialty)) {
      seen.add(s.specialty);
      categories.push(s.specialty);
    }
  }
  return {
    serviceCount: salon.services.length,
    minPriceEgp: Math.min(...prices),
    maxPriceEgp: Math.max(...prices),
    minDurationMins: Math.min(...durations),
    maxDurationMins: Math.max(...durations),
    categories,
  };
}

export interface LatLngBoundsLiteral {
  north: number;
  south: number;
  east: number;
  west: number;
}

export const CAIRO_DEFAULT_CENTER = { lat: 30.0444, lng: 31.2357 };

export function computeSalonsBounds(
  salons: Pick<Salon, 'coordinates'>[],
): { center: { lat: number; lng: number }; bounds: LatLngBoundsLiteral | null } {
  if (salons.length === 0) {
    return { center: CAIRO_DEFAULT_CENTER, bounds: null };
  }

  let north = -90;
  let south = 90;
  let east = -180;
  let west = 180;

  for (const s of salons) {
    const { lat, lng } = s.coordinates;
    if (lat > north) north = lat;
    if (lat < south) south = lat;
    if (lng > east) east = lng;
    if (lng < west) west = lng;
  }

  return {
    center: {
      lat: Number(((north + south) / 2).toFixed(6)),
      lng: Number(((east + west) / 2).toFixed(6)),
    },
    bounds: { north, south, east, west },
  };
}

export function getSalonDirectionsUrl(salon: Pick<Salon, 'coordinates'>): string {
  const { lat, lng } = salon.coordinates;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}

export function parseSalonAppointmentDateTime(
  appointmentDate: string,
  timeSlot: string,
): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(appointmentDate.trim());
  if (!dateMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);

  let hours = 12;
  let minutes = 0;
  const timeMatch = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(timeSlot.trim());
  if (timeMatch) {
    hours = Number(timeMatch[1]);
    minutes = Number(timeMatch[2]);
    const meridiem = timeMatch[3]?.toUpperCase();
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
  }

  const parsed = new Date(year, month, day, hours, minutes, 0, 0);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export interface BookingCountdownInfo {
  isUpcoming: boolean;
  isSoon: boolean;
  daysUntil: number;
  hoursUntil: number;
  label: string;
}

export function getBookingCountdown(
  booking: Pick<SalonBooking, 'appointmentDate' | 'timeSlot' | 'status'>,
  now: Date = new Date(),
  locale: Locale = 'en',
): BookingCountdownInfo {
  const target = parseSalonAppointmentDateTime(booking.appointmentDate, booking.timeSlot);
  if (!target) {
    return {
      isUpcoming: false,
      isSoon: false,
      daysUntil: 0,
      hoursUntil: 0,
      label: booking.appointmentDate,
    };
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTargetDay = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate(),
  ).getTime();
  const daysUntil = Math.round((startOfTargetDay - startOfToday) / (1000 * 60 * 60 * 24));
  const diffMs = target.getTime() - now.getTime();
  const hoursUntil = Math.max(0, Math.round(diffMs / (1000 * 60 * 60)));

  const activeStatus = booking.status === 'Pending' || booking.status === 'Confirmed';
  const isUpcoming = activeStatus && (diffMs >= 0 || daysUntil >= 0);
  const isSoon = isUpcoming && daysUntil <= 3;

  if (!activeStatus) {
    return {
      isUpcoming: false,
      isSoon: false,
      daysUntil,
      hoursUntil: 0,
      label:
        booking.status === 'Completed'
          ? locale === 'ar'
            ? 'زيارة مكتملة'
            : 'Completed visit'
          : locale === 'ar'
            ? 'حجز ملغي'
            : 'Cancelled',
    };
  }

  if (daysUntil < 0) {
    return {
      isUpcoming: false,
      isSoon: false,
      daysUntil,
      hoursUntil: 0,
      label: locale === 'ar' ? 'موعد سابق' : 'Past date',
    };
  }

  if (daysUntil === 0) {
    return {
      isUpcoming: true,
      isSoon: true,
      daysUntil: 0,
      hoursUntil,
      label:
        locale === 'ar'
          ? `اليوم · ${booking.timeSlot}`
          : `Today · ${booking.timeSlot}`,
    };
  }

  if (daysUntil === 1) {
    return {
      isUpcoming: true,
      isSoon: true,
      daysUntil: 1,
      hoursUntil,
      label:
        locale === 'ar'
          ? `غداً · ${booking.timeSlot}`
          : `Tomorrow · ${booking.timeSlot}`,
    };
  }

  return {
    isUpcoming: true,
    isSoon,
    daysUntil,
    hoursUntil,
    label:
      locale === 'ar'
        ? `بعد ${daysUntil} أيام · ${booking.timeSlot}`
        : `In ${daysUntil} days · ${booking.timeSlot}`,
  };
}

export function getUpcomingSalonReminders(
  bookings: SalonBooking[],
  now: Date = new Date(),
): SalonBooking[] {
  return bookings
    .filter((b) => {
      if (b.status !== 'Pending' && b.status !== 'Confirmed') return false;
      return getBookingCountdown(b, now, 'en').isUpcoming;
    })
    .sort((a, b) => {
      const da = parseSalonAppointmentDateTime(a.appointmentDate, a.timeSlot)?.getTime() ?? 0;
      const db = parseSalonAppointmentDateTime(b.appointmentDate, b.timeSlot)?.getTime() ?? 0;
      return da - db;
    });
}

export interface SalonBookingSummary {
  total: number;
  pending: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  upcomingCount: number;
  activeRemindersCount: number;
}

export function summarizeSalonBookings(
  bookings: SalonBooking[],
  now: Date = new Date(),
): SalonBookingSummary {
  const upcoming = getUpcomingSalonReminders(bookings, now);
  return {
    total: bookings.length,
    pending: bookings.filter((b) => b.status === 'Pending').length,
    confirmed: bookings.filter((b) => b.status === 'Confirmed').length,
    completed: bookings.filter((b) => b.status === 'Completed').length,
    cancelled: bookings.filter((b) => b.status === 'Cancelled').length,
    upcomingCount: upcoming.length,
    activeRemindersCount: upcoming.filter((b) => b.reminderEnabled !== false).length,
  };
}

export type BookingFilterTab = 'All' | 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

export function filterAndSortSalonBookings(
  bookings: SalonBooking[],
  filter: BookingFilterTab,
): SalonBooking[] {
  const filtered =
    filter === 'All' ? [...bookings] : bookings.filter((b) => b.status === filter);

  const rank: Record<SalonBooking['status'], number> = {
    Pending: 0,
    Confirmed: 1,
    Completed: 2,
    Cancelled: 3,
  };

  return filtered.sort((a, b) => {
    const aUpcoming = a.status === 'Pending' || a.status === 'Confirmed';
    const bUpcoming = b.status === 'Pending' || b.status === 'Confirmed';
    if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;

    const ta = parseSalonAppointmentDateTime(a.appointmentDate, a.timeSlot)?.getTime() ?? 0;
    const tb = parseSalonAppointmentDateTime(b.appointmentDate, b.timeSlot)?.getTime() ?? 0;
    if (aUpcoming && bUpcoming) {
      if (ta !== tb) return ta - tb;
      return rank[a.status] - rank[b.status];
    }
    return tb - ta;
  });
}

function formatIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `T${pad(date.getHours())}${pad(date.getMinutes())}00`
  );
}

export function buildBookingCalendarIcs(booking: SalonBooking): string {
  const start = parseSalonAppointmentDateTime(booking.appointmentDate, booking.timeSlot) ?? new Date();
  const end = new Date(start.getTime() + Math.max(15, booking.durationMins) * 60 * 1000);
  const escapeIcs = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\n/g, '\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Glowly Marketplace//Salon Appointments//EN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@glowly.marketplace`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${escapeIcs(`${booking.serviceName} — ${booking.salonName}`)}`,
    `LOCATION:${escapeIcs(booking.locationLabel)}`,
    `DESCRIPTION:${escapeIcs(
      `Glowly Booking #${booking.id} (${booking.status}) · ${booking.visitMode}${
        booking.specialistName ? ` · Specialist: ${booking.specialistName}` : ''
      }`,
    )}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT2H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs(`Upcoming salon appointment at ${booking.salonName} in 2 hours`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

// ============================================================================
// GLOWLY LOYALTY & REWARDS PROGRAM (Purchases + Salon Visits -> Discount Vouchers)
// ============================================================================

export interface LoyaltyRewardOption {
  id: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  pointsCost: number;
  discountPercent: number;
  minSpendEgp: number;
  codePrefix: string;
}

export const LOYALTY_REWARD_CATALOG: LoyaltyRewardOption[] = [
  {
    id: 'reward-10-off',
    titleEn: '10% Off Marketplace Order',
    titleAr: 'خصم 10% على طلب المتجر',
    descriptionEn: 'Valid across verified beauty & pharmacy stores on orders of EGP 300+.',
    descriptionAr: 'صالح على متاجر التجميل والصيدليات المعتمدة للطلبات من 300 ج.م فأكثر.',
    pointsCost: 200,
    discountPercent: 10,
    minSpendEgp: 300,
    codePrefix: 'GLW10',
  },
  {
    id: 'reward-15-off',
    titleEn: '15% Off Beauty & Care',
    titleAr: 'خصم 15% على التجميل والعناية',
    descriptionEn: 'Redeemable at multi-vendor checkout on orders of EGP 500+.',
    descriptionAr: 'قابل للاستخدام في سلة الشراء متعددة البائعين للطلبات من 500 ج.م فأكثر.',
    pointsCost: 350,
    discountPercent: 15,
    minSpendEgp: 500,
    codePrefix: 'GLW15',
  },
  {
    id: 'reward-20-off',
    titleEn: '20% Off Prestige Routine',
    titleAr: 'خصم 20% على روتين العناية الفاخر',
    descriptionEn: 'Save 20% across your curated Glowly bag on orders of EGP 800+.',
    descriptionAr: 'وفر 20% على حقيبة جلولي للطلبات من 800 ج.م فأكثر.',
    pointsCost: 600,
    discountPercent: 20,
    minSpendEgp: 800,
    codePrefix: 'GLW20',
  },
  {
    id: 'reward-25-off',
    titleEn: '25% Off Privé Ritual',
    titleAr: 'خصم 25% خاص بأعضاء بريفيه',
    descriptionEn: 'Our highest loyalty voucher for full beauty & dermocosmetic hauls (EGP 1,200+).',
    descriptionAr: 'أعلى قسيمة ولاء لمشتريات التجميل والعناية الطبية للطلبات من 1,200 ج.م فأكثر.',
    pointsCost: 950,
    discountPercent: 25,
    minSpendEgp: 1200,
    codePrefix: 'GLW25',
  },
];

export interface LoyaltyTierInfo {
  id: LoyaltyTierId;
  nameEn: string;
  nameAr: string;
  minPoints: number;
  nextTierNameEn: string | null;
  nextTierNameAr: string | null;
  nextTierMinPoints: number | null;
  pointsToNextTier: number;
  progressPercent: number;
  perkEn: string;
  perkAr: string;
}

export type LoyaltyLedgerEntryType = 'purchase' | 'salon' | 'redemption';

export interface LoyaltyLedgerEntry {
  id: string;
  type: LoyaltyLedgerEntryType;
  pointsDelta: number;
  pending: boolean;
  titleEn: string;
  titleAr: string;
  referenceId: string;
  subtitleEn: string;
  subtitleAr: string;
  date: string;
}

export interface CustomerLoyaltySummary {
  availablePoints: number;
  lifetimePoints: number;
  pendingPoints: number;
  purchasePoints: number;
  salonPoints: number;
  redeemedPoints: number;
  activeVoucherCount: number;
  tier: LoyaltyTierInfo;
  ledger: LoyaltyLedgerEntry[];
}

/**
 * Earns 1 point per EGP 10 of net merchandise spend (subtotal minus discount).
 * Cancelled and refunded orders earn 0 points.
 */
export function calculateOrderPoints(order: Order): number {
  if (order.status === 'Cancelled' || order.status === 'Refunded') return 0;
  const netMerchandise = Math.max(0, order.subtotalEgp - order.discountEgp);
  return Math.floor(netMerchandise / 10);
}

/**
 * Earns 1.5x beauty bonus points (1.5 pts per EGP 10) for salon & spa appointments.
 * Cancelled bookings earn 0 points.
 */
export function calculateSalonBookingPoints(booking: SalonBooking): number {
  if (booking.status === 'Cancelled') return 0;
  return Math.round((Math.max(0, booking.priceEgp) * 1.5) / 10);
}

export function resolveLoyaltyTier(lifetimePoints: number): LoyaltyTierInfo {
  const safePts = Math.max(0, lifetimePoints);
  if (safePts >= 1500) {
    return {
      id: 'burgundy',
      nameEn: 'Burgundy Privé',
      nameAr: 'بورغندي بريفيه',
      minPoints: 1500,
      nextTierNameEn: null,
      nextTierNameAr: null,
      nextTierMinPoints: null,
      pointsToNextTier: 0,
      progressPercent: 100,
      perkEn: 'Priority salon concierge & 25% Privé voucher access',
      perkAr: 'أولوية حجز الصالونات والوصول لقسائم خصم 25%',
    };
  }
  if (safePts >= 500) {
    const progressPercent = Math.min(100, Math.round(((safePts - 500) / (1500 - 500)) * 100));
    return {
      id: 'velvet',
      nameEn: 'Velvet Rose',
      nameAr: 'فيلفيت روز',
      minPoints: 500,
      nextTierNameEn: 'Burgundy Privé',
      nextTierNameAr: 'بورغندي بريفيه',
      nextTierMinPoints: 1500,
      pointsToNextTier: 1500 - safePts,
      progressPercent,
      perkEn: '1.5× salon booking multiplier & curated seasonal vouchers',
      perkAr: 'مضاعفة نقاط الصالونات 1.5× وقسائم موسمية مميزة',
    };
  }
  const progressPercent = Math.min(100, Math.round((safePts / 500) * 100));
  return {
    id: 'rose',
    nameEn: 'Blush Rose',
    nameAr: 'بلاش روز',
    minPoints: 0,
    nextTierNameEn: 'Velvet Rose',
    nextTierNameAr: 'فيلفيت روز',
    nextTierMinPoints: 500,
    pointsToNextTier: 500 - safePts,
    progressPercent,
    perkEn: '1 pt per EGP 10 spent · 1.5× points on salon visits',
    perkAr: 'نقطة لكل 10 ج.م مشتريات · 1.5× نقاط على زيارات الصالون',
  };
}

export function computeCustomerLoyaltySummary(
  orders: Order[],
  salonBookings: SalonBooking[],
  redemptions: LoyaltyRedemption[],
): CustomerLoyaltySummary {
  let purchasePoints = 0;
  let salonPoints = 0;
  let pendingPoints = 0;
  let redeemedPoints = 0;

  const ledger: LoyaltyLedgerEntry[] = [];

  for (const order of orders) {
    const pts = calculateOrderPoints(order);
    if (pts <= 0) continue;
    purchasePoints += pts;
    const netSpend = Math.max(0, order.subtotalEgp - order.discountEgp);
    ledger.push({
      id: `loy-ord-${order.id}`,
      type: 'purchase',
      pointsDelta: pts,
      pending: false,
      titleEn: `Marketplace Order #${order.id}`,
      titleAr: `طلب متجر رقم #${order.id}`,
      referenceId: order.id,
      subtitleEn: `${order.suborderIds.length} vendor parcel(s) · EGP ${netSpend.toLocaleString('en-US')} qualifying spend`,
      subtitleAr: `${order.suborderIds.length} شحنة بائع · ${netSpend.toLocaleString('en-US')} ج.م مشتريات مؤهلة`,
      date: order.createdAt,
    });
  }

  for (const booking of salonBookings) {
    const pts = calculateSalonBookingPoints(booking);
    if (pts <= 0) continue;
    const isPending = booking.status === 'Pending';
    if (isPending) {
      pendingPoints += pts;
    } else {
      salonPoints += pts;
    }
    ledger.push({
      id: `loy-bkg-${booking.id}`,
      type: 'salon',
      pointsDelta: pts,
      pending: isPending,
      titleEn: booking.serviceName,
      titleAr: booking.serviceName,
      referenceId: booking.id,
      subtitleEn: `${booking.salonName} · ${booking.appointmentDate} · 1.5× Salon Bonus`,
      subtitleAr: `${booking.salonName} · ${booking.appointmentDate} · مكافأة الصالون 1.5×`,
      date: booking.appointmentDate || booking.createdAt,
    });
  }

  for (const redemption of redemptions) {
    redeemedPoints += redemption.pointsCost;
    ledger.push({
      id: `loy-red-${redemption.id}`,
      type: 'redemption',
      pointsDelta: -redemption.pointsCost,
      pending: false,
      titleEn: `Redeemed: ${redemption.titleEn}`,
      titleAr: `استبدال: ${redemption.titleAr}`,
      referenceId: redemption.couponCode,
      subtitleEn: `Voucher ${redemption.couponCode} · ${redemption.discountPercent}% off (Min EGP ${redemption.minSpendEgp.toLocaleString('en-US')})`,
      subtitleAr: `قسيمة ${redemption.couponCode} · خصم ${redemption.discountPercent}% (الحد الأدنى ${redemption.minSpendEgp.toLocaleString('en-US')} ج.م)`,
      date: redemption.createdAt,
    });
  }

  ledger.sort((a, b) => b.date.localeCompare(a.date));

  const lifetimePoints = purchasePoints + salonPoints;
  const availablePoints = Math.max(0, lifetimePoints - redeemedPoints);
  const activeVoucherCount = redemptions.filter((r) => r.status === 'active').length;

  return {
    availablePoints,
    lifetimePoints,
    pendingPoints,
    purchasePoints,
    salonPoints,
    redeemedPoints,
    activeVoucherCount,
    tier: resolveLoyaltyTier(lifetimePoints),
    ledger,
  };
}

// ============================================================================
// BEAUTY & SKINCARE ROUTINE QUIZ ENGINE (Multi-Vendor Products + Salon Pairing)
// ============================================================================

export type RoutineTiming = 'AM' | 'PM' | 'AM & PM';

export interface QuizRoutineStep {
  stepNumber: number;
  roleEn: string;
  roleAr: string;
  timing: RoutineTiming;
  product: Product;
  effectivePriceEgp: number;
  reasonEn: string;
  reasonAr: string;
}

export interface QuizSalonPairing {
  salon: Salon;
  service: SalonService;
  reasonEn: string;
  reasonAr: string;
}

export interface BeautyQuizRecommendation {
  archetypeTitleEn: string;
  archetypeTitleAr: string;
  summaryEn: string;
  summaryAr: string;
  amFocusEn: string;
  amFocusAr: string;
  pmFocusEn: string;
  pmFocusAr: string;
  keyActivesEn: string[];
  keyActivesAr: string[];
  steps: QuizRoutineStep[];
  totalRoutineEgp: number;
  vendorCount: number;
  estimatedLoyaltyPoints: number;
  salonPairing: QuizSalonPairing | null;
}

export function buildBeautyQuizRecommendation(
  answers: BeautyQuizAnswers,
  products: Product[],
  salons: Salon[],
): BeautyQuizRecommendation {
  const approvedInStock = products.filter(
    (p) => p.moderationStatus === 'approved' && p.stock > 0,
  );
  const byId = (id: string) => approvedInStock.find((p) => p.id === id);
  const pickFirst = (ids: string[], fallbackCategory?: MarketplaceCategory): Product | undefined => {
    for (const id of ids) {
      const found = byId(id);
      if (found) return found;
    }
    if (fallbackCategory) {
      return approvedInStock.find((p) => p.category === fallbackCategory);
    }
    return approvedInStock[0];
  };

  const goals = answers.goals.length > 0 ? answers.goals : ['glow'];
  const prefersPharmacy = answers.formulaPreference === 'clinical_pharmacy';
  const prefersIndie = answers.formulaPreference === 'indie_botanical';
  const hasGoal = (g: BeautyQuizAnswers['goals'][number]) => goals.includes(g);

  const steps: QuizRoutineStep[] = [];
  const usedProductIds = new Set<string>();

  const pushStep = (
    roleEn: string,
    roleAr: string,
    timing: RoutineTiming,
    product: Product | undefined,
    reasonEn: string,
    reasonAr: string,
  ) => {
    if (!product || usedProductIds.has(product.id)) return;
    usedProductIds.add(product.id);
    const effectivePriceEgp =
      typeof product.discountPriceEgp === 'number' && product.discountPriceEgp < product.priceEgp
        ? product.discountPriceEgp
        : product.priceEgp;
    steps.push({
      stepNumber: steps.length + 1,
      roleEn,
      roleAr,
      timing,
      product,
      effectivePriceEgp,
      reasonEn,
      reasonAr,
    });
  };

  // Step 1: Cleanse
  const cleanser =
    answers.skinType === 'sensitive' || prefersPharmacy
      ? pickFirst(['prod-elnile-micellar', 'prod-nb-cleanser'], 'Pharmacy Personal Care')
      : pickFirst(['prod-nb-cleanser', 'prod-elnile-micellar'], 'Skincare');
  pushStep(
    'Step 01 · Cleanse',
    'الخطوة 01 · التنظيف',
    'AM & PM',
    cleanser,
    answers.skinType === 'sensitive' || prefersPharmacy
      ? 'Fragrance-free pharmacy micellar cleansing removes SPF and city dust without disturbing a reactive barrier.'
      : 'pH-balanced ceramide foaming cleanse keeps pores clear while preserving hydration.',
    answers.skinType === 'sensitive' || prefersPharmacy
      ? 'تنظيف صيدلاني لطيف خالٍ من العطور يزيل واقي الشمس والشوائب دون إجهاد البشرة الحساسة.'
      : 'غسول متوازن بالسيراميد ينقي المسام بلطف ويحافظ على رطوبة البشرة.',
  );

  // Step 2: Targeted Treatment / Serum or Barrier Balm
  const wantsBarrier =
    answers.skinType === 'sensitive' ||
    answers.skinType === 'dry' ||
    hasGoal('barrier') ||
    answers.climate === 'indoor_ac';
  const primaryTreatment = wantsBarrier && !hasGoal('pores')
    ? pickFirst(['prod-shifa-dermo-balm', 'prod-nb-niacinamide'], 'Dermocosmetics')
    : pickFirst(['prod-nb-niacinamide', 'prod-shifa-dermo-balm'], 'Skincare');
  pushStep(
    'Step 02 · Treat',
    'الخطوة 02 · العلاج المركز',
    wantsBarrier && !hasGoal('pores') ? 'PM' : 'AM & PM',
    primaryTreatment,
    primaryTreatment?.id === 'prod-shifa-dermo-balm'
      ? 'Panthenol 5% + Cica visibly calms tightness, dryness from AC air, and redness overnight.'
      : '10% Niacinamide + Zinc refines visible pores, balances midday shine, and brightens uneven tone.',
    primaryTreatment?.id === 'prod-shifa-dermo-balm'
      ? 'بانثينول 5% مع سيكا يهدئ الجفاف الناتج عن التكييف ويرمم حاجز البشرة ليلاً.'
      : 'نياسيناميد 10% مع الزنك يقلل مظهر المسام ويوازن الإفرازات الدهنية ويمنح إشراقة موحدة.',
  );

  // Step 3: Daily Sun Protection
  const spfProduct =
    answers.skinType === 'oily' ||
    answers.skinType === 'combination' ||
    prefersPharmacy ||
    answers.climate === 'high_sun'
      ? pickFirst(['prod-elnile-dermo-spf', 'prod-nb-spf'], 'Dermocosmetics')
      : pickFirst(['prod-nb-spf', 'prod-elnile-dermo-spf'], 'Skincare');
  pushStep(
    'Step 03 · Protect',
    'الخطوة 03 · الحماية اليومية',
    'AM',
    spfProduct,
    spfProduct?.id === 'prod-elnile-dermo-spf'
      ? 'Pharmacy-grade anti-shine SPF 50+ built for strong Egyptian sun without clogging pores.'
      : 'Weightless invisible silk SPF 50+ fluid that layers cleanly under everyday makeup with zero white cast.',
    spfProduct?.id === 'prod-elnile-dermo-spf'
      ? 'حماية طبية SPF 50+ مضادة للمعان مثالية لشمس مصر القوية دون سد المسام.'
      : 'واقي شمس حريري خفيف SPF 50+ لا يترك أثراً أبيض وينساب بسلاسة تحت المكياج.',
  );

  // Step 4: Night Barrier Recovery or Inner Glow Boost (Complete / Luxury)
  if (answers.budget !== 'essential') {
    const secondarySkin =
      primaryTreatment?.id === 'prod-nb-niacinamide' && (wantsBarrier || prefersPharmacy)
        ? pickFirst(['prod-shifa-dermo-balm', 'prod-elnile-collagen'])
        : hasGoal('glow') && !prefersIndie
          ? pickFirst(['prod-elnile-collagen', 'prod-shifa-vitc-zinc'])
          : hasGoal('hair_body')
            ? pickFirst(['prod-nile-hair-elixir', 'prod-nile-body-oil'])
            : pickFirst(['prod-alex-guasha', 'prod-shifa-dermo-balm']);

    pushStep(
      'Step 04 · Restore & Boost',
      'الخطوة 04 · الترميم والتعزيز',
      'PM',
      secondarySkin,
      secondarySkin?.category === 'Vitamins & Wellness'
        ? 'Internal collagen & antioxidant support reinforces skin bounce and hair resilience from within.'
        : secondarySkin?.category === 'Haircare' || secondarySkin?.category === 'Body Care'
          ? 'Cold-pressed Egyptian botanicals nourish dry ends and leave skin satin-soft after your shower.'
          : 'Seals in your active serum and visibly softens fine dehydration lines while you sleep.',
      secondarySkin?.category === 'Vitamins & Wellness'
        ? 'دعم داخلي بالكولاجين والفيتامينات يعزز مرونة البشرة وقوة الشعر من الداخل.'
        : secondarySkin?.category === 'Haircare' || secondarySkin?.category === 'Body Care'
          ? 'زيوت نباتية مصرية معصورة على البارد تغذي الشعر وتمنح الجسم نعومة حريرية.'
          : 'يحبس الترطيب فوق السيروم ويدعم ترميم البشرة خلال ساعات النوم.',
    );
  }

  // Step 5: Finishing Atelier Touch (Luxury or Glam/Hair-Body goal)
  if (answers.budget === 'luxury' || (answers.budget === 'complete' && (hasGoal('glam') || hasGoal('hair_body')))) {
    const finishingTouch = hasGoal('glam')
      ? pickFirst(
          answers.budget === 'luxury'
            ? ['prod-mb-palette', 'prod-mb-velvet-lip', 'prod-mb-parfum']
            : ['prod-mb-velvet-lip', 'prod-mb-palette'],
          'Makeup',
        )
      : hasGoal('hair_body')
        ? pickFirst(['prod-nile-body-oil', 'prod-nile-hair-elixir', 'prod-alex-body-scrub'], 'Body Care')
        : pickFirst(['prod-alex-guasha', 'prod-mb-velvet-lip'], 'Beauty Tools');

    pushStep(
      'Step 05 · Finishing Touch',
      'الخطوة 05 · اللمسة الأخيرة',
      hasGoal('glam') ? 'AM' : 'PM',
      finishingTouch,
      hasGoal('glam')
        ? 'Effortless couture colour crafted to complement a luminous, well-prepped complexion.'
        : 'Elevates your evening ritual with lymphatic sculpting or aromatic botanical nourishment.',
      hasGoal('glam')
        ? 'لمسة لون أنيقة تكمل إشراقة بشرتك المجهزة بعناية.'
        : 'يرتقي بروتينك المسائي بتدليك مريح أو ترطيب نباتي عطري فاخر.',
    );
  }

  // Archetype copy & recommended actives
  let archetypeTitleEn = 'The Balanced Radiance Ritual';
  let archetypeTitleAr = 'روتين الإشراقة المتوازنة';
  let summaryEn =
    'A streamlined multi-vendor routine balancing pore clarity, hydration, and high-protection Egyptian climate defense.';
  let summaryAr =
    'روتين متكامل من متاجر وصيدليات معتمدة يوازن بين نقاء المسام والترطيب والحماية اليومية من الشمس.';
  let keyActivesEn = ['Ceramides', 'Niacinamide 10%', 'Broad-Spectrum SPF 50+'];
  let keyActivesAr = ['السيراميد', 'نياسيناميد 10%', 'واقي شمس واسع الطيف SPF 50+'];

  if (answers.skinType === 'sensitive' || hasGoal('barrier')) {
    archetypeTitleEn = 'The Calm Barrier-First Edit';
    archetypeTitleAr = 'روتين تهدئة وترميم حاجز البشرة';
    summaryEn =
      'Dermatologist-aligned, fragrance-conscious picks from licensed pharmacies and gentle Egyptian houses to soothe redness and lock in moisture.';
    summaryAr =
      'اختيارات لطيفة خالية من العطور من الصيدليات المرخصة وعلامات العناية المصرية لتهدئة الاحمرار وتقوية حاجز البشرة.';
    keyActivesEn = ['Panthenol B5', 'Madecassoside (Cica)', 'Micellar Surfactants', 'SPF 50+'];
    keyActivesAr = ['بانثينول B5', 'سيكا المهدئة', 'تنظيف ميسيلار لطيف', 'حماية SPF 50+'];
  } else if (answers.skinType === 'oily' || hasGoal('pores')) {
    archetypeTitleEn = 'The Clarifying Matte-Glow Routine';
    archetypeTitleAr = 'روتين تنقية المسام والتحكم باللمعان';
    summaryEn =
      'Featherweight, non-comedogenic formulas that regulate excess sebum in Cairo heat while keeping skin fresh and luminous.';
    summaryAr =
      'تركيبات خفيفة غير سادة للمسام تتحكم بالدهون الزائدة في أجواء مصر الحارة مع الحفاظ على نضارة البشرة.';
    keyActivesEn = ['Niacinamide 10%', 'Zinc PCA', 'Anti-Shine UV Filters'];
    keyActivesAr = ['نياسيناميد 10%', 'الزنك المنقي', 'فلاتر شمس مضادة للمعان'];
  } else if (answers.skinType === 'dry') {
    archetypeTitleEn = 'The Deep Cushion Hydration Ritual';
    archetypeTitleAr = 'روتين الترطيب العميق والامتلاء';
    summaryEn =
      'Lipid-replenishing cleansers, barrier balms, and botanical oils designed to reverse tightness and restore glass-skin bounce.';
    summaryAr =
      'غسول غني بالسيراميد مع بلسم مرمم وزيوت نباتية تعالج الجفاف وتعيد للبشرة مرونتها ونعومتها.';
    keyActivesEn = ['Ceramides', 'Panthenol B5', 'Marine Collagen', 'Prickly Pear Oil'];
    keyActivesAr = ['السيراميد', 'بانثينول B5', 'كولاجين بحري', 'زيت التين الشوكي'];
  } else if (hasGoal('glam')) {
    archetypeTitleEn = 'The Glass-Skin & Soft-Glam Atelier';
    archetypeTitleAr = 'روتين البشرة الزجاجية والمكياج الناعم';
    summaryEn =
      'Luminosity-first skincare prep paired with Cairo boutique colour so makeup melts seamlessly all day.';
    summaryAr =
      'تحضير مثالي للبشرة يمنحك إشراقة طبيعية مع لمسات مكياج ناعمة تدوم طوال اليوم.';
    keyActivesEn = ['Niacinamide', 'Silk-Finish SPF 50+', 'Velvet Lip Pigments'];
    keyActivesAr = ['نياسيناميد', 'واقي شمس حريري SPF 50+', 'ألوان مخملية ثابتة'];
  }

  // Salon Pairing Recommendation
  let salonPairing: QuizSalonPairing | null = null;
  if (salons.length > 0) {
    const findSalonAndService = (
      salonId: string,
      serviceId: string,
      reasonEn: string,
      reasonAr: string,
    ): QuizSalonPairing | null => {
      const salon = salons.find((s) => s.id === salonId) ?? salons[0];
      const service = salon.services.find((srv) => srv.id === serviceId) ?? salon.services[0];
      if (!salon || !service) return null;
      return { salon, service, reasonEn, reasonAr };
    };

    if (hasGoal('hair_body') && !hasGoal('pores') && !hasGoal('barrier')) {
      salonPairing = findSalonAndService(
        'salon-maison-zamalek',
        'srv-mz-blowout',
        'Pairs your at-home botanical oil with a professional Argan gloss blowout for mirror shine.',
        'يكمل روتين الزيوت المنزلية بجلسة سيشوار ولمعان بالأرجان في الصالون.',
      );
    } else if (hasGoal('glam')) {
      salonPairing = findSalonAndService(
        'salon-zayed-bridal',
        'srv-zb-facial',
        'Pre-event glass-skin hydration prepares your complexion for seamless soft-glam application.',
        'جلسة ترطيب البشرة الزجاجية تهيئ بشرتك لإطلالة مكياج ناعمة وثابتة.',
      );
    } else if (answers.skinType === 'sensitive' || answers.skinType === 'dry' || hasGoal('barrier')) {
      salonPairing = findSalonAndService(
        'salon-sera-spa',
        'srv-sera-barrier',
        'Clinical Cica-B5 infusion accelerates barrier recovery and calms reactive skin.',
        'جلسة سيكا B5 المتخصصة تسرّع ترميم حاجز البشرة وتهدئ التهيج والاحمرار.',
      );
    } else {
      salonPairing = findSalonAndService(
        'salon-sera-spa',
        'srv-sera-hydra',
        'Monthly deep hydro-pore renewal clears congestion and boosts serum absorption.',
        'جلسة هيدرو-جلو لتنظيف المسام بعمق تعزز امتصاص السيروم وتمنح إشراقة فورية.',
      );
    }
  }

  const totalRoutineEgp = steps.reduce((sum, s) => sum + s.effectivePriceEgp, 0);
  const vendorCount = new Set(steps.map((s) => s.product.storeId)).size;
  const estimatedLoyaltyPoints = Math.floor(totalRoutineEgp / 10);

  return {
    archetypeTitleEn,
    archetypeTitleAr,
    summaryEn,
    summaryAr,
    amFocusEn:
      answers.climate === 'high_sun'
        ? 'Cleanse gently, apply antioxidant serum, and reapply SPF 50+ every 2–3 hours outdoors.'
        : 'Gentle cleanse, targeted treatment serum, and invisible broad-spectrum SPF 50+.',
    amFocusAr:
      answers.climate === 'high_sun'
        ? 'تنظيف لطيف، سيروم الصباح، وتجديد واقي الشمس SPF 50+ كل ساعتين إلى ثلاث خارج المنزل.'
        : 'تنظيف لطيف، سيروم العناية المركز، وواقي شمس واسع الطيف SPF 50+.',
    pmFocusEn:
      wantsBarrier
        ? 'Double-cleanse SPF cleanly, then seal skin with Panthenol B5 barrier repair balm.'
        : 'Dissolve daily buildup, treat targeted concerns, and lock in overnight recovery.',
    pmFocusAr:
      wantsBarrier
        ? 'إزالة واقي الشمس بلطف ثم تغليف البشرة ببلسم بانثينول B5 لترميم الحاجز ليلاً.'
        : 'إزالة شوائب اليوم وتطبيق العلاج المركز لدعم تجدد البشرة أثناء النوم.',
    keyActivesEn,
    keyActivesAr,
    steps,
    totalRoutineEgp,
    vendorCount,
    estimatedLoyaltyPoints,
    salonPairing,
  };
}

// ============================================================================
// CUSTOMER "MY ROUTINE" ORGANIZER (Morning / Evening × Skincare / Makeup)
// ============================================================================

export interface ResolvedRoutineStep {
  item: UserRoutineItem;
  product: Product;
  effectivePriceEgp: number;
}

export interface OrganizedUserRoutine {
  morning: {
    skincare: ResolvedRoutineStep[];
    makeup: ResolvedRoutineStep[];
  };
  evening: {
    skincare: ResolvedRoutineStep[];
    makeup: ResolvedRoutineStep[];
  };
  totalSteps: number;
  morningCount: number;
  eveningCount: number;
  skincareCount: number;
  makeupCount: number;
  uniqueProductIds: string[];
  restockTotalEgp: number;
}

export function normalizeRoutineOrders(items: UserRoutineItem[]): UserRoutineItem[] {
  const buckets = new Map<string, UserRoutineItem[]>();
  for (const item of items) {
    const key = `${item.timeOfDay}:${item.track}`;
    const list = buckets.get(key) ?? [];
    list.push(item);
    buckets.set(key, list);
  }

  const normalized: UserRoutineItem[] = [];
  for (const list of buckets.values()) {
    const sorted = [...list].sort((a, b) => a.stepOrder - b.stepOrder);
    sorted.forEach((entry, idx) => {
      normalized.push({ ...entry, stepOrder: idx + 1 });
    });
  }
  return normalized;
}

export function organizeUserRoutine(
  routineItems: UserRoutineItem[],
  products: Product[],
): OrganizedUserRoutine {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const morningSkincare: ResolvedRoutineStep[] = [];
  const morningMakeup: ResolvedRoutineStep[] = [];
  const eveningSkincare: ResolvedRoutineStep[] = [];
  const eveningMakeup: ResolvedRoutineStep[] = [];

  const uniqueProductMap = new Map<string, number>();

  for (const item of routineItems) {
    const product = productMap.get(item.productId);
    if (!product) continue;
    const effectivePriceEgp =
      typeof product.discountPriceEgp === 'number' && product.discountPriceEgp < product.priceEgp
        ? product.discountPriceEgp
        : product.priceEgp;

    const step: ResolvedRoutineStep = { item, product, effectivePriceEgp };
    if (product.stock > 0 && !uniqueProductMap.has(product.id)) {
      uniqueProductMap.set(product.id, effectivePriceEgp);
    }

    if (item.timeOfDay === 'morning') {
      if (item.track === 'makeup') morningMakeup.push(step);
      else morningSkincare.push(step);
    } else {
      if (item.track === 'makeup') eveningMakeup.push(step);
      else eveningSkincare.push(step);
    }
  }

  const byStep = (a: ResolvedRoutineStep, b: ResolvedRoutineStep) =>
    a.item.stepOrder - b.item.stepOrder;

  morningSkincare.sort(byStep);
  morningMakeup.sort(byStep);
  eveningSkincare.sort(byStep);
  eveningMakeup.sort(byStep);

  const morningCount = morningSkincare.length + morningMakeup.length;
  const eveningCount = eveningSkincare.length + eveningMakeup.length;
  const skincareCount = morningSkincare.length + eveningSkincare.length;
  const makeupCount = morningMakeup.length + eveningMakeup.length;
  const uniqueProductIds = Array.from(uniqueProductMap.keys());
  const restockTotalEgp = Array.from(uniqueProductMap.values()).reduce((sum, p) => sum + p, 0);

  return {
    morning: { skincare: morningSkincare, makeup: morningMakeup },
    evening: { skincare: eveningSkincare, makeup: eveningMakeup },
    totalSteps: morningCount + eveningCount,
    morningCount,
    eveningCount,
    skincareCount,
    makeupCount,
    uniqueProductIds,
    restockTotalEgp,
  };
}

export function reorderRoutineItem(
  items: UserRoutineItem[],
  itemId: string,
  direction: 'up' | 'down',
): UserRoutineItem[] {
  const target = items.find((i) => i.id === itemId);
  if (!target) return items;

  const sameBucket = items
    .filter((i) => i.timeOfDay === target.timeOfDay && i.track === target.track)
    .sort((a, b) => a.stepOrder - b.stepOrder);
  const idx = sameBucket.findIndex((i) => i.id === itemId);
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (idx < 0 || swapIdx < 0 || swapIdx >= sameBucket.length) return items;

  const reordered = [...sameBucket];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(swapIdx, 0, moved);

  const updatedBucket = reordered.map((entry, i) => ({ ...entry, stepOrder: i + 1 }));
  const others = items.filter((i) => !(i.timeOfDay === target.timeOfDay && i.track === target.track));
  return [...others, ...updatedBucket];
}

export function moveRoutineItemSlot(
  items: UserRoutineItem[],
  itemId: string,
  targetTimeOfDay: RoutineTimeOfDay,
  targetTrack: RoutineTrack,
): { items: UserRoutineItem[]; duplicate: boolean } {
  const target = items.find((i) => i.id === itemId);
  if (!target) return { items, duplicate: false };
  if (target.timeOfDay === targetTimeOfDay && target.track === targetTrack) {
    return { items, duplicate: false };
  }

  const alreadyInTarget = items.some(
    (i) =>
      i.id !== itemId &&
      i.productId === target.productId &&
      i.timeOfDay === targetTimeOfDay &&
      i.track === targetTrack,
  );
  if (alreadyInTarget) {
    return { items, duplicate: true };
  }

  const targetCount = items.filter(
    (i) => i.timeOfDay === targetTimeOfDay && i.track === targetTrack,
  ).length;

  const updated = items.map((i) =>
    i.id === itemId
      ? {
          ...i,
          timeOfDay: targetTimeOfDay,
          track: targetTrack,
          stepOrder: targetCount + 1,
        }
      : i,
  );

  return { items: normalizeRoutineOrders(updated), duplicate: false };
}

// ============================================================================
// VIRTUAL TRY-ON (Lipstick & Eyeshadow Live Camera Shade Mapping)
// ============================================================================

export type TryOnMode = 'lipstick' | 'eyeshadow';
export type TryOnFinish = 'matte' | 'satin' | 'shimmer';

export interface TryOnShade {
  id: string;
  nameEn: string;
  nameAr: string;
  hex: string;
  finish: TryOnFinish;
  defaultIntensity: number;
  variantLabel?: string;
}

export interface VirtualTryOnConfig {
  mode: TryOnMode;
  shades: TryOnShade[];
}

const DEFAULT_LIP_SWATCHES: Array<{ hex: string; finish: TryOnFinish; intensity: number }> = [
  { hex: '#B95B6E', finish: 'matte', intensity: 0.68 },
  { hex: '#6E1F36', finish: 'matte', intensity: 0.72 },
  { hex: '#C68B82', finish: 'satin', intensity: 0.62 },
  { hex: '#A8263C', finish: 'satin', intensity: 0.7 },
  { hex: '#D06E63', finish: 'shimmer', intensity: 0.6 },
];

const CURATED_EYESHADOW_PALETTE_SHADES: TryOnShade[] = [
  {
    id: 'shade-champagne-shimmer',
    nameEn: 'Champagne Shimmer',
    nameAr: 'شامبين لامع',
    hex: '#DFC0A0',
    finish: 'shimmer',
    defaultIntensity: 0.56,
  },
  {
    id: 'shade-blush-rose',
    nameEn: 'Blush Rose',
    nameAr: 'وردي ناعم',
    hex: '#C97E8B',
    finish: 'matte',
    defaultIntensity: 0.58,
  },
  {
    id: 'shade-desert-mauve',
    nameEn: 'Desert Mauve',
    nameAr: 'موف صحراوي',
    hex: '#9B5B6E',
    finish: 'matte',
    defaultIntensity: 0.62,
  },
  {
    id: 'shade-warm-terracotta',
    nameEn: 'Warm Terracotta',
    nameAr: 'تيراكوتا دافئ',
    hex: '#B5654D',
    finish: 'matte',
    defaultIntensity: 0.6,
  },
  {
    id: 'shade-rose-quartz',
    nameEn: 'Rose Quartz Glow',
    nameAr: 'كوارتز وردي لامع',
    hex: '#D99AA8',
    finish: 'shimmer',
    defaultIntensity: 0.58,
  },
  {
    id: 'shade-burgundy-smoke',
    nameEn: 'Burgundy Smoke',
    nameAr: 'بورغندي دخاني',
    hex: '#5B1D30',
    finish: 'satin',
    defaultIntensity: 0.64,
  },
];

function inferShadeColorFromLabel(
  label: string,
  fallbackIndex: number,
): { hex: string; finish: TryOnFinish; intensity: number; nameAr?: string } {
  const lower = label.toLowerCase();
  if (lower.includes('dusty rose')) {
    return { hex: '#B95B6E', finish: 'matte', intensity: 0.68, nameAr: '130 داستي روز' };
  }
  if (lower.includes('burgundy') || lower.includes('wine') || lower.includes('plum')) {
    return { hex: '#6E1F36', finish: 'matte', intensity: 0.74, nameAr: '215 بورغندي مخملي' };
  }
  if (lower.includes('cashmere') || lower.includes('nude') || lower.includes('beige')) {
    return { hex: '#C68B82', finish: 'satin', intensity: 0.62, nameAr: '088 كشمير ناعم' };
  }
  if (lower.includes('red') || lower.includes('crimson') || lower.includes('ruby')) {
    return { hex: '#A51E32', finish: 'matte', intensity: 0.72 };
  }
  if (lower.includes('coral') || lower.includes('peach')) {
    return { hex: '#D66D5E', finish: 'satin', intensity: 0.64 };
  }
  if (lower.includes('berry') || lower.includes('mauve')) {
    return { hex: '#944360', finish: 'satin', intensity: 0.68 };
  }
  if (lower.includes('pink') || lower.includes('blush') || lower.includes('rose')) {
    return { hex: '#C76D82', finish: 'satin', intensity: 0.64 };
  }
  if (lower.includes('bronze') || lower.includes('gold') || lower.includes('champagne')) {
    return { hex: '#D6B18C', finish: 'shimmer', intensity: 0.58 };
  }
  if (lower.includes('terracotta') || lower.includes('cinnamon') || lower.includes('brown')) {
    return { hex: '#A85C47', finish: 'matte', intensity: 0.66 };
  }
  return DEFAULT_LIP_SWATCHES[fallbackIndex % DEFAULT_LIP_SWATCHES.length];
}

export function resolveVirtualTryOnConfig(product: Product): VirtualTryOnConfig | null {
  if (product.category !== 'Makeup') return null;

  const haystack = `${product.nameEn} ${product.nameAr} ${product.specifications}`.toLowerCase();
  const isLipstick = /\b(lip|lipstick|lip tint|gloss|lip balm|rouge)\b|شفاه|أحمر شفاه/.test(
    haystack,
  );
  const isEyeshadow = /\b(eye|eyeshadow|palette|shadow|eyelid)\b|عيون|ظلال/.test(haystack);

  if (!isLipstick && !isEyeshadow) {
    return null;
  }

  if (isLipstick) {
    const shades: TryOnShade[] =
      product.variants.length > 0
        ? product.variants.map((variant, idx) => {
            const inferred = inferShadeColorFromLabel(variant.label, idx);
            return {
              id: variant.id,
              nameEn: variant.label,
              nameAr: inferred.nameAr ?? variant.label,
              hex: inferred.hex,
              finish: inferred.finish,
              defaultIntensity: inferred.intensity,
              variantLabel: variant.label,
            };
          })
        : [
            {
              id: `${product.id}-rose`,
              nameEn: 'Velvet Rose',
              nameAr: 'وردي مخملي',
              hex: '#B95B6E',
              finish: 'matte',
              defaultIntensity: 0.68,
            },
            {
              id: `${product.id}-burgundy`,
              nameEn: 'Deep Burgundy',
              nameAr: 'بورغندي عميق',
              hex: '#6E1F36',
              finish: 'matte',
              defaultIntensity: 0.72,
            },
            {
              id: `${product.id}-cashmere`,
              nameEn: 'Soft Cashmere',
              nameAr: 'كشمير ناعم',
              hex: '#C68B82',
              finish: 'satin',
              defaultIntensity: 0.62,
            },
          ];

    return { mode: 'lipstick', shades };
  }

  // Eyeshadow / Palette mode
  const primaryVariantLabel = product.variants[0]?.label;
  const hasMultiShadeVariants =
    product.variants.length > 1 &&
    !product.variants.every((v) => /palette|pan|g\b|ml\b/i.test(v.label));

  if (hasMultiShadeVariants) {
    const shades: TryOnShade[] = product.variants.map((variant, idx) => {
      const inferred = inferShadeColorFromLabel(variant.label, idx);
      return {
        id: variant.id,
        nameEn: variant.label,
        nameAr: inferred.nameAr ?? variant.label,
        hex: inferred.hex,
        finish: inferred.finish,
        defaultIntensity: inferred.intensity,
        variantLabel: variant.label,
      };
    });
    return { mode: 'eyeshadow', shades };
  }

  return {
    mode: 'eyeshadow',
    shades: CURATED_EYESHADOW_PALETTE_SHADES.map((shade) => ({
      ...shade,
      variantLabel: primaryVariantLabel,
    })),
  };
}

// ============================================================================
// MONTHLY BEAUTY BOX SUBSCRIPTION (Quiz-Personalized Travel-Sized Curations)
// ============================================================================

export interface BeautyBoxTierOption {
  id: BeautyBoxTierId;
  nameEn: string;
  nameAr: string;
  taglineEn: string;
  taglineAr: string;
  monthlyPriceEgp: number;
  itemCount: number;
  estimatedRetailValueEgp: number;
  monthlyLoyaltyPoints: number;
  perkEn: string;
  perkAr: string;
  popular?: boolean;
}

export const BEAUTY_BOX_TIERS: BeautyBoxTierOption[] = [
  {
    id: 'petite',
    nameEn: 'Glowly Mini Edit',
    nameAr: 'صندوق جلولي ميني',
    taglineEn: '4 travel-sized essentials matched to your skin quiz',
    taglineAr: '4 منتجات بحجم السفر مختارة وفق نتائج اختبار بشرتك',
    monthlyPriceEgp: 390,
    itemCount: 4,
    estimatedRetailValueEgp: 1050,
    monthlyLoyaltyPoints: 40,
    perkEn: 'Free Cairo & Giza dispatch · Pause or skip any month',
    perkAr: 'شحن مجاني للقاهرة والجيزة · إيقاف مؤقت أو تخطي أي شهر',
  },
  {
    id: 'atelier',
    nameEn: 'Glowly Atelier Box',
    nameAr: 'صندوق جلولي أتيليه',
    taglineEn: '5 deluxe travel minis across indie beauty & verified pharmacies',
    taglineAr: '5 منتجات فاخرة بحجم السفر من علامات التجميل والصيدليات المعتمدة',
    monthlyPriceEgp: 590,
    itemCount: 5,
    estimatedRetailValueEgp: 1750,
    monthlyLoyaltyPoints: 65,
    perkEn: 'Priority shade matching + 15% off full-size upgrades',
    perkAr: 'مطابقة دقيقة للدرجات + خصم 15% عند شراء الحجم الكامل',
    popular: true,
  },
  {
    id: 'prestige',
    nameEn: 'Glowly Privé Ritual Box',
    nameAr: 'صندوق جلولي بريفيه الفاخر',
    taglineEn: '6 luxury travel editions incl. fragrance or dermocosmetic hero',
    taglineAr: '6 إصدارات سفر فاخرة تشمل عطر أو مستحضر صيدلاني مميز',
    monthlyPriceEgp: 890,
    itemCount: 6,
    estimatedRetailValueEgp: 2700,
    monthlyLoyaltyPoints: 100,
    perkEn: 'Includes EGP 150 partner salon credit + nationwide free delivery',
    perkAr: 'يتضمن رصيد 150 ج.م للصالونات الشريكة + توصيل مجاني لكل المحافظات',
  },
];

export interface BeautyBoxCuratedItem {
  product: Product;
  travelSizeLabelEn: string;
  travelSizeLabelAr: string;
  estimatedMiniValueEgp: number;
  matchReasonEn: string;
  matchReasonAr: string;
}

export interface PersonalizedBeautyBoxPreview {
  tier: BeautyBoxTierOption;
  editionMonthKey: string;
  editionLabelEn: string;
  editionLabelAr: string;
  personalizedNoteEn: string;
  personalizedNoteAr: string;
  items: BeautyBoxCuratedItem[];
  estimatedRetailValueEgp: number;
  monthlyPriceEgp: number;
  savingsPercent: number;
  monthlyLoyaltyPoints: number;
  isUsingQuizProfile: boolean;
}

export function getBeautyBoxTier(tierId: BeautyBoxTierId): BeautyBoxTierOption {
  return BEAUTY_BOX_TIERS.find((t) => t.id === tierId) ?? BEAUTY_BOX_TIERS[1];
}

export function computeNextBeautyBoxDispatchDate(
  deliveryDayOfMonth: number,
  skippedMonths: string[] = [],
  referenceDate: Date = new Date(),
): string {
  const safeDay = Math.min(28, Math.max(1, Math.round(deliveryDayOfMonth)));
  let year = referenceDate.getFullYear();
  let monthIdx = referenceDate.getMonth(); // 0-11

  // If today is already past or on the delivery day, start with next month
  if (referenceDate.getDate() >= safeDay) {
    monthIdx += 1;
    if (monthIdx > 11) {
      monthIdx = 0;
      year += 1;
    }
  }

  // Advance past any skipped YYYY-MM months (up to 12 hops safety bound)
  for (let i = 0; i < 12; i++) {
    const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
    if (!skippedMonths.includes(monthKey)) {
      return `${monthKey}-${String(safeDay).padStart(2, '0')}`;
    }
    monthIdx += 1;
    if (monthIdx > 11) {
      monthIdx = 0;
      year += 1;
    }
  }

  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

function getTravelSizeMeta(product: Product): {
  labelEn: string;
  labelAr: string;
  valueFraction: number;
} {
  switch (product.category) {
    case 'Skincare':
    case 'Dermocosmetics': {
      const lower = product.nameEn.toLowerCase();
      if (lower.includes('spf') || lower.includes('sun')) {
        return { labelEn: '15 ml Travel Tube', labelAr: 'أنبوب سفر 15 مل', valueFraction: 0.42 };
      }
      if (lower.includes('cleanser') || lower.includes('micellar')) {
        return { labelEn: '30 ml Mini Bottle', labelAr: 'عبوة ميني 30 مل', valueFraction: 0.38 };
      }
      if (lower.includes('balm') || lower.includes('cream')) {
        return { labelEn: '15 ml Pocket Balm', labelAr: 'بلسم جيب 15 مل', valueFraction: 0.44 };
      }
      return { labelEn: '10 ml Deluxe Dropper', labelAr: 'قطارة فاخرة 10 مل', valueFraction: 0.46 };
    }
    case 'Makeup': {
      const lower = product.nameEn.toLowerCase();
      if (lower.includes('palette')) {
        return { labelEn: 'Mini 4-Pan Travel Quad', labelAr: 'باليت سفر 4 درجات', valueFraction: 0.45 };
      }
      return { labelEn: '2.5 ml Deluxe Lip Mini', labelAr: 'أحمر شفاه ميني 2.5 مل', valueFraction: 0.48 };
    }
    case 'Fragrance':
      return { labelEn: '7.5 ml Atomizer Vial', labelAr: 'بخاخ سفر 7.5 مل', valueFraction: 0.36 };
    case 'Haircare':
    case 'Body Care':
      return { labelEn: '30 ml Travel Flask', labelAr: 'عبوة سفر 30 مل', valueFraction: 0.42 };
    case 'Vitamins & Wellness':
    case 'OTC Permitted':
    case 'Pharmacy Personal Care':
      return { labelEn: '10-Day Discovery Pack', labelAr: 'عبوة تجربة 10 أيام', valueFraction: 0.4 };
    default:
      return { labelEn: 'Travel Edition Mini', labelAr: 'إصدار سفر ميني', valueFraction: 0.42 };
  }
}

const DEFAULT_BOX_QUIZ_PROFILE: BeautyQuizAnswers = {
  skinType: 'combination',
  goals: ['glow', 'sun'],
  climate: 'mixed',
  formulaPreference: 'balanced_mix',
  budget: 'complete',
};

export function buildPersonalizedBeautyBox(
  answers: BeautyQuizAnswers | undefined,
  tierId: BeautyBoxTierId,
  products: Product[],
  options: {
    includePharmacyMinis?: boolean;
    includeMakeupSamples?: boolean;
    monthKey?: string;
  } = {},
): PersonalizedBeautyBoxPreview {
  const tier = getBeautyBoxTier(tierId);
  const includePharmacy = options.includePharmacyMinis ?? true;
  const includeMakeup = options.includeMakeupSamples ?? true;
  const isUsingQuizProfile = Boolean(answers);
  const effectiveAnswers: BeautyQuizAnswers = answers ?? DEFAULT_BOX_QUIZ_PROFILE;

  const approvedPool = products.filter((p) => {
    if (p.moderationStatus !== 'approved') return false;
    if (!includePharmacy && p.department === 'pharmacy') return false;
    if (!includeMakeup && p.category === 'Makeup') return false;
    if (p.category === 'Medical Supplies') return false;
    return true;
  });

  // First pull core matched items from the user's quiz recommendation
  const quizRec = buildBeautyQuizRecommendation(
    { ...effectiveAnswers, budget: 'luxury' },
    approvedPool,
    [],
  );

  const selected: BeautyBoxCuratedItem[] = [];
  const usedIds = new Set<string>();

  const pushProduct = (prod: Product, reasonEn: string, reasonAr: string) => {
    if (usedIds.has(prod.id) || selected.length >= tier.itemCount) return;
    usedIds.add(prod.id);
    const travel = getTravelSizeMeta(prod);
    const estimatedMiniValueEgp = Math.max(
      140,
      Math.round((getEffectivePrice(prod) * travel.valueFraction) / 10) * 10,
    );
    selected.push({
      product: prod,
      travelSizeLabelEn: travel.labelEn,
      travelSizeLabelAr: travel.labelAr,
      estimatedMiniValueEgp,
      matchReasonEn: reasonEn,
      matchReasonAr: reasonAr,
    });
  };

  for (const step of quizRec.steps) {
    if (selected.length >= tier.itemCount) break;
    pushProduct(step.product, step.reasonEn, step.reasonAr);
  }

  // Fill remaining slots with high-fit discovery minis (fragrance, makeup, hair/body, pharmacy)
  const remainingScored = approvedPool
    .filter((p) => !usedIds.has(p.id))
    .map((p) => {
      let score = p.rating * 10 + (p.bestseller ? 6 : 0) + (p.featured ? 4 : 0);
      if (effectiveAnswers.goals.includes('glam') && (p.category === 'Makeup' || p.category === 'Fragrance')) {
        score += 22;
      }
      if (effectiveAnswers.goals.includes('hair_body') && (p.category === 'Haircare' || p.category === 'Body Care')) {
        score += 22;
      }
      if (effectiveAnswers.goals.includes('barrier') && p.department === 'pharmacy') {
        score += 18;
      }
      if (effectiveAnswers.formulaPreference === 'clinical_pharmacy' && p.department === 'pharmacy') {
        score += 15;
      }
      if (effectiveAnswers.formulaPreference === 'indie_botanical' && p.department === 'beauty') {
        score += 15;
      }
      if (tierId === 'prestige' && p.category === 'Fragrance') {
        score += 20;
      }
      return { product: p, score };
    })
    .sort((a, b) => b.score - a.score);

  for (const entry of remainingScored) {
    if (selected.length >= tier.itemCount) break;
    const p = entry.product;
    const reasonEn =
      p.category === 'Fragrance'
        ? 'Discovery atomizer selected to elevate your evening ritual.'
        : p.department === 'pharmacy'
          ? 'Licensed pharmacy travel mini tailored for Egypt’s climate & barrier comfort.'
          : p.category === 'Makeup'
            ? 'Pocket-sized colour sample curated to complement your quiz profile.'
            : 'Editorial discovery mini selected from a verified Egyptian beauty house.';
    const reasonAr =
      p.category === 'Fragrance'
        ? 'بخاخ عطر بحجم السفر يضيف لمسة فاخرة لروتينك المسائي.'
        : p.department === 'pharmacy'
          ? 'منتج صيدلاني بحجم السفر مختار لدعم حاجز البشرة في أجواء مصر.'
          : p.category === 'Makeup'
            ? 'عينة مكياج عملية مختارة لتناسب ملفك الجمالي.'
            : 'اكتشاف شهري مختار من علامة تجميل مصرية معتمدة.';
    pushProduct(p, reasonEn, reasonAr);
  }

  const summedRetailValue = selected.reduce((sum, item) => sum + item.estimatedMiniValueEgp, 0);
  const estimatedRetailValueEgp = Math.max(tier.estimatedRetailValueEgp, summedRetailValue);
  const savingsPercent =
    estimatedRetailValueEgp > tier.monthlyPriceEgp
      ? Math.round(((estimatedRetailValueEgp - tier.monthlyPriceEgp) / estimatedRetailValueEgp) * 100)
      : 0;

  const editionMonthKey = options.monthKey ?? '2026-12';
  const editionLabelEn = `December 2026 · ${quizRec.archetypeTitleEn.replace(/^The /, '')}`;
  const editionLabelAr = `ديسمبر 2026 · ${quizRec.archetypeTitleAr}`;

  const personalizedNoteEn = isUsingQuizProfile
    ? `Curated from your Skin Quiz (${effectiveAnswers.skinType} skin · ${effectiveAnswers.goals.join(', ')}) with ${selected.length} travel-sized formulas.`
    : `Previewing our signature ${selected.length}-piece travel edit. Complete your 60-second Skin Quiz to lock in custom formula matching.`;
  const personalizedNoteAr = isUsingQuizProfile
    ? `مخصص وفق نتائج اختبار بشرتك مع ${selected.length} منتجات بحجم السفر تناسب احتياجاتك اليومية.`
    : `معاينة للإصدار الشهري (${selected.length} منتجات بحجم السفر). أكملي اختبار البشرة في 60 ثانية لتخصيص الصندوق لبشرتك بدقة.`;

  return {
    tier,
    editionMonthKey,
    editionLabelEn,
    editionLabelAr,
    personalizedNoteEn,
    personalizedNoteAr,
    items: selected,
    estimatedRetailValueEgp,
    monthlyPriceEgp: tier.monthlyPriceEgp,
    savingsPercent,
    monthlyLoyaltyPoints: tier.monthlyLoyaltyPoints,
    isUsingQuizProfile,
  };
}





