import React, { useMemo, useState } from 'react';
import { ArrowRight, Clock, MapPin, Search, ShieldCheck, Star, Truck } from 'lucide-react';
import { SmartImage } from '../components/SmartImage';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  BUSINESS_TYPES,
  EGYPT_GOVERNORATES,
  getBusinessTypeLabel,
  getCategoryLabel,
  t,
} from '../shared/i18n';
import type { BusinessType } from '../shared/marketplaceTypes';
import { filterStores, formatEGP } from '../utils/marketplaceLogic';

export function StoresDirectoryPage({ initialType }: { initialType?: BusinessType | 'All' }) {
  const { locale, stores, products, navigate } = useMarketplace();
  const [search, setSearch] = useState('');
  const [businessType, setBusinessType] = useState<BusinessType | 'All'>(initialType ?? 'All');
  const [governorate, setGovernorate] = useState<string>('All');
  const [openOnly, setOpenOnly] = useState(false);

  const filtered = useMemo(
    () => filterStores(stores, { search, businessType, governorate, openOnly }),
    [businessType, governorate, openOnly, search, stores],
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#EADDE0] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
            {locale === 'ar' ? 'دليل المتاجر والصيدليات' : 'MARKETPLACE DIRECTORY'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#23191C]">
            {locale === 'ar'
              ? 'اكتشف العلامات والمتاجر والصيدليات'
              : 'Discover Brands, Stores & Pharmacies'}
          </h1>
          <p className="text-sm text-[#6E6165]">
            {locale === 'ar'
              ? 'لكل بائع واجهة متجر مستقلة ومخزون خاص وتقييمات حقيقية.'
              : 'Every vendor operates an independent Glowly storefront with its own catalog, stock, and fulfillment.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate({ page: 'sell' })}
          className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] self-start md:self-auto"
        >
          {t(locale, 'ctaBecomeSeller')}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#EADDE0] rounded-2xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-[#9A8A8E] absolute start-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'ابحث باسم المتجر أو الصيدلية أو المنطقة...'
                  : 'Search store name, pharmacy, city, or category...'
              }
              className="w-full ps-10 pe-4 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl focus:outline-none focus:border-[#B95B6E]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              aria-label="Filter stores by governorate"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl focus:outline-none focus:border-[#B95B6E]"
            >
              <option value="All">{locale === 'ar' ? 'كل المحافظات' : 'All Governorates'}</option>
              {EGYPT_GOVERNORATES.map((g) => (
                <option key={g.en} value={g.en}>
                  {locale === 'ar' ? g.ar : g.en}
                </option>
              ))}
            </select>
          </div>

          <label className="md:col-span-3 flex items-center gap-2 px-3.5 py-2.5 text-sm text-[#23191C] bg-[#FCF9F7] border border-[#EADDE0] rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => setOpenOnly(e.target.checked)}
              className="accent-[#5B1D30]"
            />
            <span>{locale === 'ar' ? 'مفتوح الآن فقط' : 'Open Now Only'}</span>
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setBusinessType('All')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              businessType === 'All'
                ? 'bg-[#5B1D30] text-white'
                : 'bg-[#FCF9F7] text-[#55474B] border border-[#EADDE0] hover:border-[#B95B6E]'
            }`}
          >
            {locale === 'ar' ? 'الكل' : 'All Stores'} ({stores.filter((s) => s.approvalStatus === 'approved').length})
          </button>
          {BUSINESS_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setBusinessType(type)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                businessType === type
                  ? type === 'Pharmacy'
                    ? 'bg-[#2F6F5E] text-white'
                    : 'bg-[#5B1D30] text-white'
                  : 'bg-[#FCF9F7] text-[#55474B] border border-[#EADDE0] hover:border-[#B95B6E]'
              }`}
            >
              {getBusinessTypeLabel(type, locale)}
            </button>
          ))}
        </div>
      </div>

      {/* Store Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#EADDE0] rounded-2xl p-12 text-center space-y-2">
          <p className="font-serif text-xl text-[#23191C]">
            {locale === 'ar' ? 'لا توجد متاجر مطابقة للفلاتر' : 'No matching stores found'}
          </p>
          <p className="text-sm text-[#6E6165]">
            {locale === 'ar'
              ? 'جرب تغيير نوع المتجر أو المحافظة.'
              : 'Try broadening your business type or governorate filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((store) => {
            const skuCount = products.filter(
              (p) => p.storeId === store.id && p.moderationStatus === 'approved',
            ).length;
            return (
              <article
                key={store.id}
                className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden hover:border-[#CFA6B0] hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-40 bg-[#F8EFEF]">
                    <SmartImage
                      src={store.coverUrl}
                      alt={store.nameEn}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#23191C]/65 via-transparent to-transparent" />
                    <span
                      className={`absolute top-3 end-3 px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                        store.isOpen ? 'bg-[#2F6F5E] text-white' : 'bg-[#23191C]/80 text-white'
                      }`}
                    >
                      {store.isOpen ? t(locale, 'openNow') : t(locale, 'closedNow')}
                    </span>
                    <div className="absolute bottom-3 start-3 flex items-center gap-3">
                      <SmartImage
                        src={store.logoUrl}
                        alt={store.nameEn}
                        className="w-12 h-12 rounded-xl object-cover border-2 border-white shadow-xs"
                      />
                      <div className="text-white">
                        <p className="text-[11px] opacity-90">
                          {getBusinessTypeLabel(store.businessType, locale)}
                        </p>
                        <h2 className="font-serif text-lg font-semibold leading-tight">
                          {locale === 'ar' ? store.nameAr : store.nameEn}
                        </h2>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 space-y-3">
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

                    {store.businessType === 'Pharmacy' &&
                      store.pharmacyVerificationStatus === 'verified' && (
                        <p className="text-xs font-medium text-[#2F6F5E] flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>
                            {t(locale, 'verifiedPharmacy')} · {store.pharmacyLicenseNumber}
                          </span>
                        </p>
                      )}

                    <p className="text-xs text-[#55474B] leading-relaxed line-clamp-2">
                      {locale === 'ar' ? store.descriptionAr : store.descriptionEn}
                    </p>

                    <div className="text-[11px] text-[#7D6B70]">
                      {store.categories.map((c) => getCategoryLabel(c, locale)).join(' · ')}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-[#F4EAEB] bg-[#FCF9F7] flex items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5 text-[#55474B]">
                    <p className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#B95B6E]" />
                      {store.estimatedDeliveryTime}
                    </p>
                    <p className="inline-flex items-center gap-1 text-[11px] text-[#7D6B70] tabular-nums">
                      <Truck className="w-3.5 h-3.5" />
                      {formatEGP(store.deliveryFeeEgp, locale)} · {skuCount}{' '}
                      {locale === 'ar' ? 'منتج' : 'SKUs'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'storefront', slug: store.slug })}
                    className="px-4 py-2 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center gap-1.5"
                  >
                    <span>{t(locale, 'viewStorefront')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
