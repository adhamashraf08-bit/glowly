import React, { useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store as StoreIcon,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { EGYPT_GOVERNORATES, t } from '../shared/i18n';
import type { Order, PaymentMethod, Suborder } from '../shared/marketplaceTypes';
import { formatEGP } from '../utils/marketplaceLogic';
import { SmartImage } from './SmartImage';

export function MultiVendorCartDrawer() {
  const {
    cartOpen,
    setCartOpen,
    cartSummary,
    updateCartQuantity,
    removeFromCart,
    couponInput,
    setCouponInput,
    currentUser,
    placeMultiVendorOrder,
    locale,
    navigate,
  } = useMarketplace();

  const defaultAddr =
    currentUser.addresses.find((a) => a.isDefault) ?? currentUser.addresses[0];

  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [customerName, setCustomerName] = useState(defaultAddr?.recipientName || currentUser.displayName);
  const [customerPhone, setCustomerPhone] = useState(defaultAddr?.phone || currentUser.phone || '+20 100 000 0000');
  const [governorate, setGovernorate] = useState(defaultAddr?.governorate || 'Cairo');
  const [address, setAddress] = useState(defaultAddr?.streetAddress || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash on Delivery');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedReceipt, setConfirmedReceipt] = useState<{
    order: Order;
    suborders: Suborder[];
  } | null>(null);

  React.useEffect(() => {
    if (!cartOpen && step === 'confirmed') {
      setStep('bag');
      setConfirmedReceipt(null);
    }
  }, [cartOpen, step]);

  if (!cartOpen) return null;

  const closeDrawer = () => {
    setCartOpen(false);
    if (step === 'confirmed') {
      setStep('bag');
      setConfirmedReceipt(null);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!customerName.trim() || !customerPhone.trim() || !address.trim()) {
      setFormError(
        locale === 'ar'
          ? 'يرجى إكمال الاسم ورقم الهاتف وعنوان التوصيل.'
          : 'Please complete recipient name, phone number, and street address.',
      );
      return;
    }
    setSubmitting(true);
    try {
      const result = await placeMultiVendorOrder({
        customerName,
        customerPhone,
        governorate,
        address,
        paymentMethod,
        couponCode: couponInput,
      });
      if (result) {
        setConfirmedReceipt(result);
        setStep('confirmed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-[#23191C]/45 backdrop-blur-xs" onClick={closeDrawer} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Multi-Vendor Shopping Bag"
        className="relative w-full max-w-lg bg-[#FCF9F7] h-full shadow-2xl flex flex-col justify-between overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#EADDE0] flex items-center justify-between">
          <div>
            <h2 className="font-serif text-xl text-[#23191C]">{t(locale, 'bagTitle')}</h2>
            {cartSummary.groups.length > 0 && step !== 'confirmed' && (
              <p className="text-xs text-[#6E6165]">
                {locale === 'ar'
                  ? `${cartSummary.itemCount} منتج من ${cartSummary.groups.length} متجر مستقل`
                  : `${cartSummary.itemCount} item(s) across ${cartSummary.groups.length} independent vendor(s)`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close shopping bag"
            className="p-2 text-[#6E6165] hover:text-[#5B1D30] rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {step === 'confirmed' && confirmedReceipt ? (
            <div className="space-y-5">
              <div className="bg-white border border-[#EADDE0] rounded-2xl p-6 text-center space-y-2">
                <CheckCircle2 className="w-11 h-11 text-[#2F6F5E] mx-auto" />
                <h3 className="font-serif text-2xl text-[#23191C]">
                  {locale === 'ar' ? 'تم استلام طلبك بنجاح!' : 'Multi-Vendor Order Placed!'}
                </h3>
                <p className="text-xs text-[#6E6165]">
                  {locale === 'ar' ? 'رقم الطلب الرئيسي:' : 'Parent Order Reference:'}{' '}
                  <span className="font-semibold text-[#5B1D30]">{confirmedReceipt.order.id}</span>
                </p>
                <p className="text-sm text-[#55474B]">
                  {locale === 'ar'
                    ? `تم تقسيم طلبك تلقائياً إلى ${confirmedReceipt.suborders.length} طلب فرعي مستقل لكل متجر.`
                    : `Automatically split into ${confirmedReceipt.suborders.length} isolated vendor suborder(s) for direct preparation.`}
                </p>
              </div>

              <div className="space-y-3">
                {confirmedReceipt.suborders.map((sub) => (
                  <div key={sub.id} className="bg-white border border-[#EADDE0] rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[#23191C]">{sub.storeName}</span>
                      <span className="text-xs font-mono text-[#5B1D30] bg-[#F8EFEF] px-2 py-0.5 rounded">
                        {sub.id}
                      </span>
                    </div>
                    <p className="text-xs text-[#6E6165]">
                      {sub.deliveryModel} · {sub.courierName} · {sub.items.length} SKU(s)
                    </p>
                    <div className="flex items-center justify-between text-xs pt-2 border-t border-[#F4EAEB] tabular-nums">
                      <span>
                        {locale === 'ar' ? 'الإجمالي الفرعي + التوصيل' : 'Subtotal + Delivery'}
                      </span>
                      <span className="font-semibold text-[#23191C]">
                        {formatEGP(sub.subtotalEgp - sub.discountEgp + sub.deliveryFeeEgp, locale)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  navigate({ page: 'account', tab: 'orders' });
                }}
                className="w-full py-3 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] transition-colors"
              >
                {locale === 'ar' ? 'تتبع الطلبات الفرعية في حسابي' : 'Track Suborders in My Account'}
              </button>
            </div>
          ) : cartSummary.groups.length === 0 ? (
            <div className="text-center py-16 space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#F8EFEF] text-[#B95B6E] flex items-center justify-center">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="text-sm text-[#6E6165] max-w-xs mx-auto">{t(locale, 'bagEmpty')}</p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate({ page: 'stores' });
                }}
                className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold"
              >
                {t(locale, 'ctaExploreStores')}
              </button>
            </div>
          ) : step === 'bag' ? (
            <>
              {/* Grouped by Vendor / Store */}
              {cartSummary.groups.map((grp) => (
                <section
                  key={grp.store.id}
                  className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden"
                >
                  <div className="px-4 py-3 bg-[#FCF5F6] border-b border-[#EADDE0] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {grp.store.pharmacyVerificationStatus === 'verified' ? (
                        <ShieldCheck className="w-4 h-4 text-[#2F6F5E] shrink-0" />
                      ) : (
                        <StoreIcon className="w-4 h-4 text-[#B95B6E] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#23191C] truncate">
                          {locale === 'ar' ? grp.store.nameAr : grp.store.nameEn}
                        </p>
                        <p className="text-[11px] text-[#6E6165]">
                          {grp.store.deliveryModel} · {grp.store.estimatedDeliveryTime}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#5B1D30] tabular-nums shrink-0">
                      {grp.freeDeliveryQualified
                        ? locale === 'ar'
                          ? 'توصيل مجاني'
                          : 'Free delivery'
                        : `${locale === 'ar' ? 'توصيل' : 'Delivery'} ${formatEGP(grp.deliveryFeeEgp, locale)}`}
                    </span>
                  </div>

                  <div className="divide-y divide-[#F5ECEE]">
                    {grp.lines.map((line) => (
                      <div
                        key={`${line.product.id}-${line.cartItem.selectedVariant ?? ''}`}
                        className="p-4 flex gap-3"
                      >
                        <SmartImage
                          src={line.product.imageUrl}
                          alt={line.product.nameEn}
                          className="w-16 h-16 rounded-xl object-cover shrink-0 bg-[#F8EFEF]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium text-[#23191C] leading-snug">
                              {locale === 'ar' ? line.product.nameAr : line.product.nameEn}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                removeFromCart(line.product.id, line.cartItem.selectedVariant)
                              }
                              aria-label={`Remove ${line.product.nameEn}`}
                              className="p-1 text-[#9A8A8E] hover:text-[#8F2438]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {line.cartItem.selectedVariant && (
                            <p className="text-[11px] text-[#7D6B70] mt-0.5">
                              {line.cartItem.selectedVariant}
                            </p>
                          )}
                          <div className="mt-2.5 flex items-center justify-between">
                            <div className="inline-flex items-center border border-[#EADDE0] rounded-lg">
                              <button
                                type="button"
                                onClick={() =>
                                  updateCartQuantity(
                                    line.product.id,
                                    line.cartItem.quantity - 1,
                                    line.cartItem.selectedVariant,
                                  )
                                }
                                aria-label="Decrease quantity"
                                className="p-1.5 text-[#5B1D30] hover:bg-[#F8EFEF]"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-2.5 text-xs font-semibold tabular-nums">
                                {line.cartItem.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateCartQuantity(
                                    line.product.id,
                                    line.cartItem.quantity + 1,
                                    line.cartItem.selectedVariant,
                                  )
                                }
                                aria-label="Increase quantity"
                                className="p-1.5 text-[#5B1D30] hover:bg-[#F8EFEF]"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <span className="text-sm font-semibold text-[#23191C] tabular-nums">
                              {formatEGP(line.lineTotalEgp, locale)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Per-vendor free delivery hint */}
                  {!grp.freeDeliveryQualified && grp.store.freeDeliveryThresholdEgp > 0 && (
                    <div className="px-4 py-2 bg-[#FAF4F5] text-[11px] text-[#7D4B58] flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {locale === 'ar'
                          ? `أضف بقيمة ${formatEGP(grp.store.freeDeliveryThresholdEgp - grp.subtotalEgp, locale)} من هذا المتجر لتوصيل مجاني`
                          : `Add ${formatEGP(grp.store.freeDeliveryThresholdEgp - grp.subtotalEgp, locale)} more from this vendor for free delivery`}
                      </span>
                    </div>
                  )}
                </section>
              ))}

              {/* Coupon box */}
              <div className="bg-white border border-[#EADDE0] rounded-2xl p-4 space-y-2">
                <label className="text-xs font-semibold text-[#23191C] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#B95B6E]" />
                  {locale === 'ar'
                    ? 'كود الخصم (جرب GLOW15 أو PHARMA10)'
                    : 'Promo Code (try GLOW15, PHARMA10, or NOUR12)'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="GLOW15"
                    className="flex-1 px-3 py-2 text-sm border border-[#EADDE0] rounded-xl bg-[#FCF9F7] focus:outline-none focus:border-[#B95B6E]"
                  />
                  {couponInput && (
                    <button
                      type="button"
                      onClick={() => setCouponInput('')}
                      className="px-3 py-2 text-xs font-medium text-[#6E6165] border border-[#EADDE0] rounded-xl hover:bg-[#F8EFEF]"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {cartSummary.appliedCoupon && (
                  <p className="text-xs text-[#2F6F5E] font-medium">
                    Applied {cartSummary.appliedCoupon.code}: -{cartSummary.appliedCoupon.discountPercent}% (
                    {formatEGP(cartSummary.discountEgp, locale)} saved)
                  </p>
                )}
                {cartSummary.couponError && (
                  <p className="text-xs text-[#A3293E]">{cartSummary.couponError}</p>
                )}
              </div>
            </>
          ) : (
            /* Unified Checkout Form */
            <form id="mv-checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
              <div className="bg-[#F8EFEF] border border-[#EADDE0] rounded-xl p-3.5 text-xs text-[#5B1D30]">
                {locale === 'ar'
                  ? `سيتم إنشاء طلب رئيسي موحد مع ${cartSummary.groups.length} طلبات فرعية مستقلة لكل متجر وصيدلية.`
                  : `Unified checkout will generate 1 parent order split into ${cartSummary.groups.length} independent vendor suborder(s) with individual delivery fulfillment.`}
              </div>

              {currentUser.addresses.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#55474B] mb-1.5">
                    {locale === 'ar' ? 'العناوين المحفوظة' : 'Quick-Fill Saved Address'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {currentUser.addresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => {
                          setCustomerName(addr.recipientName);
                          setCustomerPhone(addr.phone);
                          setGovernorate(addr.governorate);
                          setAddress(addr.streetAddress);
                        }}
                        className="px-3 py-1.5 text-xs bg-white border border-[#EADDE0] rounded-lg hover:border-[#B95B6E] text-[#23191C]"
                      >
                        {addr.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#23191C] mb-1">
                  {locale === 'ar' ? 'الاسم الكامل' : 'Recipient Full Name'}
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#EADDE0] rounded-xl focus:outline-none focus:border-[#B95B6E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#23191C] mb-1">
                    {locale === 'ar' ? 'رقم الهاتف (مصر)' : 'Egyptian Mobile Number'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#EADDE0] rounded-xl focus:outline-none focus:border-[#B95B6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#23191C] mb-1">
                    {locale === 'ar' ? 'المحافظة' : 'Governorate'}
                  </label>
                  <select
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#EADDE0] rounded-xl focus:outline-none focus:border-[#B95B6E]"
                  >
                    {EGYPT_GOVERNORATES.map((g) => (
                      <option key={g.en} value={g.en}>
                        {locale === 'ar' ? g.ar : g.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#23191C] mb-1">
                  {locale === 'ar' ? 'العنوان التفصيلي' : 'Street Address, Building & Apt'}
                </label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#EADDE0] rounded-xl focus:outline-none focus:border-[#B95B6E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#23191C] mb-1.5">
                  {locale === 'ar' ? 'طريقة الدفع' : 'Payment Method'}
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      'Cash on Delivery',
                      'Card on Delivery',
                      'Mobile Wallet / InstaPay',
                    ] as PaymentMethod[]
                  ).map((pm) => (
                    <label
                      key={pm}
                      className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer text-sm ${
                        paymentMethod === pm
                          ? 'bg-[#FCF5F6] border-[#5B1D30] text-[#5B1D30] font-semibold'
                          : 'bg-white border-[#EADDE0] text-[#23191C]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === pm}
                        onChange={() => setPaymentMethod(pm)}
                        className="accent-[#5B1D30]"
                      />
                      <span>{pm}</span>
                    </label>
                  ))}
                </div>
              </div>

              {formError && <p className="text-xs text-[#A3293E] font-medium">{formError}</p>}
            </form>
          )}
        </div>

        {/* Footer Totals */}
        {cartSummary.groups.length > 0 && step !== 'confirmed' && (
          <div className="p-5 bg-white border-t border-[#EADDE0] space-y-3">
            <div className="space-y-1.5 text-xs text-[#55474B] tabular-nums">
              <div className="flex justify-between">
                <span>{locale === 'ar' ? 'المجموع الفرعي للمنتجات' : 'Products Subtotal'}</span>
                <span>{formatEGP(cartSummary.subtotalEgp, locale)}</span>
              </div>
              {cartSummary.discountEgp > 0 && (
                <div className="flex justify-between text-[#2F6F5E] font-medium">
                  <span>{locale === 'ar' ? 'الخصم' : 'Coupon Discount'}</span>
                  <span>-{formatEGP(cartSummary.discountEgp, locale)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>
                  {locale === 'ar'
                    ? `رسوم التوصيل (${cartSummary.groups.length} متاجر)`
                    : `Combined Vendor Delivery (${cartSummary.groups.length} store${cartSummary.groups.length > 1 ? 's' : ''})`}
                </span>
                <span>{formatEGP(cartSummary.totalDeliveryFeeEgp, locale)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#23191C] pt-2 border-t border-[#F2E6E9]">
                <span>{locale === 'ar' ? 'الإجمالي المستحق' : 'Grand Total'}</span>
                <span>{formatEGP(cartSummary.grandTotalEgp, locale)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] transition-colors"
              >
                {t(locale, 'proceedCheckout')}
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="px-4 py-3 rounded-xl border border-[#EADDE0] text-sm font-medium text-[#55474B] hover:bg-[#F8EFEF]"
                >
                  {locale === 'ar' ? 'رجوع' : 'Back'}
                </button>
                <button
                  type="submit"
                  form="mv-checkout-form"
                  disabled={submitting}
                  className="flex-1 py-3 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] disabled:opacity-50 transition-colors"
                >
                  {submitting
                    ? locale === 'ar'
                      ? 'جاري تأكيد الطلب...'
                      : 'Creating Vendor Suborders...'
                    : t(locale, 'placeOrder')}
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
