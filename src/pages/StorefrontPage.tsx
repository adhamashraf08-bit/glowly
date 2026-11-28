import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Clock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Tag,
  Truck,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SmartImage } from '../components/SmartImage';
import { useMarketplace } from '../context/MarketplaceContext';
import { getBusinessTypeLabel, getCategoryLabel, t } from '../shared/i18n';
import { formatEGP } from '../utils/marketplaceLogic';

export function StorefrontPage({ slug }: { slug: string }) {
  const {
    locale,
    stores,
    products,
    coupons,
    reviews,
    currentUser,
    toggleSavedStore,
    submitReview,
    navigate,
    setCouponInput,
    setCartOpen,
  } = useMarketplace();

  const store = stores.find((s) => s.slug === slug);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');

  const storeProducts = useMemo(() => {
    if (!store) return [];
    return products.filter(
      (p) =>
        p.storeId === store.id &&
        p.moderationStatus === 'approved' &&
        (selectedCategory === 'All' || p.category === selectedCategory),
    );
  }, [products, selectedCategory, store]);

  const storeCoupons = useMemo(
    () => (store ? coupons.filter((c) => c.active && (!c.storeId || c.storeId === store.id)) : []),
    [coupons, store],
  );

  const storeReviews = useMemo(
    () => (store ? reviews.filter((r) => r.targetType === 'store' && r.targetId === store.id) : []),
    [reviews, store],
  );

  if (!store) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl text-[#23191C]">Storefront not found</h1>
        <p className="text-sm text-[#6E6165]">
          We could not locate a storefront matching <code>/store/{slug}</code>.
        </p>
        <button
          type="button"
          onClick={() => navigate({ page: 'stores' })}
          className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold"
        >
          Back to Stores Directory
        </button>
      </div>
    );
  }

  const isSaved = currentUser.savedStoreIds.includes(store.id);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim()) return;
    await submitReview('store', store.id, reviewRating, reviewText);
    setReviewText('');
  };

  return (
    <div className="pb-14">
      {/* Cover Hero */}
      <div className="relative h-56 sm:h-72 bg-[#23191C] overflow-hidden">
        <SmartImage
          src={store.coverUrl}
          alt={store.nameEn}
          className="w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#23191C]/85 via-[#23191C]/30 to-transparent" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex flex-col justify-between py-6 relative z-10">
          <button
            type="button"
            onClick={() => navigate({ page: 'stores' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            {locale === 'ar' ? 'العودة إلى المتاجر' : 'All Marketplace Stores'}
          </button>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-center gap-4">
              <SmartImage
                src={store.logoUrl}
                alt={store.nameEn}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white shadow-md bg-white"
              />
              <div className="text-white">
                <p className="text-xs text-white/80 font-medium">
                  {getBusinessTypeLabel(store.businessType, locale)} · /store/{store.slug}
                </p>
                <h1 className="font-serif text-2xl sm:text-4xl font-medium leading-tight">
                  {locale === 'ar' ? store.nameAr : store.nameEn}
                </h1>
                <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-white/90">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-[#E8B17A] text-[#E8B17A]" />
                    {store.rating.toFixed(1)} ({store.reviewCount})
                  </span>
                  <span>· {store.city}, {store.governorate}</span>
                  <span>· {store.isOpen ? t(locale, 'openNow') : t(locale, 'closedNow')}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void toggleSavedStore(store.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors self-start sm:self-auto ${
                isSaved
                  ? 'bg-[#B95B6E] text-white'
                  : 'bg-white text-[#5B1D30] hover:bg-[#F8EFEF]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
              <span>
                {isSaved
                  ? locale === 'ar'
                    ? 'متجر محفوظ'
                    : 'Saved Store'
                  : locale === 'ar'
                    ? 'حفظ المتجر'
                    : 'Save Store'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-10">
        {/* Store Metadata + Pharmacy Verification + Contact */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4">
            <p className="text-sm text-[#43373A] leading-relaxed">
              {locale === 'ar' ? store.descriptionAr : store.descriptionEn}
            </p>

            {store.businessType === 'Pharmacy' &&
              store.pharmacyVerificationStatus === 'verified' && (
                <div className="bg-[#EFF7F4] border border-[#CBE5DB] rounded-xl p-4 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#2F6F5E] shrink-0 mt-0.5" />
                  <div className="text-xs text-[#1F4F42] space-y-0.5">
                    <p className="font-semibold">
                      {locale === 'ar'
                        ? `صيدلية مرخصة ومعتمدة — رقم الترخيص: ${store.pharmacyLicenseNumber}`
                        : `Verified Licensed Pharmacy — License #${store.pharmacyLicenseNumber}`}
                    </p>
                    <p>{t(locale, 'rxBlockedNotice')}</p>
                  </div>
                </div>
              )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#F4EAEB] text-xs">
              <div className="space-y-1">
                <p className="text-[#8C6D76] font-semibold uppercase tracking-wider text-[10px]">
                  {locale === 'ar' ? 'نموذج التوصيل والرسوم' : 'Delivery & Fee'}
                </p>
                <p className="font-medium text-[#23191C] flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#B95B6E]" />
                  {store.deliveryModel}
                </p>
                <p className="text-[#6E6165] tabular-nums">
                  {formatEGP(store.deliveryFeeEgp, locale)} (Free over{' '}
                  {formatEGP(store.freeDeliveryThresholdEgp, locale)})
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[#8C6D76] font-semibold uppercase tracking-wider text-[10px]">
                  {locale === 'ar' ? 'وقت التوصيل وساعات العمل' : 'Estimated Time & Hours'}
                </p>
                <p className="font-medium text-[#23191C] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#B95B6E]" />
                  {store.estimatedDeliveryTime}
                </p>
                <p className="text-[#6E6165]">{store.businessHours}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[#8C6D76] font-semibold uppercase tracking-wider text-[10px]">
                  {locale === 'ar' ? 'مناطق التوصيل' : 'Delivery Areas'}
                </p>
                <p className="font-medium text-[#23191C] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#B95B6E]" />
                  {store.governorate}
                </p>
                <p className="text-[#6E6165] line-clamp-2">{store.deliveryAreas.join(', ')}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            {/* Active Offers */}
            {storeCoupons.length > 0 && (
              <div className="bg-[#FCF5F6] border border-[#EADDE0] rounded-2xl p-5 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5B1D30] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" />
                  {locale === 'ar' ? 'عروض المتجر المتاحة' : 'Store Offers'}
                </p>
                {storeCoupons.map((cpn) => (
                  <div
                    key={cpn.id}
                    className="bg-white border border-[#EADDE0] rounded-xl p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#5B1D30] font-mono">{cpn.code}</p>
                      <p className="text-[11px] text-[#6E6165]">
                        {cpn.discountPercent}% off · min {formatEGP(cpn.minSpendEgp, locale)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponInput(cpn.code);
                        setCartOpen(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#5B1D30] text-white text-[11px] font-semibold"
                    >
                      {locale === 'ar' ? 'تطبيق' : 'Apply'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Contact Info */}
            <div className="bg-white border border-[#EADDE0] rounded-2xl p-5 space-y-2.5 text-xs">
              <p className="font-semibold uppercase tracking-wider text-[#8C6D76] text-[10px]">
                {locale === 'ar' ? 'بيانات التواصل' : 'Storefront Contact'}
              </p>
              <p className="flex items-center gap-2 text-[#23191C]">
                <Phone className="w-3.5 h-3.5 text-[#B95B6E]" />
                {store.contactPhone}
              </p>
              <p className="flex items-center gap-2 text-[#23191C]">
                <Mail className="w-3.5 h-3.5 text-[#B95B6E]" />
                {store.contactEmail}
              </p>
            </div>
          </div>
        </div>

        {/* Storefront Products */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-serif text-2xl text-[#23191C]">
              {locale === 'ar' ? 'منتجات المتجر' : 'Storefront Catalog'} ({storeProducts.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  selectedCategory === 'All'
                    ? 'bg-[#5B1D30] text-white'
                    : 'bg-white border border-[#EADDE0] text-[#55474B]'
                }`}
              >
                {locale === 'ar' ? 'الكل' : 'All'}
              </button>
              {store.categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    selectedCategory === cat
                      ? 'bg-[#5B1D30] text-white'
                      : 'bg-white border border-[#EADDE0] text-[#55474B]'
                  }`}
                >
                  {getCategoryLabel(cat, locale)}
                </button>
              ))}
            </div>
          </div>

          {storeProducts.length === 0 ? (
            <div className="bg-white border border-[#EADDE0] rounded-2xl p-10 text-center text-sm text-[#6E6165]">
              {locale === 'ar'
                ? 'لا توجد منتجات في هذا القسم حالياً.'
                : 'No products listed in this category yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {storeProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>

        {/* Store Reviews */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-[#EADDE0]">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-serif text-2xl text-[#23191C]">
              {locale === 'ar' ? 'تقييمات العملاء للمتجر' : 'Customer Reviews'} ({storeReviews.length})
            </h2>
            {storeReviews.length === 0 ? (
              <p className="text-sm text-[#6E6165]">
                {locale === 'ar' ? 'كن أول من يقيّم هذا المتجر.' : 'Be the first to review this storefront.'}
              </p>
            ) : (
              <div className="space-y-3">
                {storeReviews.map((rev) => (
                  <div key={rev.id} className="bg-white border border-[#EADDE0] rounded-xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#23191C]">{rev.authorName}</span>
                      <span className="text-[#8C6D76]">{rev.createdAt}</span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-[#C98A5B] text-[#C98A5B]" />
                      ))}
                    </div>
                    <p className="text-sm text-[#43373A]">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleReviewSubmit}
            className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4 self-start"
          >
            <h3 className="font-serif text-xl text-[#23191C]">
              {locale === 'ar' ? 'أضف تقييمك للمتجر' : 'Leave a Store Review'}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-[#55474B] mb-1">Rating</label>
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-[#EADDE0] rounded-xl bg-[#FCF9F7]"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Stars
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#55474B] mb-1">
                {locale === 'ar' ? 'تعليقك' : 'Your Experience'}
              </label>
              <textarea
                rows={3}
                required
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'شارك تجربتك مع التوصيل وجودة المنتجات...'
                    : 'Share your experience with packaging, authenticity, and delivery speed...'
                }
                className="w-full px-3 py-2 text-sm border border-[#EADDE0] rounded-xl bg-[#FCF9F7]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120]"
            >
              {locale === 'ar' ? 'نشر التقييم' : 'Publish Review'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
