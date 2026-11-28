import React, { useMemo, useState } from 'react';
import { ArrowRight, Search, ShieldCheck, Store as StoreIcon, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { ALL_CATEGORIES, getBusinessTypeLabel, getCategoryLabel, t } from '../shared/i18n';
import { formatEGP, getEffectivePrice } from '../utils/marketplaceLogic';
import { SmartImage } from './SmartImage';

export function SearchModal() {
  const { searchOpen, setSearchOpen, stores, products, locale, navigate } = useMarketplace();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const approvedStores = stores.filter((s) => s.approvalStatus === 'approved');
    const approvedProds = products.filter((p) => p.moderationStatus === 'approved');

    if (!q) {
      return {
        stores: approvedStores.slice(0, 4),
        products: approvedProds.slice(0, 4),
        categories: ALL_CATEGORIES.slice(0, 6),
      };
    }

    return {
      stores: approvedStores
        .filter((s) =>
          `${s.nameEn} ${s.nameAr} ${s.businessType} ${s.city} ${s.governorate}`.toLowerCase().includes(q),
        )
        .slice(0, 4),
      products: approvedProds
        .filter((p) =>
          `${p.nameEn} ${p.nameAr} ${p.brand} ${p.storeName} ${p.category}`.toLowerCase().includes(q),
        )
        .slice(0, 6),
      categories: ALL_CATEGORIES.filter(
        (c) => c.toLowerCase().includes(q) || getCategoryLabel(c, 'ar').includes(q),
      ).slice(0, 5),
    };
  }, [products, query, stores]);

  if (!searchOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#23191C]/50 backdrop-blur-xs flex items-start justify-center p-4 pt-12 sm:pt-20">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search marketplace"
        className="w-full max-w-2xl bg-white border border-[#EADDE0] rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[#EADDE0]">
          <Search className="w-5 h-5 text-[#B95B6E] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(locale, 'searchPlaceholder')}
            className="w-full text-sm sm:text-base bg-transparent text-[#23191C] placeholder:text-[#9A8A8E] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            aria-label="Close search"
            className="p-1.5 text-[#6E6165] hover:text-[#5B1D30] rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-5 space-y-6">
          {/* Categories */}
          {results.categories.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C6D76] mb-2.5">
                {locale === 'ar' ? 'الأقسام' : 'Categories'}
              </p>
              <div className="flex flex-wrap gap-2">
                {results.categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate({ page: 'shop', category: cat });
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-[#FCF9F7] border border-[#EADDE0] rounded-lg text-[#5B1D30] hover:bg-[#F8EFEF] transition-colors"
                  >
                    {getCategoryLabel(cat, locale)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Stores & Pharmacies */}
          {results.stores.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C6D76] mb-2.5">
                {locale === 'ar' ? 'المتاجر والصيدليات' : 'Stores & Pharmacies'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {results.stores.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate({ page: 'storefront', slug: s.slug });
                    }}
                    className="flex items-center gap-3 p-2.5 rounded-xl border border-[#F0E4E7] hover:border-[#B95B6E] hover:bg-[#FCF9F7] text-start transition-colors"
                  >
                    <SmartImage
                      src={s.logoUrl}
                      alt={s.nameEn}
                      className="w-11 h-11 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#23191C] truncate">
                        {locale === 'ar' ? s.nameAr : s.nameEn}
                      </p>
                      <p className="text-xs text-[#6E6165] flex items-center gap-1 truncate">
                        {s.businessType === 'Pharmacy' ? (
                          <ShieldCheck className="w-3.5 h-3.5 text-[#2F6F5E] shrink-0" />
                        ) : (
                          <StoreIcon className="w-3.5 h-3.5 text-[#B95B6E] shrink-0" />
                        )}
                        <span>{getBusinessTypeLabel(s.businessType, locale)}</span>
                        <span>· {s.city}</span>
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Products */}
          {results.products.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C6D76] mb-2.5">
                {locale === 'ar' ? 'المنتجات' : 'Products'}
              </p>
              <div className="divide-y divide-[#F4EAEB]">
                {results.products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate({ page: 'shop', productId: p.id });
                    }}
                    className="w-full py-2.5 flex items-center justify-between gap-3 hover:bg-[#FCF9F7] px-2 rounded-lg text-start transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <SmartImage
                        src={p.imageUrl}
                        alt={p.nameEn}
                        className="w-11 h-11 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#23191C] truncate">
                          {locale === 'ar' ? p.nameAr : p.nameEn}
                        </p>
                        <p className="text-xs text-[#6E6165] truncate">
                          {p.brand} · {t(locale, 'soldBy')} {p.storeName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-semibold text-[#5B1D30] tabular-nums">
                        {formatEGP(getEffectivePrice(p), locale)}
                      </span>
                      <ArrowRight className="w-4 h-4 text-[#B95B6E]" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.stores.length === 0 && results.products.length === 0 && (
            <p className="text-sm text-[#6E6165] text-center py-6">
              {locale === 'ar'
                ? 'لم يتم العثور على متاجر أو منتجات مطابقة.'
                : 'No matching stores, pharmacies, or products found.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
