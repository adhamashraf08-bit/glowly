import type {
  BusinessType,
  Locale,
  MarketplaceCategory,
  OrderStatus,
  SalonBookingStatus,
  SalonSpecialty,
  SuborderStatus,
} from './marketplaceTypes';

export const BEAUTY_CATEGORIES: MarketplaceCategory[] = [
  'Skincare',
  'Makeup',
  'Haircare',
  'Body Care',
  'Fragrance',
  'Beauty Tools',
  'Personal Care',
];

export const PHARMACY_CATEGORIES: MarketplaceCategory[] = [
  'OTC Permitted',
  'Dermocosmetics',
  'Vitamins & Wellness',
  'Medical Supplies',
  'Pharmacy Personal Care',
];

export const ALL_CATEGORIES: MarketplaceCategory[] = [
  ...BEAUTY_CATEGORIES,
  ...PHARMACY_CATEGORIES,
];

export const BUSINESS_TYPES: BusinessType[] = [
  'Beauty Brand',
  'Cosmetics Store',
  'Pharmacy',
  'Personal Care Store',
  'Beauty Retailer',
];

export const EGYPT_GOVERNORATES: { en: string; ar: string }[] = [
  { en: 'Cairo', ar: 'القاهرة' },
  { en: 'Giza', ar: 'الجيزة' },
  { en: 'Alexandria', ar: 'الإسكندرية' },
  { en: 'Delta & Mansoura', ar: 'الدلتا والمنصورة' },
  { en: 'Red Sea & Hurghada', ar: 'البحر الأحمر والغردقة' },
  { en: 'Upper Egypt', ar: 'صعيد مصر' },
];

export const CATEGORY_LABELS: Record<MarketplaceCategory, { en: string; ar: string }> = {
  Skincare: { en: 'Skincare', ar: 'العناية بالبشرة' },
  Makeup: { en: 'Makeup', ar: 'المكياج' },
  Haircare: { en: 'Haircare', ar: 'العناية بالشعر' },
  'Body Care': { en: 'Body Care', ar: 'العناية بالجسم' },
  Fragrance: { en: 'Fragrance', ar: 'العطور' },
  'Beauty Tools': { en: 'Beauty Tools', ar: 'أدوات التجميل' },
  'Personal Care': { en: 'Personal Care', ar: 'العناية الشخصية' },
  'OTC Permitted': { en: 'OTC Permitted', ar: 'أدوية لا وصفية مصرح بها' },
  Dermocosmetics: { en: 'Dermocosmetics', ar: 'مستحضرات طبية للبشرة' },
  'Vitamins & Wellness': { en: 'Vitamins & Wellness', ar: 'الفيتامينات والعافية' },
  'Medical Supplies': { en: 'Medical Supplies', ar: 'المستلزمات الطبية' },
  'Pharmacy Personal Care': { en: 'Pharmacy Care', ar: 'العناية الصيدلانية' },
};

export const BUSINESS_TYPE_LABELS: Record<BusinessType, { en: string; ar: string }> = {
  'Beauty Brand': { en: 'Beauty Brand', ar: 'علامة تجميل' },
  'Cosmetics Store': { en: 'Cosmetics Store', ar: 'متجر مستحضرات تجميل' },
  Pharmacy: { en: 'Licensed Pharmacy', ar: 'صيدلية مرخصة' },
  'Personal Care Store': { en: 'Personal Care Store', ar: 'متجر عناية شخصية' },
  'Beauty Retailer': { en: 'Beauty Retailer', ar: 'متجر تجميل متعدد العلامات' },
};

export const SUBORDER_STATUS_LABELS: Record<SuborderStatus, { en: string; ar: string }> = {
  Pending: { en: 'Pending', ar: 'قيد الانتظار' },
  Confirmed: { en: 'Confirmed', ar: 'تم التأكيد' },
  Preparing: { en: 'Preparing', ar: 'جاري التجهيز' },
  'Ready for Pickup': { en: 'Ready for Pickup', ar: 'جاهز للاستلام' },
  'Out for Delivery': { en: 'Out for Delivery', ar: 'خرج للتوصيل' },
  Delivered: { en: 'Delivered', ar: 'تم التوصيل' },
  Cancelled: { en: 'Cancelled', ar: 'ملغي' },
  Refunded: { en: 'Refunded', ar: 'مسترد' },
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, { en: string; ar: string }> = {
  Pending: { en: 'Pending', ar: 'قيد الانتظار' },
  Confirmed: { en: 'Confirmed', ar: 'تم التأكيد' },
  'Partially Fulfilled': { en: 'Partially Fulfilled', ar: 'مكتمل جزئياً' },
  Delivered: { en: 'Delivered', ar: 'تم التوصيل' },
  Cancelled: { en: 'Cancelled', ar: 'ملغي' },
  Refunded: { en: 'Refunded', ar: 'مسترد' },
};

export const SALON_SPECIALTIES: SalonSpecialty[] = [
  'Hair',
  'Facial & Spa',
  'Nails & Lashes',
  'Makeup & Bridal',
];

export const SALON_SPECIALTY_LABELS: Record<SalonSpecialty, { en: string; ar: string }> = {
  Hair: { en: 'Hair Styling', ar: 'الشعر والتصفيف' },
  'Facial & Spa': { en: 'Facial & Spa', ar: 'العناية بالبشرة والسبا' },
  'Nails & Lashes': { en: 'Nails & Lashes', ar: 'الأظافر والرموش' },
  'Makeup & Bridal': { en: 'Makeup & Bridal', ar: 'المكياج والعرائس' },
};

export const SALON_BOOKING_STATUS_LABELS: Record<SalonBookingStatus, { en: string; ar: string }> = {
  Pending: { en: 'Pending', ar: 'قيد الانتظار' },
  Confirmed: { en: 'Confirmed', ar: 'مؤكد' },
  Completed: { en: 'Completed', ar: 'مكتمل' },
  Cancelled: { en: 'Cancelled', ar: 'ملغي' },
};

const DICTIONARY = {
  en: {
    brandName: 'glowly',
    tagline: 'A more confident you, every day.',
    positioning: 'The ultimate destination for beauty and pharmacy shopping.',
    navHome: 'Home',
    navStores: 'Stores',
    navShop: 'Shop',
    navPharmacy: 'Pharmacy',
    navSalons: 'Salons',
    navQuiz: 'Skin Quiz',
    navBeautyBox: 'Beauty Box',
    navSell: 'Sell on Glowly',
    searchPlaceholder: 'Search products, beauty brands, stores & pharmacies...',
    heroEyebrow: 'EGYPT MULTI-VENDOR BEAUTY & PHARMACY MARKETPLACE',
    heroTitle: 'Independent beauty brands & licensed pharmacies, united.',
    heroSubtitle:
      'Shop directly from verified Egyptian cosmetic boutiques, skincare houses, and licensed local pharmacies in one seamless multi-vendor checkout.',
    ctaExploreStores: 'Explore Stores',
    ctaShopPharmacy: 'Shop Verified Pharmacy',
    ctaBookSalon: 'Book a Salon',
    ctaTakeQuiz: 'Take Skin Quiz',
    ctaBeautyBox: 'Monthly Beauty Box',
    ctaBecomeSeller: 'Sell on Glowly',
    beautyDepartment: 'Beauty & Cosmetics',
    pharmacyDepartment: 'Verified Pharmacy (Non-Rx)',
    featuredBrands: 'Featured Beauty Stores & Brands',
    featuredPharmacies: 'Verified Partner Pharmacies',
    trendingProducts: 'Trending Across Stores',
    bestSellers: 'Marketplace Best Sellers',
    beautyDeals: 'Beauty & Pharmacy Deals',
    newlyAddedStores: 'Newly Added Stores',
    nearbyStores: 'Stores Delivering Near You',
    featuredCollections: 'Curated Marketplace Collections',
    viewAllStores: 'View All Stores',
    viewStorefront: 'Visit Storefront',
    addToBag: 'Add to Bag',
    added: 'Added',
    outOfStock: 'Out of Stock',
    inStock: 'In Stock',
    soldBy: 'Sold by',
    verifiedPharmacy: 'Verified Pharmacy',
    rxBlockedNotice:
      'Pharmacy Compliance: Glowly exclusively permits verified pharmacies to list OTC, dermocosmetic, wellness, and medical supply items. Prescription-only medications are strictly prohibited.',
    demoDisclaimer:
      'Demo Marketplace Notice: Storefront seed profiles, settlement ledgers, and courier tracking codes are illustrative demo data. Real Firebase Authentication and Cloud Firestore persist live signed-in actions.',
    bagTitle: 'Multi-Vendor Shopping Bag',
    bagEmpty: 'Your bag is empty. Add items from any beauty brand or licensed pharmacy.',
    proceedCheckout: 'Proceed to Unified Checkout',
    placeOrder: 'Place Multi-Vendor Order',
    signInGoogle: 'Sign in with Google',
    signOut: 'Sign Out',
    myAccount: 'Customer Account',
    sellerPortal: 'Seller Dashboard',
    pharmacyPortal: 'Pharmacy Portal',
    adminConsole: 'Glowly Admin',
    rolePreview: 'Portal Preview',
    openNow: 'Open Now',
    closedNow: 'Closed',
    compare: 'Compare',
    comparing: 'Comparing',
  },
  ar: {
    brandName: 'جلوولي',
    tagline: 'ثقة أكبر بكِ، كل يوم.',
    positioning: 'الوجهة الأولى لتسوق التجميل والصيدليات المرخصة في مصر.',
    navHome: 'الرئيسية',
    navStores: 'المتاجر',
    navShop: 'التسوق',
    navPharmacy: 'الصيدلية',
    navSalons: 'حجز صالون',
    navQuiz: 'اختبار البشرة',
    navBeautyBox: 'صندوق الجمال',
    navSell: 'بع على جلوولي',
    searchPlaceholder: 'ابحث عن منتجات، علامات تجميل، متاجر وصيدليات...',
    heroEyebrow: 'سوق التجميل والصيدليات متعدد البائعين في مصر',
    heroTitle: 'علامات التجميل المستقلة والصيدليات المرخصة، في مكان واحد.',
    heroSubtitle:
      'تسوّق مباشرة من متاجر مستحضرات التجميل والعناية بالبشرة والصيدليات المحلية المعتمدة في مصر عبر سلة موحدة وطلبات مستقلة لكل متجر.',
    ctaExploreStores: 'استكشف المتاجر',
    ctaShopPharmacy: 'تسوق الصيدلية المعتمدة',
    ctaBookSalon: 'احجز صالون',
    ctaTakeQuiz: 'ابدأ اختبار البشرة',
    ctaBeautyBox: 'صندوق الجمال الشهري',
    ctaBecomeSeller: 'سجّل كشريك بيع',
    beautyDepartment: 'التجميل ومستحضرات العناية',
    pharmacyDepartment: 'الصيدلية المعتمدة (بدون روشتة)',
    featuredBrands: 'أبرز العلامات ومتاجر التجميل',
    featuredPharmacies: 'الصيدليات الشريكة المعتمدة',
    trendingProducts: 'الأكثر رواجاً بين المتاجر',
    bestSellers: 'الأكثر مبيعاً في السوق',
    beautyDeals: 'عروض التجميل والصيدلية',
    newlyAddedStores: 'متاجر انضمت حديثاً',
    nearbyStores: 'متاجر توصل إلى منطقتك',
    featuredCollections: 'مجموعات مختارة من السوق',
    viewAllStores: 'عرض جميع المتاجر',
    viewStorefront: 'زيارة المتجر',
    addToBag: 'أضف إلى الحقيبة',
    added: 'تمت الإضافة',
    outOfStock: 'غير متوفر',
    inStock: 'متوفر',
    soldBy: 'يباع بواسطة',
    verifiedPharmacy: 'صيدلية معتمدة',
    rxBlockedNotice:
      'الامتثال الصيدلي: يسمح جلوولي فقط للصيدليات المعتمدة بعرض المنتجات المصرح بها بدون وصفة والمستحضرات الطبية والفيتامينات. الأدوية التي تتطلب وصفة طبية محظورة تماماً.',
    demoDisclaimer:
      'تنويه بيانات العرض: المتاجر التمهيدية وسجلات التسويات وأكواد التتبع هي بيانات عرض توضيحية. يتم حفظ إجراءات المستخدمين المسجلين فعلياً عبر Firebase Auth و Cloud Firestore.',
    bagTitle: 'حقيبة التسوق متعددة المتاجر',
    bagEmpty: 'حقيبتك فارغة حالياً. أضف منتجات من أي علامة تجميل أو صيدلية مرخصة.',
    proceedCheckout: 'متابعة الدفع الموحد',
    placeOrder: 'تأكيد الطلب متعدد المتاجر',
    signInGoogle: 'تسجيل الدخول بجوجل',
    signOut: 'تسجيل الخروج',
    myAccount: 'حساب العميل',
    sellerPortal: 'لوحة البائع',
    pharmacyPortal: 'بوابة الصيدلية',
    adminConsole: 'إدارة جلوولي',
    rolePreview: 'معاينة البوابات',
    openNow: 'مفتوح الآن',
    closedNow: 'مغلق',
    compare: 'قارن',
    comparing: 'في المقارنة',
  },
} as const;

export type DictKey = keyof typeof DICTIONARY.en;

export function t(locale: Locale, key: DictKey): string {
  return DICTIONARY[locale][key];
}

export function getCategoryLabel(category: MarketplaceCategory, locale: Locale): string {
  return CATEGORY_LABELS[category]?.[locale] ?? category;
}

export function getBusinessTypeLabel(type: BusinessType, locale: Locale): string {
  return BUSINESS_TYPE_LABELS[type]?.[locale] ?? type;
}

export function getSuborderStatusLabel(status: SuborderStatus, locale: Locale): string {
  return SUBORDER_STATUS_LABELS[status]?.[locale] ?? status;
}

export function getOrderStatusLabel(status: OrderStatus, locale: Locale): string {
  return ORDER_STATUS_LABELS[status]?.[locale] ?? status;
}

export function getSalonSpecialtyLabel(specialty: SalonSpecialty, locale: Locale): string {
  return SALON_SPECIALTY_LABELS[specialty]?.[locale] ?? specialty;
}

export function getSalonBookingStatusLabel(status: SalonBookingStatus, locale: Locale): string {
  return SALON_BOOKING_STATUS_LABELS[status]?.[locale] ?? status;
}
