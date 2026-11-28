import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Clock,
  Gift,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store as StoreIcon,
  Truck,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SmartImage } from '../components/SmartImage';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  BEAUTY_CATEGORIES,
  getBusinessTypeLabel,
  getCategoryLabel,
  PHARMACY_CATEGORIES,
  t,
} from '../shared/i18n';
import type { Department, Store } from '../shared/marketplaceTypes';
import { formatEGP } from '../utils/marketplaceLogic';

export function HomePage() {
  const { locale, stores, products, banners, navigate, setSearchOpen } = useMarketplace();
  const [catTab, setCatTab] = useState<Department>('beauty');
  const [showcaseTab, setShowcaseTab] = useState<'trending' | 'bestsellers' | 'deals'>('trending');
  const [nearbyGov, setNearbyGov] = useState<'All' | 'Cairo' | 'Giza' | 'Alexandria'>('All');

  const approvedStores = useMemo(
    () => stores.filter((s) => s.approvalStatus === 'approved'),
    [stores],
  );
  const approvedProducts = useMemo(
    () => products.filter((p) => p.moderationStatus === 'approved'),
    [products],
  );

  const featuredBeautyStores = useMemo(
    () => approvedStores.filter((s) => s.businessType !== 'Pharmacy').slice(0, 4),
    [approvedStores],
  );
  const verifiedPharmacies = useMemo(
    () =>
      approvedStores.filter(
        (s) => s.businessType === 'Pharmacy' && s.pharmacyVerificationStatus === 'verified',
      ),
    [approvedStores],
  );
  const newlyAddedStores = useMemo(
    () => approvedStores.filter((s) => s.newlyAdded),
    [approvedStores],
  );
  const nearbyStores = useMemo(
    () =>
      approvedStores.filter((s) =>
        nearbyGov === 'All' ? true : s.governorate === nearbyGov || s.deliveryAreas.includes(nearbyGov),
      ),
    [approvedStores, nearbyGov],
  );

  const showcaseProducts = useMemo(() => {
    if (showcaseTab === 'bestsellers') {
      return approvedProducts.filter((p) => p.bestseller).slice(0, 8);
    }
    if (showcaseTab === 'deals') {
      return approvedProducts
        .filter((p) => typeof p.discountPriceEgp === 'number' && p.discountPriceEgp < p.priceEgp)
        .slice(0, 8);
    }
    return approvedProducts.filter((p) => p.trending).slice(0, 8);
  }, [approvedProducts, showcaseTab]);

  const activeBanner = banners.find((b) => b.active);

  const renderStoreCard = (store: Store) => {
    const isPharma = store.businessType === 'Pharmacy';
    return (
      <article
        key={store.id}
        className="group bg-white border border-[#EADDE0] rounded-2xl overflow-hidden hover:border-[#CFA6B0] hover:shadow-md transition-all flex flex-col justify-between"
      >
        <div>
          <div className="relative h-36 bg-[#F8EFEF] overflow-hidden">
            <SmartImage
              src={store.coverUrl}
              alt={store.nameEn}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#23191C]/55 via-transparent to-transparent" />
            <div className="absolute bottom-3 start-3 flex items-center gap-2.5">
              <SmartImage
                src={store.logoUrl}
                alt={`${store.nameEn} logo`}
                className="w-11 h-11 rounded-xl object-cover border-2 border-white shadow-xs"
              />
              <div className="text-white">
                <p className="text-[11px] font-medium opacity-90">
                  {getBusinessTypeLabel(store.businessType, locale)}
                </p>
                <h3 className="font-serif text-base font-semibold leading-tight">
                  {locale === 'ar' ? store.nameAr : store.nameEn}
                </h3>
              </div>
            </div>
          </div>

          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#6E6165]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#B95B6E]" />
                {store.city}, {store.governorate}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#23191C] tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#C98A5B] text-[#C98A5B]" />
                {store.rating.toFixed(1)} ({store.reviewCount})
              </span>
            </div>

            {isPharma && store.pharmacyVerificationStatus === 'verified' && (
              <p className="text-xs text-[#2F6F5E] font-medium flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t(locale, 'verifiedPharmacy')} · {store.pharmacyLicenseNumber}
                </span>
              </p>
            )}

            <p className="text-xs text-[#55474B] line-clamp-2 leading-relaxed">
              {locale === 'ar' ? store.descriptionAr : store.descriptionEn}
            </p>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-[#F4EAEB] flex items-center justify-between text-xs">
          <div className="text-[#6E6165] space-y-0.5">
            <p className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#B95B6E]" />
              {store.estimatedDeliveryTime}
            </p>
            <p className="text-[11px] tabular-nums">
              {locale === 'ar' ? 'التوصيل' : 'Delivery'} {formatEGP(store.deliveryFeeEgp, locale)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'storefront', slug: store.slug })}
            className="inline-flex items-center gap-1 font-semibold text-[#5B1D30] hover:text-[#B95B6E] transition-colors"
          >
            <span>{t(locale, 'viewStorefront')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-16 pb-12">
      {/* Editorial Multi-Vendor Hero */}
      <section className="relative bg-[#F8EFEF] border-b border-[#EADDE0] overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9B4457]">
              {t(locale, 'heroEyebrow')}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.4rem] font-medium text-[#23191C] leading-[1.08] tracking-tight">
              {t(locale, 'heroTitle')}
            </h1>
            <p className="text-base sm:text-lg text-[#55474B] max-w-xl leading-relaxed">
              {t(locale, 'heroSubtitle')}
            </p>

            {/* Inline Marketplace Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="w-full max-w-xl bg-white border border-[#E2CFD4] hover:border-[#B95B6E] rounded-2xl px-4 py-3.5 flex items-center gap-3 text-start shadow-xs transition-colors"
            >
              <Search className="w-5 h-5 text-[#B95B6E] shrink-0" />
              <span className="text-sm text-[#8C7B80] flex-1 truncate">
                {t(locale, 'searchPlaceholder')}
              </span>
              <span className="px-3 py-1 rounded-lg bg-[#5B1D30] text-white text-xs font-semibold shrink-0">
                {locale === 'ar' ? 'بحث' : 'Search'}
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate({ page: 'stores' })}
                className="px-6 py-3 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] transition-colors inline-flex items-center gap-2"
              >
                <StoreIcon className="w-4 h-4" />
                {t(locale, 'ctaExploreStores')}
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'pharmacy' })}
                className="px-6 py-3 rounded-xl bg-white border border-[#D8C0C6] text-[#23191C] text-sm font-semibold hover:bg-[#FCF5F6] transition-colors inline-flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-[#2F6F5E]" />
                {t(locale, 'ctaShopPharmacy')}
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'salons' })}
                className="px-5 py-3 rounded-xl bg-white border border-[#D8C0C6] text-[#5B1D30] text-sm font-semibold hover:bg-[#FCF5F6] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Calendar className="w-4 h-4 text-[#B95B6E]" />
                {t(locale, 'ctaBookSalon')}
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'quiz' })}
                className="px-5 py-3 rounded-xl bg-white border border-[#D8C0C6] text-[#5B1D30] text-sm font-semibold hover:bg-[#FCF5F6] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4 text-[#B95B6E]" />
                {t(locale, 'ctaTakeQuiz')}
              </button>
            </div>

            <div className="pt-2 flex flex-wrap gap-6 text-xs text-[#6E6165]">
              <span>
                <strong className="text-[#23191C] tabular-nums">{approvedStores.length}</strong>{' '}
                {locale === 'ar' ? 'متجر وصيدلية معتمدة' : 'Approved Stores & Pharmacies'}
              </span>
              <span>
                <strong className="text-[#23191C] tabular-nums">{approvedProducts.length}</strong>{' '}
                {locale === 'ar' ? 'منتج أصلي' : 'Vendor-Owned Products'}
              </span>
              <span>
                <strong className="text-[#23191C]">100%</strong>{' '}
                {locale === 'ar' ? 'بدون أدوية بوصفة طبية' : 'Non-Rx Pharmacy Compliance'}
              </span>
            </div>
          </div>

          {/* Editorial Visual Diptych */}
          <div className="lg:col-span-5 grid grid-cols-12 gap-3">
            <div className="col-span-7 rounded-2xl overflow-hidden aspect-[3/4] border border-[#EADDE0] bg-white">
              <SmartImage
                src="/src/assets/images/hero_editorial_glow_1795764140817.jpg"
                alt="Glowly Beauty Editorial"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="col-span-5 flex flex-col gap-3">
              <div className="flex-1 rounded-2xl overflow-hidden border border-[#EADDE0] bg-white">
                <SmartImage
                  src="/src/assets/images/pharmacy_modern_boutique_1795766590884.jpg"
                  alt="Licensed Partner Pharmacy"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 rounded-2xl overflow-hidden border border-[#EADDE0] bg-white">
                <SmartImage
                  src="/src/assets/images/storefront_cosmetics_atelier_1795766591066.jpg"
                  alt="Cosmetics Storefront Atelier"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Admin-Managed Active Campaign Banner */}
      {activeBanner && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#5B1D30] text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#F2C5CF] font-semibold">
                {locale === 'ar' ? 'عرض السوق المميز' : 'MARKETPLACE FEATURED OFFER'}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-medium">
                {locale === 'ar' ? activeBanner.titleAr : activeBanner.titleEn}
              </h2>
              <p className="text-sm text-[#EEDCE1]">
                {locale === 'ar' ? activeBanner.subtitleAr : activeBanner.subtitleEn}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                navigate(
                  activeBanner.ctaTarget === 'pharmacy' ? { page: 'pharmacy' } : { page: 'stores' },
                )
              }
              className="px-5 py-2.5 rounded-xl bg-white text-[#5B1D30] text-sm font-semibold hover:bg-[#F8EFEF] shrink-0"
            >
              {locale === 'ar' ? 'تسوق العرض' : 'Explore Campaign'}
            </button>
          </div>
        </section>
      )}

      {/* Shop by Category (Beauty & Verified Pharmacy Tabs) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B95B6E]">
              {locale === 'ar' ? 'تصفح الأقسام' : 'BROWSE DEPARTMENTS'}
            </p>
            <h2 className="font-serif text-3xl text-[#23191C] mt-1">
              {locale === 'ar' ? 'تسوق حسب القسم' : 'Shop by Category'}
            </h2>
          </div>

          <div className="inline-flex bg-white border border-[#EADDE0] rounded-xl p-1 self-start">
            <button
              type="button"
              onClick={() => setCatTab('beauty')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                catTab === 'beauty'
                  ? 'bg-[#5B1D30] text-white'
                  : 'text-[#55474B] hover:text-[#5B1D30]'
              }`}
            >
              {t(locale, 'beautyDepartment')}
            </button>
            <button
              type="button"
              onClick={() => setCatTab('pharmacy')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                catTab === 'pharmacy'
                  ? 'bg-[#2F6F5E] text-white'
                  : 'text-[#55474B] hover:text-[#2F6F5E]'
              }`}
            >
              {t(locale, 'pharmacyDepartment')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {(catTab === 'beauty' ? BEAUTY_CATEGORIES : PHARMACY_CATEGORIES).map((cat) => {
            const count = approvedProducts.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => navigate({ page: 'shop', department: catTab, category: cat })}
                className="bg-white border border-[#EADDE0] hover:border-[#B95B6E] rounded-2xl p-4 text-start transition-all hover:shadow-xs flex flex-col justify-between min-h-[104px]"
              >
                <span className="font-serif text-base font-medium text-[#23191C] leading-snug">
                  {getCategoryLabel(cat, locale)}
                </span>
                <span className="text-xs text-[#7D6B70] tabular-nums">
                  {count} {locale === 'ar' ? 'منتج' : 'items'} →
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Beauty Brands & Verified Pharmacies */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B95B6E]">
                {locale === 'ar' ? 'متاجر مستقلة' : 'INDEPENDENT STOREFRONTS'}
              </p>
              <h2 className="font-serif text-3xl text-[#23191C] mt-1">
                {t(locale, 'featuredBrands')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'stores' })}
              className="text-sm font-semibold text-[#5B1D30] hover:underline shrink-0"
            >
              {t(locale, 'viewAllStores')} →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {featuredBeautyStores.map(renderStoreCard)}
          </div>
        </div>

        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#2F6F5E]">
                {locale === 'ar' ? 'تراخيص موثقة من الإدارة' : 'LICENSE-VERIFIED PHARMACIES'}
              </p>
              <h2 className="font-serif text-3xl text-[#23191C] mt-1">
                {t(locale, 'featuredPharmacies')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'stores', filterType: 'Pharmacy' })}
              className="text-sm font-semibold text-[#2F6F5E] hover:underline shrink-0"
            >
              {locale === 'ar' ? 'جميع الصيدليات المعتمدة' : 'View All Pharmacies'} →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {verifiedPharmacies.map(renderStoreCard)}
          </div>
        </div>
      </section>

      {/* Trending, Best Sellers & Beauty Deals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B95B6E]">
              {locale === 'ar' ? 'منتجات من بائعين متعددين' : 'CURATED ACROSS VENDORS'}
            </p>
            <h2 className="font-serif text-3xl text-[#23191C] mt-1">
              {showcaseTab === 'trending'
                ? t(locale, 'trendingProducts')
                : showcaseTab === 'bestsellers'
                  ? t(locale, 'bestSellers')
                  : t(locale, 'beautyDeals')}
            </h2>
          </div>

          <div className="inline-flex bg-white border border-[#EADDE0] rounded-xl p-1 self-start">
            {(
              [
                ['trending', locale === 'ar' ? 'الأكثر رواجاً' : 'Trending'],
                ['bestsellers', locale === 'ar' ? 'الأكثر مبيعاً' : 'Best Sellers'],
                ['deals', locale === 'ar' ? 'العروض' : 'Beauty Deals'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setShowcaseTab(key)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  showcaseTab === key
                    ? 'bg-[#5B1D30] text-white'
                    : 'text-[#55474B] hover:text-[#5B1D30]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {showcaseProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Nearby Stores + Newly Added Stores */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B95B6E]">
              {locale === 'ar' ? 'توصيل محلي سريع' : 'LOCAL DISPATCH'}
            </p>
            <h2 className="font-serif text-3xl text-[#23191C] mt-1">{t(locale, 'nearbyStores')}</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {(['All', 'Cairo', 'Giza', 'Alexandria'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setNearbyGov(g)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  nearbyGov === g
                    ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                    : 'bg-white text-[#55474B] border-[#EADDE0] hover:border-[#B95B6E]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {nearbyStores.slice(0, 3).map(renderStoreCard)}
        </div>

        {newlyAddedStores.length > 0 && (
          <div className="pt-6 space-y-4">
            <h3 className="font-serif text-2xl text-[#23191C]">{t(locale, 'newlyAddedStores')}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {newlyAddedStores.map(renderStoreCard)}
            </div>
          </div>
        )}
      </section>

      {/* Monthly Beauty Box Personalized Subscription Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#EADDE0] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 min-h-[240px] bg-[#F8EFEF] relative">
            <SmartImage
              src="/src/assets/images/community_beauty_flatlay_1795764150807.jpg"
              alt="Glowly Monthly Beauty Box"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B95B6E] inline-flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'جديد · الاشتراك الشهري' : 'NEW · MONTHLY SUBSCRIPTION'}</span>
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#23191C] leading-tight">
                {locale === 'ar'
                  ? 'صندوق الجمال الشهري المخصص وفق نتائج اختبار بشرتك.'
                  : 'The Monthly Glowly Beauty Box, tailored by your Skin Quiz.'}
              </h2>
              <p className="text-sm sm:text-base text-[#55474B] leading-relaxed">
                {locale === 'ar'
                  ? 'استلمي شهرياً 4 إلى 6 منتجات بحجم السفر من علامات التجميل المصرية والصيدليات المرخصة ابتداءً من 390 ج.م شهرياً، مع إمكانية التخطي أو الإيقاف المؤقت في أي وقت.'
                  : 'Receive 4 to 6 travel-sized skincare, dermocosmetic, and makeup discoveries every month from EGP 390/mo—personalized to your skin profile with full freedom to skip or pause.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate({ page: 'beauty-box' })}
                className="px-6 py-3 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Gift className="w-4 h-4" />
                <span>{t(locale, 'ctaBeautyBox')}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'quiz' })}
                className="px-5 py-3 rounded-xl bg-[#FCF5F6] border border-[#EADDE0] text-[#5B1D30] text-sm font-semibold hover:bg-[#F3E2E6] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4 text-[#B95B6E]" />
                <span>{t(locale, 'ctaTakeQuiz')}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Collections */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <h2 className="font-serif text-3xl text-[#23191C]">{t(locale, 'featuredCollections')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              title: locale === 'ar' ? 'روتين الصيدلية لترميم البشرة' : 'Pharmacy Barrier Repair Edit',
              subtitle:
                locale === 'ar'
                  ? 'مستحضرات طبية وفيتامينات من صيدليات معتمدة'
                  : 'Dermocosmetics & wellness from verified Egyptian pharmacies.',
              image: '/src/assets/images/product_pharmacy_dermo_1795766591180.jpg',
              action: () => navigate({ page: 'pharmacy' }),
            },
            {
              title: locale === 'ar' ? 'علامات تجميل مصرية مستقلة' : 'Egyptian Indie Beauty Houses',
              subtitle:
                locale === 'ar'
                  ? 'اكتشف سيروم وزيوت طبيعية مباشرة من صناعها'
                  : 'Small-batch skincare & botanical oils shipped directly from Cairo ateliers.',
              image: '/src/assets/images/community_beauty_flatlay_1795764150807.jpg',
              action: () => navigate({ page: 'stores', filterType: 'Beauty Brand' }),
            },
            {
              title: locale === 'ar' ? 'حجز الصالونات والسبا الفاخر' : 'Luxury Salon & Spa Bookings',
              subtitle:
                locale === 'ar'
                  ? 'احجزي سيشوار، هيدرافيشل، أظافر أو مكياج في أفضل الصالونات المعتمدة'
                  : 'Reserve hair styling, clinical facials, nails & bridal glam at partner ateliers.',
              image: '/src/assets/images/salon_hair_atelier_1795770201894.jpg',
              action: () => navigate({ page: 'salons' }),
            },
          ].map((col) => (
            <button
              key={col.title}
              type="button"
              onClick={col.action}
              className="group relative h-64 rounded-2xl overflow-hidden text-start border border-[#EADDE0]"
            >
              <SmartImage
                src={col.image}
                alt={col.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#23191C]/80 via-[#23191C]/25 to-transparent p-6 flex flex-col justify-end text-white">
                <h3 className="font-serif text-xl font-medium">{col.title}</h3>
                <p className="text-xs text-white/85 mt-1">{col.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Sell on Glowly Partner Acquisition Band */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#F8EFEF] border border-[#EADDE0] rounded-3xl p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B95B6E] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {locale === 'ar' ? 'انضم إلى شركاء جلوولي' : 'PARTNER WITH GLOWLY'}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#23191C]">
              {locale === 'ar'
                ? 'هل تمتلك علامة تجميل أو متجراً أو صيدلية مرخصة؟'
                : 'Own a beauty brand, cosmetics boutique, or licensed pharmacy?'}
            </h2>
            <p className="text-sm sm:text-base text-[#55474B] max-w-2xl leading-relaxed">
              {locale === 'ar'
                ? 'افتح متجرك الخاص على جلوولي وأدر منتجاتك ومخزونك وأسعارك وطلباتك بشكل مستقل مع لوحة تحكم متكاملة.'
                : 'Launch your dedicated Glowly storefront (/store/your-name), upload SKUs individually or via CSV, manage independent suborders, and track transparent commissions.'}
            </p>
            <div className="flex flex-wrap gap-5 pt-2 text-xs text-[#6E6165]">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#5B1D30]" />
                {locale === 'ar' ? 'توصيل مرن (السوق أو البائع)' : 'Flexible Delivery Models'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#2F6F5E]" />
                {locale === 'ar' ? 'بوابة خاصة للصيدليات المرخصة' : 'Dedicated Pharmacy Compliance Portal'}
              </span>
            </div>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end">
            <button
              type="button"
              onClick={() => navigate({ page: 'sell' })}
              className="px-7 py-3.5 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] transition-colors inline-flex items-center gap-2"
            >
              <span>{t(locale, 'ctaBecomeSeller')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
