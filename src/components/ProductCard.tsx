import React from 'react';
import { Camera, GitCompare, Heart, ShieldCheck, ShoppingBag, Star } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { getCategoryLabel, t } from '../shared/i18n';
import type { Product } from '../shared/marketplaceTypes';
import {
  formatEGP,
  getEffectivePrice,
  resolveVirtualTryOnConfig,
} from '../utils/marketplaceLogic';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: Product;
  onSelect?: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const {
    locale,
    stores,
    navigate,
    addToCart,
    currentUser,
    toggleWishlist,
    compareIds,
    toggleCompare,
  } = useMarketplace();

  const store = stores.find((s) => s.id === product.storeId);
  const isWishlisted = currentUser.wishlistIds.includes(product.id);
  const isComparing = compareIds.includes(product.id);
  const effectivePrice = getEffectivePrice(product);
  const hasDiscount = effectivePrice < product.priceEgp;
  const displayName = locale === 'ar' ? product.nameAr : product.nameEn;
  const supportsTryOn = Boolean(resolveVirtualTryOnConfig(product));

  return (
    <article className="group bg-white border border-[#EADDE0] rounded-2xl overflow-hidden flex flex-col justify-between transition-all hover:border-[#CFA6B0] hover:shadow-md">
      <div>
        <div className="relative aspect-[4/5] bg-[#F8EFEF] overflow-hidden">
          <button
            type="button"
            onClick={() =>
              onSelect ? onSelect(product) : navigate({ page: 'shop', productId: product.id })
            }
            className="w-full h-full block text-start"
            aria-label={`View details for ${product.nameEn}`}
          >
            <SmartImage
              src={product.imageUrl}
              alt={displayName}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          </button>

          {/* Top action controls */}
          <div className="absolute top-3 end-3 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => void toggleWishlist(product.id)}
              aria-label={isWishlisted ? `Remove ${product.nameEn} from wishlist` : `Save ${product.nameEn} to wishlist`}
              className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-colors ${
                isWishlisted
                  ? 'bg-[#5B1D30] text-white'
                  : 'bg-white/90 text-[#5B1D30] hover:bg-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => toggleCompare(product.id)}
              aria-label={`Compare ${product.nameEn}`}
              className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-colors ${
                isComparing
                  ? 'bg-[#B95B6E] text-white'
                  : 'bg-white/90 text-[#55474B] hover:text-[#5B1D30] hover:bg-white'
              }`}
            >
              <GitCompare className="w-4 h-4" />
            </button>
          </div>

          {hasDiscount && (
            <span className="absolute top-3 start-3 px-2 py-0.5 text-[11px] font-semibold bg-[#5B1D30] text-white rounded-md tabular-nums">
              -{Math.round(((product.priceEgp - effectivePrice) / product.priceEgp) * 100)}%
            </span>
          )}
        </div>

        <div className="p-4 space-y-2">
          {/* Plain typographic department / category metadata (zero-pill discipline) */}
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#7D6B70]">
            <span className="font-medium uppercase tracking-wider truncate">
              {getCategoryLabel(product.category, locale)}
              {supportsTryOn && (
                <span className="text-[#B95B6E] font-semibold inline-flex items-center gap-0.5 ms-1.5">
                  · <Camera className="w-3 h-3 inline" />{' '}
                  {locale === 'ar' ? 'تجربة بالكاميرا' : 'Try-On'}
                </span>
              )}
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 tabular-nums font-medium text-[#5B1D30]">
              <Star className="w-3 h-3 fill-[#C98A5B] text-[#C98A5B]" />
              {product.rating.toFixed(1)}
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              onSelect ? onSelect(product) : navigate({ page: 'shop', productId: product.id })
            }
            className="text-start block w-full"
          >
            <h3 className="font-serif text-base font-medium text-[#23191C] leading-snug line-clamp-2 group-hover:text-[#5B1D30] transition-colors">
              {displayName}
            </h3>
          </button>

          {/* Owning Vendor Storefront Link */}
          <div className="text-xs text-[#6E6165] flex items-center gap-1.5">
            <span>{t(locale, 'soldBy')}</span>
            <button
              type="button"
              onClick={() => store && navigate({ page: 'storefront', slug: store.slug })}
              className="font-semibold text-[#5B1D30] hover:underline inline-flex items-center gap-1 truncate"
            >
              {store?.pharmacyVerificationStatus === 'verified' && (
                <ShieldCheck className="w-3.5 h-3.5 text-[#2F6F5E] shrink-0" />
              )}
              <span className="truncate">
                {store ? (locale === 'ar' ? store.nameAr : store.nameEn) : product.storeName}
              </span>
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 pb-4 pt-2 border-t border-[#F6ECEE] flex items-center justify-between gap-2">
        <div>
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className="text-sm font-bold text-[#23191C]">
              {formatEGP(effectivePrice, locale)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-[#9A8A8E] line-through">
                {formatEGP(product.priceEgp, locale)}
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#7D6B70]">
            {product.stock > 0 ? t(locale, 'inStock') : t(locale, 'outOfStock')}
          </p>
        </div>

        <button
          type="button"
          disabled={product.stock <= 0}
          onClick={() => addToCart(product.id, 1)}
          aria-label={`Add ${product.nameEn} from ${product.storeName} to bag`}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] disabled:opacity-40 transition-colors shrink-0"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>{t(locale, 'addToBag')}</span>
        </button>
      </div>
    </article>
  );
}
