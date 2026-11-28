import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  GitCompare,
  Heart,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store as StoreIcon,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { ProductReviews } from '../components/ProductReviews';
import { SmartImage } from '../components/SmartImage';
import { VirtualTryOnModal } from '../components/VirtualTryOnModal';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  ALL_CATEGORIES,
  BEAUTY_CATEGORIES,
  getCategoryLabel,
  PHARMACY_CATEGORIES,
  t,
} from '../shared/i18n';
import type { Department, Product } from '../shared/marketplaceTypes';
import {
  filterAndSortMarketplaceProducts,
  formatEGP,
  getEffectivePrice,
  resolveVirtualTryOnConfig,
} from '../utils/marketplaceLogic';

interface MarketplaceShopPageProps {
  forcedDepartment?: Department;
  initialDepartment?: Department | 'all';
  initialCategory?: string;
  initialProductId?: string;
}

export function MarketplaceShopPage({
  forcedDepartment,
  initialDepartment = 'all',
  initialCategory,
  initialProductId,
}: MarketplaceShopPageProps) {
  const {
    locale,
    products,
    stores,
    addToCart,
    toggleWishlist,
    toggleCompare,
    compareIds,
    currentUser,
    navigate,
  } = useMarketplace();

  const [department, setDepartment] = useState<Department | 'all'>(
    forcedDepartment ?? initialDepartment,
  );
  const [category, setCategory] = useState<string>(initialCategory ?? 'All');
  const [brand, setBrand] = useState<string>('All');
  const [storeId, setStoreId] = useState<string>('All');
  const [maxPrice, setMaxPrice] = useState<number>(3500);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'popularity' | 'price-asc' | 'price-desc' | 'rating'>(
    'popularity',
  );

  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    initialProductId ?? null,
  );
  const [selectedVariant, setSelectedVariant] = useState<string>('');
  const [qty, setQty] = useState(1);
  const [tryOnOpen, setTryOnOpen] = useState(false);

  const activeDept = forcedDepartment ?? department;
  const approvedStores = useMemo(
    () => stores.filter((s) => s.approvalStatus === 'approved'),
    [stores],
  );
  const availableCategories =
    activeDept === 'beauty'
      ? BEAUTY_CATEGORIES
      : activeDept === 'pharmacy'
        ? PHARMACY_CATEGORIES
        : ALL_CATEGORIES;

  const brands = useMemo(() => {
    const set = new Set(
      products
        .filter((p) => p.moderationStatus === 'approved')
        .map((p) => p.brand),
    );
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(
    () =>
      filterAndSortMarketplaceProducts(products, {
        search,
        department: activeDept,
        category,
        brand,
        storeId,
        maxPrice,
        inStockOnly,
        sortBy,
      }),
    [activeDept, brand, category, inStockOnly, maxPrice, products, search, sortBy, storeId],
  );

  const selectedProduct: Product | null = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId],
  );

  const openProduct = (prod: Product) => {
    setSelectedProductId(prod.id);
    setSelectedVariant(prod.variants[0]?.label ?? '');
    setQty(1);
    setTryOnOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Product Detail View
  if (selectedProduct) {
    const vendorStore = stores.find((s) => s.id === selectedProduct.storeId);
    const similarProducts = products
      .filter(
        (p) =>
          p.id !== selectedProduct.id &&
          p.moderationStatus === 'approved' &&
          (p.category === selectedProduct.category || p.department === selectedProduct.department),
      )
      .slice(0, 4);

    const activeVarObj = selectedProduct.variants.find((v) => v.label === selectedVariant);
    const unitPrice = getEffectivePrice(selectedProduct) + (activeVarObj?.priceDeltaEgp ?? 0);
    const isWishlisted = currentUser.wishlistIds.includes(selectedProduct.id);
    const isComparing = compareIds.includes(selectedProduct.id);
    const tryOnConfig = resolveVirtualTryOnConfig(selectedProduct);

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
        <button
          type="button"
          onClick={() => {
            setTryOnOpen(false);
            setSelectedProductId(null);
          }}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#5B1D30] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          {locale === 'ar' ? 'العودة إلى الكتالوج' : 'Back to Marketplace Catalog'}
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-3">
            <div className="aspect-[4/5] rounded-3xl overflow-hidden border border-[#EADDE0] bg-white">
              <SmartImage
                src={selectedProduct.imageUrl}
                alt={selectedProduct.nameEn}
                className="w-full h-full object-cover"
              />
            </div>

            {tryOnConfig && (
              <div className="bg-[#FCF5F6] border border-[#EADDE0] rounded-2xl p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B95B6E]">
                    {locale === 'ar' ? 'استوديو التجربة المباشرة' : 'Live Camera Studio'}
                  </p>
                  <p className="text-sm font-semibold text-[#23191C]">
                    {tryOnConfig.mode === 'lipstick'
                      ? locale === 'ar'
                        ? 'جرّبي درجات أحمر الشفاه مباشرة بالكاميرا'
                        : 'Preview lipstick shades on your face'
                      : locale === 'ar'
                        ? 'جرّبي درجات ظلال العيون مباشرة بالكاميرا'
                        : 'Test eyeshadow shades in real time'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTryOnOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] transition-colors whitespace-nowrap shrink-0"
                >
                  <Camera className="w-4 h-4" />
                  <span>{locale === 'ar' ? 'تجربة افتراضية' : 'Virtual Try-On'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
                {selectedProduct.brand} · {getCategoryLabel(selectedProduct.category, locale)} ·{' '}
                {selectedProduct.regulatoryClass}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#23191C] leading-tight">
                {locale === 'ar' ? selectedProduct.nameAr : selectedProduct.nameEn}
              </h1>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#6E6165]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#23191C] tabular-nums">
                  <Star className="w-4 h-4 fill-[#C98A5B] text-[#C98A5B]" />
                  {selectedProduct.rating.toFixed(1)} ({selectedProduct.reviewCount} reviews)
                </span>
                <span>SKU: {selectedProduct.sku}</span>
                {selectedProduct.barcode && <span>Barcode: {selectedProduct.barcode}</span>}
              </div>
            </div>

            {/* Owning Store / Pharmacy Card */}
            {vendorStore && (
              <div className="bg-[#FCF5F6] border border-[#EADDE0] rounded-2xl p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <SmartImage
                    src={vendorStore.logoUrl}
                    alt={vendorStore.nameEn}
                    className="w-12 h-12 rounded-xl object-cover border border-white"
                  />
                  <div>
                    <p className="text-[11px] text-[#7D6B70]">{t(locale, 'soldBy')}</p>
                    <p className="font-semibold text-sm text-[#23191C] flex items-center gap-1.5">
                      {vendorStore.pharmacyVerificationStatus === 'verified' ? (
                        <ShieldCheck className="w-4 h-4 text-[#2F6F5E]" />
                      ) : (
                        <StoreIcon className="w-4 h-4 text-[#B95B6E]" />
                      )}
                      {locale === 'ar' ? vendorStore.nameAr : vendorStore.nameEn}
                    </p>
                    <p className="text-[11px] text-[#6E6165]">
                      {vendorStore.deliveryModel} · {vendorStore.estimatedDeliveryTime} · Delivery{' '}
                      {formatEGP(vendorStore.deliveryFeeEgp, locale)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'storefront', slug: vendorStore.slug })}
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#EADDE0] text-xs font-semibold text-[#5B1D30] hover:bg-[#F8EFEF] shrink-0"
                >
                  {t(locale, 'viewStorefront')}
                </button>
              </div>
            )}

            {/* Price & Stock */}
            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="text-3xl font-bold text-[#23191C]">
                {formatEGP(unitPrice, locale)}
              </span>
              {selectedProduct.discountPriceEgp &&
                selectedProduct.discountPriceEgp < selectedProduct.priceEgp && (
                  <span className="text-base text-[#9A8A8E] line-through">
                    {formatEGP(selectedProduct.priceEgp, locale)}
                  </span>
                )}
              <span className="text-xs font-medium text-[#2F6F5E] ms-auto">
                {selectedProduct.stock > 0
                  ? `${selectedProduct.stock} ${locale === 'ar' ? 'قطعة متوفرة' : 'units available'}`
                  : t(locale, 'outOfStock')}
              </span>
            </div>

            <p className="text-sm text-[#43373A] leading-relaxed">
              {locale === 'ar' ? selectedProduct.descriptionAr : selectedProduct.descriptionEn}
            </p>

            {/* Pharmacy Batch / Expiry Info */}
            {selectedProduct.department === 'pharmacy' && (
              <div className="bg-[#EFF7F4] border border-[#CBE5DB] rounded-xl p-4 text-xs text-[#1F4F42] flex flex-wrap gap-4">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-[#2F6F5E]" />
                  Non-Prescription Permitted ({selectedProduct.regulatoryClass})
                </span>
                {selectedProduct.expiryDate && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Expiry: {selectedProduct.expiryDate}
                  </span>
                )}
                {selectedProduct.batchNumber && (
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" />
                    Batch: {selectedProduct.batchNumber}
                  </span>
                )}
              </div>
            )}

            {/* Variants */}
            {selectedProduct.variants.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#23191C]">
                    {locale === 'ar' ? 'اختر الحجم / الدرجة' : 'Select Size / Variant'}
                  </p>
                  {tryOnConfig && (
                    <button
                      type="button"
                      onClick={() => setTryOnOpen(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B95B6E] hover:text-[#5B1D30] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>
                        {locale === 'ar' ? 'جرّبي الدرجات بالكاميرا' : 'Try shades live on camera'}
                      </span>
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedProduct.variants.map((v) => {
                    const active = (selectedVariant || selectedProduct.variants[0].label) === v.label;
                    const matchedShade = tryOnConfig?.shades.find((s) => s.variantLabel === v.label);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariant(v.label)}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                            : 'bg-white text-[#23191C] border-[#EADDE0] hover:border-[#B95B6E]'
                        }`}
                      >
                        {matchedShade && (
                          <span
                            className="w-3 h-3 rounded-full border border-white/60 shrink-0"
                            style={{ backgroundColor: matchedShade.hex }}
                          />
                        )}
                        <span>
                          {v.label}
                          {v.priceDeltaEgp ? ` (+${formatEGP(v.priceDeltaEgp, locale)})` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="inline-flex items-center border border-[#EADDE0] rounded-xl bg-white">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-3.5 py-3 text-sm font-bold text-[#5B1D30]"
                >
                  −
                </button>
                <span className="px-3 text-sm font-semibold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(selectedProduct.stock || 1, q + 1))}
                  className="px-3.5 py-3 text-sm font-bold text-[#5B1D30]"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={selectedProduct.stock <= 0}
                onClick={() =>
                  addToCart(
                    selectedProduct.id,
                    qty,
                    selectedVariant || selectedProduct.variants[0]?.label,
                  )
                }
                className="flex-1 min-w-[200px] py-3.5 px-6 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] inline-flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <ShoppingBag className="w-4 h-4" />
                {t(locale, 'addToBag')} — {formatEGP(unitPrice * qty, locale)}
              </button>

              <button
                type="button"
                onClick={() => void toggleWishlist(selectedProduct.id)}
                aria-label="Toggle wishlist"
                className={`p-3.5 rounded-xl border ${
                  isWishlisted
                    ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                    : 'bg-white text-[#5B1D30] border-[#EADDE0]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => toggleCompare(selectedProduct.id)}
                aria-label="Toggle compare"
                className={`p-3.5 rounded-xl border ${
                  isComparing
                    ? 'bg-[#B95B6E] text-white border-[#B95B6E]'
                    : 'bg-white text-[#55474B] border-[#EADDE0]'
                }`}
              >
                <GitCompare className="w-4 h-4" />
              </button>
            </div>

            {/* Specs & Ingredients */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#EADDE0] text-xs">
              <div className="bg-white border border-[#EADDE0] rounded-xl p-4 space-y-1">
                <p className="font-semibold uppercase tracking-wider text-[#8C6D76] text-[10px]">
                  {locale === 'ar' ? 'المكونات' : 'Ingredients / Active Composition'}
                </p>
                <p className="text-[#43373A] leading-relaxed">{selectedProduct.ingredients}</p>
              </div>
              <div className="bg-white border border-[#EADDE0] rounded-xl p-4 space-y-1">
                <p className="font-semibold uppercase tracking-wider text-[#8C6D76] text-[10px]">
                  {locale === 'ar' ? 'المواصفات' : 'Specifications'}
                </p>
                <p className="text-[#43373A] leading-relaxed">{selectedProduct.specifications}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Verified-Purchase Product Reviews */}
        <ProductReviews product={selectedProduct} />

        {/* Similar Products */}
        {similarProducts.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-serif text-2xl text-[#23191C]">
              {locale === 'ar' ? 'منتجات مشابهة من متاجر أخرى' : 'Similar Products Across Marketplace'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {similarProducts.map((p) => (
                <ProductCard key={p.id} product={p} onSelect={openProduct} />
              ))}
            </div>
          </section>
        )}

        {tryOnOpen && tryOnConfig && (
          <VirtualTryOnModal
            product={selectedProduct}
            config={tryOnConfig}
            locale={locale}
            initialVariantLabel={selectedVariant || selectedProduct.variants[0]?.label}
            onSelectVariant={(label) => setSelectedVariant(label)}
            onAddToBag={(variantLabel) => {
              addToCart(
                selectedProduct.id,
                1,
                variantLabel ?? (selectedVariant || selectedProduct.variants[0]?.label),
              );
            }}
            onClose={() => setTryOnOpen(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#EADDE0] pb-6">
        <div className="space-y-1">
          <p
            className={`text-xs font-semibold uppercase tracking-[0.16em] ${
              activeDept === 'pharmacy' ? 'text-[#2F6F5E]' : 'text-[#B95B6E]'
            }`}
          >
            {activeDept === 'pharmacy'
              ? locale === 'ar'
                ? 'قسم الصيدليات المعتمدة'
                : 'VERIFIED PHARMACY DEPARTMENT'
              : locale === 'ar'
                ? 'كتالوج السوق متعدد البائعين'
                : 'MULTI-VENDOR CATALOG'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#23191C]">
            {activeDept === 'pharmacy'
              ? t(locale, 'pharmacyDepartment')
              : locale === 'ar'
                ? 'تسوق جميع المنتجات'
                : 'Shop All Beauty & Pharmacy'}
          </h1>
        </div>

        {!forcedDepartment && (
          <div className="inline-flex bg-white border border-[#EADDE0] rounded-xl p-1 self-start">
            {(
              [
                ['all', locale === 'ar' ? 'الكل' : 'All'],
                ['beauty', locale === 'ar' ? 'التجميل' : 'Beauty'],
                ['pharmacy', locale === 'ar' ? 'الصيدلية' : 'Pharmacy'],
              ] as const
            ).map(([d, label]) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDepartment(d);
                  setCategory('All');
                }}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  department === d
                    ? d === 'pharmacy'
                      ? 'bg-[#2F6F5E] text-white'
                      : 'bg-[#5B1D30] text-white'
                    : 'text-[#55474B]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Pharmacy Regulatory Compliance Banner */}
      {activeDept === 'pharmacy' && (
        <div className="bg-[#EFF7F4] border border-[#CBE5DB] rounded-2xl p-5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#2F6F5E] shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-[#1F4F42] space-y-1">
            <p className="font-semibold">
              {locale === 'ar'
                ? 'سياسة الصيدلية المعتمدة — المنتجات المصرح بها بدون وصفة طبية فقط'
                : 'Verified Pharmacy Regulatory Policy — Permitted Non-Prescription Products Only'}
            </p>
            <p>{t(locale, 'rxBlockedNotice')}</p>
          </div>
        </div>
      )}

      {/* Multi-Vendor Filter Controls */}
      <div className="bg-white border border-[#EADDE0] rounded-2xl p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-[#9A8A8E] absolute start-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'ابحث بالمنتج أو المكون أو البائع...'
                  : 'Search product, brand, store, ingredient...'
              }
              className="w-full ps-10 pe-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl focus:outline-none focus:border-[#B95B6E]"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
          >
            <option value="All">{locale === 'ar' ? 'كل الأقسام' : 'All Categories'}</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {getCategoryLabel(c, locale)}
              </option>
            ))}
          </select>

          <select
            value={storeId}
            onChange={(e) => setStoreId(e.target.value)}
            aria-label="Filter by seller store"
            className="px-3 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
          >
            <option value="All">{locale === 'ar' ? 'كل المتاجر' : 'All Stores / Sellers'}</option>
            {approvedStores.map((s) => (
              <option key={s.id} value={s.id}>
                {locale === 'ar' ? s.nameAr : s.nameEn}
              </option>
            ))}
          </select>

          <select
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            aria-label="Filter by brand"
            className="px-3 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
          >
            <option value="All">{locale === 'ar' ? 'كل العلامات' : 'All Brands'}</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort products"
            className="px-3 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
          >
            <option value="popularity">{locale === 'ar' ? 'الأكثر شعبية' : 'Sort: Popularity'}</option>
            <option value="price-asc">{locale === 'ar' ? 'السعر: من الأقل للأعلى' : 'Price: Low to High'}</option>
            <option value="price-desc">{locale === 'ar' ? 'السعر: من الأعلى للأقل' : 'Price: High to Low'}</option>
            <option value="rating">{locale === 'ar' ? 'الأعلى تقييماً' : 'Highest Rated'}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#55474B] pt-2 border-t border-[#F4EAEB]">
          <div className="flex items-center gap-3">
            <label className="font-medium">
              {locale === 'ar' ? 'الحد الأقصى للسعر:' : 'Max Price:'}{' '}
              <strong className="text-[#5B1D30] tabular-nums">{formatEGP(maxPrice, locale)}</strong>
            </label>
            <input
              type="range"
              min={200}
              max={3500}
              step={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="accent-[#5B1D30]"
            />
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="accent-[#5B1D30]"
            />
            <span>{locale === 'ar' ? 'المتوفر بالمخزون فقط' : 'In Stock Only'}</span>
          </label>

          <span className="tabular-nums text-[#7D6B70]">
            {filteredProducts.length} {locale === 'ar' ? 'منتج متاح' : 'products found'}
          </span>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white border border-[#EADDE0] rounded-2xl p-12 text-center space-y-2">
          <p className="font-serif text-xl text-[#23191C]">No matching products</p>
          <p className="text-sm text-[#6E6165]">Adjust your store, category, or price filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredProducts.map((p) => (
            <ProductCard key={p.id} product={p} onSelect={openProduct} />
          ))}
        </div>
      )}
    </div>
  );
}
