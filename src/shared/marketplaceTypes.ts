export type Locale = 'en' | 'ar';

export type UserRole = 'customer' | 'seller' | 'pharmacy' | 'admin';

export type BusinessType =
  | 'Beauty Brand'
  | 'Cosmetics Store'
  | 'Pharmacy'
  | 'Personal Care Store'
  | 'Beauty Retailer';

export type DeliveryModel =
  | 'Marketplace Delivery'
  | 'Seller Delivery'
  | 'Third-Party Courier';

export type Department = 'beauty' | 'pharmacy';

export type BeautyCategory =
  | 'Skincare'
  | 'Makeup'
  | 'Haircare'
  | 'Body Care'
  | 'Fragrance'
  | 'Beauty Tools'
  | 'Personal Care';

export type PharmacyCategory =
  | 'OTC Permitted'
  | 'Dermocosmetics'
  | 'Vitamins & Wellness'
  | 'Medical Supplies'
  | 'Pharmacy Personal Care';

export type MarketplaceCategory = BeautyCategory | PharmacyCategory;

export type RegulatoryClass =
  | 'Cosmetic'
  | 'Personal Care'
  | 'OTC Permitted'
  | 'Dermocosmetic'
  | 'Vitamins & Wellness'
  | 'Medical Supply';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type PharmacyVerificationStatus =
  | 'not_applicable'
  | 'pending'
  | 'verified'
  | 'rejected';

export type ModerationStatus = 'pending' | 'approved' | 'rejected';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Partially Fulfilled'
  | 'Delivered'
  | 'Cancelled'
  | 'Refunded';

export type SuborderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Pickup'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Refunded';

export type SettlementStatus =
  | 'Pending Clearance'
  | 'Ready for Settlement'
  | 'Settled (Ledger)'
  | 'Refunded';

export type PaymentMethod =
  | 'Cash on Delivery'
  | 'Card on Delivery'
  | 'Mobile Wallet / InstaPay';

export type CommissionScope = 'default' | 'category' | 'seller' | 'promotional';

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  governorate: string;
  city: string;
  streetAddress: string;
  isDefault: boolean;
}

export type RoutineTimeOfDay = 'morning' | 'evening';

export type RoutineTrack = 'skincare' | 'makeup';

export interface UserRoutineItem {
  id: string;
  productId: string;
  timeOfDay: RoutineTimeOfDay;
  track: RoutineTrack;
  stepOrder: number;
  note?: string;
}

export type BeautyBoxTierId = 'petite' | 'atelier' | 'prestige';

export type BeautyBoxStatus = 'active' | 'paused' | 'cancelled';

export interface BeautyBoxSubscription {
  status: BeautyBoxStatus;
  tierId: BeautyBoxTierId;
  monthlyPriceEgp: number;
  deliveryDayOfMonth: number;
  nextDispatchDate: string;
  addressId?: string;
  addressSummary: string;
  governorate: string;
  paymentMethod: PaymentMethod;
  includePharmacyMinis: boolean;
  includeMakeupSamples: boolean;
  skippedMonths: string[];
  subscribedAt: string;
  updatedAt: string;
}

export interface MarketplaceUser {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: UserRole;
  preferredLocale: Locale;
  storeId?: string;
  addresses: SavedAddress[];
  wishlistIds: string[];
  savedStoreIds: string[];
  routineItems: UserRoutineItem[];
  beautyQuizAnswers?: BeautyQuizAnswers;
  beautyBoxSubscription?: BeautyBoxSubscription;
  isDemoPreview?: boolean;
}

export interface Store {
  id: string;
  slug: string;
  ownerUid: string;
  businessName: string;
  nameEn: string;
  nameAr: string;
  businessType: BusinessType;
  descriptionEn: string;
  descriptionAr: string;
  logoUrl: string;
  coverUrl: string;
  governorate: string;
  city: string;
  deliveryAreas: string[];
  categories: MarketplaceCategory[];
  deliveryModel: DeliveryModel;
  deliveryFeeEgp: number;
  freeDeliveryThresholdEgp: number;
  estimatedDeliveryTime: string;
  businessHours: string;
  isOpen: boolean;
  featured: boolean;
  newlyAdded?: boolean;
  rating: number;
  reviewCount: number;
  approvalStatus: ApprovalStatus;
  pharmacyLicenseNumber?: string;
  pharmacyVerificationStatus: PharmacyVerificationStatus;
  contactPhone: string;
  contactEmail: string;
  createdAt: string;
}

export interface SellerApplication {
  id: string;
  applicantUid: string;
  businessName: string;
  storeName: string;
  storeNameAr: string;
  brandName?: string;
  businessType: BusinessType;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  governorate: string;
  taxId?: string;
  commercialRegisterDoc?: string;
  pharmacyLicenseNumber?: string;
  pharmacySyndicateDoc?: string;
  logoUrl?: string;
  coverUrl?: string;
  description: string;
  categories: MarketplaceCategory[];
  deliveryModel: DeliveryModel;
  status: 'pending' | 'approved' | 'rejected';
  reviewNotes?: string;
  createdAt: string;
}

export interface ProductVariant {
  id: string;
  label: string;
  priceDeltaEgp?: number;
  stock?: number;
}

export interface Product {
  id: string;
  storeId: string;
  sellerUid: string;
  storeName: string;
  nameEn: string;
  nameAr: string;
  brand: string;
  department: Department;
  category: MarketplaceCategory;
  regulatoryClass: RegulatoryClass;
  prescriptionRequired: false;
  descriptionEn: string;
  descriptionAr: string;
  imageUrl: string;
  priceEgp: number;
  discountPriceEgp?: number;
  sku: string;
  barcode?: string;
  stock: number;
  expiryDate?: string;
  batchNumber?: string;
  variants: ProductVariant[];
  ingredients: string;
  specifications: string;
  rating: number;
  reviewCount: number;
  featured: boolean;
  trending: boolean;
  bestseller: boolean;
  moderationStatus: ModerationStatus;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  storeId: string;
  quantity: number;
  selectedVariant?: string;
}

export interface SuborderItem {
  productId: string;
  nameEn: string;
  nameAr: string;
  sku: string;
  unitPriceEgp: number;
  quantity: number;
  selectedVariant?: string;
  imageUrl: string;
}

export interface Order {
  id: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  governorate: string;
  address: string;
  paymentMethod: PaymentMethod;
  couponCode?: string;
  subtotalEgp: number;
  discountEgp: number;
  totalDeliveryFeeEgp: number;
  grandTotalEgp: number;
  suborderIds: string[];
  status: OrderStatus;
  createdAt: string;
}

export interface Suborder {
  id: string;
  parentOrderId: string;
  customerUid: string;
  sellerUid: string;
  storeId: string;
  storeName: string;
  customerName: string;
  customerPhone: string;
  governorate: string;
  address: string;
  items: SuborderItem[];
  subtotalEgp: number;
  discountEgp: number;
  deliveryFeeEgp: number;
  commissionRatePercent: number;
  commissionEgp: number;
  netSellerAmountEgp: number;
  deliveryModel: DeliveryModel;
  courierName?: string;
  trackingCode?: string;
  status: SuborderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SettlementRecord {
  id: string;
  suborderId: string;
  sellerUid: string;
  storeId: string;
  storeName: string;
  grossAmountEgp: number;
  discountEgp: number;
  commissionEgp: number;
  deliveryFeeEgp: number;
  refundEgp: number;
  netSellerAmountEgp: number;
  status: SettlementStatus;
  createdAt: string;
}

export interface CommissionRule {
  id: string;
  scope: CommissionScope;
  targetKey: string;
  label: string;
  ratePercent: number;
  active: boolean;
  updatedAt: string;
}

export interface DeliveryZone {
  id: string;
  governorateEn: string;
  governorateAr: string;
  baseFeeEgp: number;
  estimatedWindow: string;
  active: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  discountPercent: number;
  minSpendEgp: number;
  storeId?: string;
  sellerUid?: string;
  active: boolean;
}

export interface Banner {
  id: string;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  ctaTarget: string;
  active: boolean;
}

export interface Review {
  id: string;
  authorUid: string;
  authorName: string;
  targetType: 'product' | 'store' | 'salon';
  targetId: string;
  rating: number;
  comment: string;
  suborderId?: string;
  verifiedPurchase?: boolean;
  purchasedVariant?: string;
  serviceName?: string;
  createdAt: string;
}

export interface Complaint {
  id: string;
  customerUid: string;
  customerName: string;
  suborderId?: string;
  storeName?: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Review' | 'Resolved';
  resolutionNote?: string;
  createdAt: string;
}

export interface MarketplaceNotification {
  id: string;
  recipientUid: string;
  title: string;
  body: string;
  category: 'Order' | 'Store' | 'Compliance' | 'Offer';
  read: boolean;
  createdAt: string;
}

export type SalonSpecialty = 'Hair' | 'Facial & Spa' | 'Nails & Lashes' | 'Makeup & Bridal';

export type SalonVisitMode = 'In-Salon' | 'Home Service';

export type SalonBookingStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

export interface SalonService {
  id: string;
  nameEn: string;
  nameAr: string;
  specialty: SalonSpecialty;
  durationMins: number;
  priceEgp: number;
  descriptionEn: string;
  descriptionAr: string;
  highlightsEn?: string[];
  highlightsAr?: string[];
  popular?: boolean;
}

export interface SalonCoordinates {
  lat: number;
  lng: number;
}

export interface Salon {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  imageUrl: string;
  governorate: string;
  city: string;
  addressEn: string;
  addressAr: string;
  coordinates: SalonCoordinates;
  phone: string;
  businessHours: string;
  rating: number;
  reviewCount: number;
  specialties: SalonSpecialty[];
  homeServiceAvailable: boolean;
  homeServiceFeeEgp: number;
  specialists: string[];
  timeSlots: string[];
  services: SalonService[];
}

export interface SalonBooking {
  id: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  salonId: string;
  salonName: string;
  serviceId: string;
  serviceName: string;
  specialistName?: string;
  governorate: string;
  locationLabel: string;
  appointmentDate: string;
  timeSlot: string;
  durationMins: number;
  priceEgp: number;
  visitMode: SalonVisitMode;
  notes?: string;
  reminderEnabled?: boolean;
  status: SalonBookingStatus;
  createdAt: string;
}

export type LoyaltyTierId = 'rose' | 'velvet' | 'burgundy';

export type LoyaltyRedemptionStatus = 'active' | 'used';

export interface LoyaltyRedemption {
  id: string;
  customerUid: string;
  rewardId: string;
  titleEn: string;
  titleAr: string;
  pointsCost: number;
  discountPercent: number;
  minSpendEgp: number;
  couponCode: string;
  status: LoyaltyRedemptionStatus;
  usedOrderId?: string;
  createdAt: string;
}

export type SkinTypeOption = 'oily' | 'dry' | 'combination' | 'sensitive' | 'normal';

export type BeautyGoalOption =
  | 'pores'
  | 'barrier'
  | 'glow'
  | 'sun'
  | 'hair_body'
  | 'glam';

export type ClimateRhythmOption = 'high_sun' | 'indoor_ac' | 'mixed';

export type FormulaPreferenceOption =
  | 'clinical_pharmacy'
  | 'indie_botanical'
  | 'balanced_mix';

export type RoutineBudgetOption = 'essential' | 'complete' | 'luxury';

export interface BeautyQuizAnswers {
  skinType: SkinTypeOption;
  goals: BeautyGoalOption[];
  climate: ClimateRhythmOption;
  formulaPreference: FormulaPreferenceOption;
  budget: RoutineBudgetOption;
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'stores'; filterType?: BusinessType | 'All' }
  | { page: 'storefront'; slug: string }
  | { page: 'shop'; department?: Department | 'all'; category?: string; productId?: string }
  | { page: 'pharmacy' }
  | { page: 'salons'; salonId?: string }
  | { page: 'quiz' }
  | { page: 'beauty-box' }
  | { page: 'sell' }
  | { page: 'account'; tab?: string }
  | { page: 'seller-dashboard'; tab?: string }
  | { page: 'pharmacy-portal'; tab?: string }
  | { page: 'admin'; tab?: string };

