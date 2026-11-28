import React from 'react';
import { GitCompare, ShoppingBag, Star, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { getCategoryLabel, t } from '../shared/i18n';
import { formatEGP, getEffectivePrice } from '../utils/marketplaceLogic';
import { SmartImage } from './SmartImage';

export function CompareDrawer() {
  const {
    compareIds,
    compareOpen,
    setCompareOpen,
    toggleCompare,
    clearCompare,
    products,
    addToCart,
    locale,
  } = useMarketplace();

  const items = products.filter((p) => compareIds.includes(p.id));
  if (items.length === 0) return null;

  return (
    <>
      {/* Floating compact bar */}
      <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:end-6 z-40 bg-[#5B1D30] text-white rounded-2xl shadow-xl px-4 py-3 flex items-center gap-4 max-w-md no-print">
        <div className="flex items-center gap-2 text-sm font-medium">
          <GitCompare className="w-4 h-4 text-[#F3C6D0]" />
          <span>
            {locale === 'ar'
              ? `مقارنة (${items.length}/4)`
              : `Comparing ${items.length}/4 products`}
          </span>
        </div>
        <div className="flex items-center gap-2 ms-auto">
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-white text-[#5B1D30] text-xs font-semibold hover:bg-[#F8EFEF]"
          >
            {locale === 'ar' ? 'عرض المقارنة' : 'Compare Now'}
          </button>
          <button
            type="button"
            onClick={clearCompare}
            aria-label="Clear comparison list"
            className="p-1 text-white/80 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Comparison Modal */}
      {compareOpen && (
        <div className="fixed inset-0 z-50 bg-[#23191C]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Product Comparison"
            className="w-full max-w-5xl max-h-[85vh] bg-white border border-[#EADDE0] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#EADDE0] flex items-center justify-between">
              <h2 className="font-serif text-xl text-[#23191C]">
                {locale === 'ar' ? 'مقارنة المنتجات عبر المتاجر' : 'Multi-Vendor Product Comparison'}
              </h2>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label="Close comparison"
                className="p-2 text-[#6E6165] hover:text-[#5B1D30] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-auto p-6">
              <table className="w-full text-start border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-[#EADDE0]">
                    <th className="w-36 py-3 pe-4 text-xs uppercase tracking-wider text-[#8C6D76] text-start align-top">
                      {locale === 'ar' ? 'المعيار' : 'Attribute'}
                    </th>
                    {items.map((p) => (
                      <th key={p.id} className="py-3 px-3 text-start align-top w-52">
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => toggleCompare(p.id)}
                            aria-label={`Remove ${p.nameEn} from comparison`}
                            className="absolute top-1.5 end-1.5 w-6 h-6 rounded-full bg-white/90 text-[#5B1D30] flex items-center justify-center shadow-xs"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <SmartImage
                            src={p.imageUrl}
                            alt={p.nameEn}
                            className="w-full aspect-[4/3] rounded-xl object-cover mb-2"
                          />
                          <p className="font-serif text-sm font-semibold text-[#23191C] leading-snug">
                            {locale === 'ar' ? p.nameAr : p.nameEn}
                          </p>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E6E9] text-sm">
                  <tr>
                    <td className="py-3 pe-4 text-xs font-semibold text-[#6E6165]">
                      {locale === 'ar' ? 'السعر' : 'Price'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3 font-bold text-[#5B1D30] tabular-nums">
                        {formatEGP(getEffectivePrice(p), locale)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pe-4 text-xs font-semibold text-[#6E6165]">
                      {locale === 'ar' ? 'المتجر / البائع' : 'Vendor Store'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-[#23191C] font-medium">
                        {p.storeName}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pe-4 text-xs font-semibold text-[#6E6165]">
                      {locale === 'ar' ? 'التقييم' : 'Rating'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-[#C98A5B] text-[#C98A5B]" />
                          {p.rating.toFixed(1)} ({p.reviewCount})
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pe-4 text-xs font-semibold text-[#6E6165]">
                      {locale === 'ar' ? 'القسم والتصنيف' : 'Category & Class'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-xs text-[#55474B]">
                        {getCategoryLabel(p.category, locale)} · {p.regulatoryClass}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pe-4 text-xs font-semibold text-[#6E6165]">
                      {locale === 'ar' ? 'المكونات' : 'Ingredients'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-xs text-[#55474B] leading-relaxed">
                        {p.ingredients}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pe-4 text-xs font-semibold text-[#6E6165]">
                      {locale === 'ar' ? 'المواصفات' : 'Specs'}
                    </td>
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-xs text-[#55474B]">
                        {p.specifications}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pe-4 text-xs font-semibold text-[#6E6165]" />
                    {items.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => addToCart(p.id, 1)}
                          className="w-full py-2 px-3 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#3F1120]"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          {t(locale, 'addToBag')}
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
