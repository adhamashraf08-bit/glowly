import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Gift,
  MapPin,
  Package,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  ShoppingBag,
  SkipForward,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { SmartImage } from '../components/SmartImage';
import { useMarketplace } from '../context/MarketplaceContext';
import { EGYPT_GOVERNORATES } from '../shared/i18n';
import type {
  BeautyBoxTierId,
  BeautyGoalOption,
  PaymentMethod,
  SkinTypeOption,
} from '../shared/marketplaceTypes';
import {
  BEAUTY_BOX_TIERS,
  buildPersonalizedBeautyBox,
  computeNextBeautyBoxDispatchDate,
  formatEGP,
} from '../utils/marketplaceLogic';

const SKIN_TYPE_LABELS: Record<SkinTypeOption, { en: string; ar: string }> = {
  oily: { en: 'Oily & Shine-Prone', ar: 'دهنية' },
  dry: { en: 'Dry & Dehydrated', ar: 'جافة' },
  combination: { en: 'Combination', ar: 'مختلطة' },
  sensitive: { en: 'Sensitive', ar: 'حساسة' },
  normal: { en: 'Balanced Normal', ar: 'عادية ومتوازنة' },
};

const GOAL_LABELS: Record<BeautyGoalOption, { en: string; ar: string }> = {
  pores: { en: 'Pore Care', ar: 'تقليل المسام' },
  barrier: { en: 'Barrier Repair', ar: 'ترميم الحاجز' },
  glow: { en: 'Glass-Skin Glow', ar: 'إشراقة البشرة' },
  sun: { en: 'Daily SPF', ar: 'حماية الشمس' },
  hair_body: { en: 'Hair & Body', ar: 'الشعر والجسم' },
  glam: { en: 'Soft Glam', ar: 'مكياج ناعم' },
};

const DELIVERY_DAYS = [5, 15, 25];
const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash on Delivery',
  'Card on Delivery',
  'Mobile Wallet / InstaPay',
];

interface BeautyBoxPageProps {
  embedded?: boolean;
}

export function BeautyBoxPage({ embedded = false }: BeautyBoxPageProps) {
  const {
    locale,
    currentUser,
    products,
    navigate,
    addToCart,
    subscribeToBeautyBox,
    updateBeautyBoxPreferences,
    setBeautyBoxStatus,
    toggleSkipBeautyBoxMonth,
  } = useMarketplace();

  const isAr = locale === 'ar';
  const sub = currentUser.beautyBoxSubscription;
  const quizAnswers = currentUser.beautyQuizAnswers;

  const defaultAddr = currentUser.addresses.find((a) => a.isDefault) ?? currentUser.addresses[0];

  const [selectedTierId, setSelectedTierId] = useState<BeautyBoxTierId>(sub?.tierId ?? 'atelier');
  const [deliveryDay, setDeliveryDay] = useState<number>(sub?.deliveryDayOfMonth ?? 15);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    sub?.addressId ?? defaultAddr?.id ?? 'custom',
  );
  const [customGov, setCustomGov] = useState<string>(sub?.governorate ?? defaultAddr?.governorate ?? 'Cairo');
  const [customStreet, setCustomStreet] = useState<string>(
    sub?.addressSummary ??
      (defaultAddr ? `${defaultAddr.streetAddress}, ${defaultAddr.city}` : ''),
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    sub?.paymentMethod ?? 'Cash on Delivery',
  );
  const [includePharmacyMinis, setIncludePharmacyMinis] = useState<boolean>(
    sub?.includePharmacyMinis ?? true,
  );
  const [includeMakeupSamples, setIncludeMakeupSamples] = useState<boolean>(
    sub?.includeMakeupSamples ?? true,
  );
  const [submitting, setSubmitting] = useState(false);

  // Sync local form state when subscription hydrates from Firestore
  useEffect(() => {
    if (!sub) return;
    setSelectedTierId(sub.tierId);
    setDeliveryDay(sub.deliveryDayOfMonth);
    setPaymentMethod(sub.paymentMethod);
    setIncludePharmacyMinis(sub.includePharmacyMinis);
    setIncludeMakeupSamples(sub.includeMakeupSamples);
    if (sub.addressId && currentUser.addresses.some((a) => a.id === sub.addressId)) {
      setSelectedAddressId(sub.addressId);
    }
    setCustomGov(sub.governorate);
    setCustomStreet(sub.addressSummary);
  }, [sub, currentUser.addresses]);

  const activeAddressObj = useMemo(
    () => currentUser.addresses.find((a) => a.id === selectedAddressId) ?? null,
    [currentUser.addresses, selectedAddressId],
  );

  const resolvedAddressSummary = activeAddressObj
    ? `${activeAddressObj.streetAddress}, ${activeAddressObj.city}`
    : customStreet.trim();
  const resolvedGovernorate = activeAddressObj ? activeAddressObj.governorate : customGov;

  const previewNextDispatch = useMemo(
    () => computeNextBeautyBoxDispatchDate(deliveryDay, sub?.skippedMonths ?? []),
    [deliveryDay, sub?.skippedMonths],
  );

  const nextMonthKey = previewNextDispatch.slice(0, 7);

  const curatedBox = useMemo(
    () =>
      buildPersonalizedBeautyBox(quizAnswers, selectedTierId, products, {
        includePharmacyMinis,
        includeMakeupSamples,
        monthKey: nextMonthKey,
      }),
    [includeMakeupSamples, includePharmacyMinis, nextMonthKey, products, quizAnswers, selectedTierId],
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!sub || sub.status === 'cancelled') return false;
    return (
      sub.tierId !== selectedTierId ||
      sub.deliveryDayOfMonth !== deliveryDay ||
      sub.paymentMethod !== paymentMethod ||
      sub.includePharmacyMinis !== includePharmacyMinis ||
      sub.includeMakeupSamples !== includeMakeupSamples ||
      sub.addressSummary !== resolvedAddressSummary ||
      sub.governorate !== resolvedGovernorate
    );
  }, [
    deliveryDay,
    includeMakeupSamples,
    includePharmacyMinis,
    paymentMethod,
    resolvedAddressSummary,
    resolvedGovernorate,
    selectedTierId,
    sub,
  ]);

  const handleSubscribeOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedAddressSummary) return;
    setSubmitting(true);
    try {
      if (sub && sub.status !== 'cancelled') {
        await updateBeautyBoxPreferences({
          tierId: selectedTierId,
          deliveryDayOfMonth: deliveryDay,
          addressId: activeAddressObj?.id,
          addressSummary: resolvedAddressSummary,
          governorate: resolvedGovernorate,
          paymentMethod,
          includePharmacyMinis,
          includeMakeupSamples,
        });
      } else {
        await subscribeToBeautyBox({
          tierId: selectedTierId,
          deliveryDayOfMonth: deliveryDay,
          addressId: activeAddressObj?.id,
          addressSummary: resolvedAddressSummary,
          governorate: resolvedGovernorate,
          paymentMethod,
          includePharmacyMinis,
          includeMakeupSamples,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isSubscribed = Boolean(sub && sub.status !== 'cancelled');
  const isActive = sub?.status === 'active';
  const isPaused = sub?.status === 'paused';

  return (
    <div
      className={
        embedded
          ? 'space-y-8'
          : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10'
      }
    >
      {/* Editorial Hero / Intro Band */}
      <section className="bg-[#F8EFEF] border border-[#EADDE0] rounded-3xl p-6 sm:p-9">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B95B6E] inline-flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5" />
              <span>
                {isAr ? 'اشتراك صندوق الجمال الشهري' : 'GLOWLY MONTHLY BEAUTY BOX'}
              </span>
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#23191C] leading-[1.12] text-balance">
              {isAr
                ? 'إصدارات سفر مختارة شهرياً وفق نتائج اختبار بشرتك.'
                : 'Travel-sized beauty & pharmacy rituals, personalized by your Skin Quiz.'}
            </h1>
            <p className="text-sm sm:text-base text-[#55474B] leading-relaxed max-w-2xl">
              {isAr
                ? 'اشتركي شهرياً لاستلام صندوق منسّق يضم 4 إلى 6 منتجات بحجم السفر من علامات التجميل المصرية والصيدليات المرخصة، مع إمكانية تخطي أي شهر أو الإيقاف المؤقت في أي وقت.'
                : 'Opt in once a month to receive 4–6 travel-sized discoveries from Egyptian indie beauty houses and licensed pharmacies—matched to your quiz answers, with full flexibility to skip or pause anytime.'}
            </p>

            {/* Profile Quiz Sync Status Row (zero-pill unboxed typography) */}
            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#55474B]">
              {quizAnswers ? (
                <>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#2F6F5E]">
                    <Check className="w-4 h-4" />
                    {isAr ? 'متزامن مع ملف اختبار البشرة' : 'Synced with your Skin Quiz Profile'}
                  </span>
                  <span aria-hidden="true" className="text-[#C7B3B8]">
                    ·
                  </span>
                  <span>
                    {isAr ? 'البشرة:' : 'Skin:'}{' '}
                    <strong className="text-[#23191C]">
                      {isAr
                        ? SKIN_TYPE_LABELS[quizAnswers.skinType].ar
                        : SKIN_TYPE_LABELS[quizAnswers.skinType].en}
                    </strong>
                  </span>
                  <span aria-hidden="true" className="text-[#C7B3B8]">
                    ·
                  </span>
                  <span>
                    {isAr ? 'الأهداف:' : 'Goals:'}{' '}
                    <strong className="text-[#23191C]">
                      {quizAnswers.goals
                        .map((g) => (isAr ? GOAL_LABELS[g].ar : GOAL_LABELS[g].en))
                        .join(', ')}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'quiz' })}
                    className="font-semibold text-[#5B1D30] hover:underline whitespace-nowrap"
                  >
                    {isAr ? 'تحديث الاختبار' : 'Update Quiz'}
                  </button>
                </>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[#55474B]">
                    {isAr
                      ? 'لم تكملي اختبار البشرة بعد — نعرض لكِ حالياً التشكيلة المتوازنة.'
                      : 'No Skin Quiz saved yet — previewing our balanced signature edit.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'quiz' })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#D8C0C6] text-xs font-semibold text-[#5B1D30] hover:bg-[#FCF5F6] whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#B95B6E]" />
                    <span>{isAr ? 'ابدئي اختبار البشرة الآن' : 'Take 60-Second Skin Quiz'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Highlight Metrics Card */}
          <div className="lg:col-span-4 bg-white border border-[#EADDE0] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#6E6165]">
              <span>{isAr ? 'حالة الاشتراك' : 'Subscription Status'}</span>
              <span
                className={`font-semibold ${
                  isActive
                    ? 'text-[#2F6F5E]'
                    : isPaused
                      ? 'text-[#A86A28]'
                      : 'text-[#8C6D76]'
                }`}
              >
                {isActive
                  ? isAr
                    ? 'نشط · تجديد شهري'
                    : 'Active · Monthly'
                  : isPaused
                    ? isAr
                      ? 'متوقف مؤقتاً'
                      : 'Paused'
                    : isAr
                      ? 'غير مشترك بعد'
                      : 'Not Subscribed'}
              </span>
            </div>
            <div className="flex items-baseline justify-between border-t border-[#F4EAEB] pt-3 tabular-nums">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#8C6D76]">
                  {isAr ? 'الإصدار المختار' : 'Selected Plan'}
                </p>
                <p className="font-serif text-xl text-[#23191C]">
                  {isAr ? curatedBox.tier.nameAr : curatedBox.tier.nameEn}
                </p>
              </div>
              <div className="text-end">
                <p className="text-lg font-bold text-[#5B1D30]">
                  {formatEGP(curatedBox.monthlyPriceEgp, locale)}
                  <span className="text-xs font-normal text-[#7D6B70]">
                    /{isAr ? 'شهر' : 'mo'}
                  </span>
                </p>
                <p className="text-[11px] text-[#2F6F5E] font-medium">
                  {isAr
                    ? `قيمة ${formatEGP(curatedBox.estimatedRetailValueEgp, locale)} · توفير ${curatedBox.savingsPercent}%`
                    : `${formatEGP(curatedBox.estimatedRetailValueEgp, locale)} value · Save ${curatedBox.savingsPercent}%`}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs text-[#55474B] pt-2 border-t border-[#F4EAEB] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-[#B95B6E]" />
                {isAr
                  ? `+${curatedBox.monthlyLoyaltyPoints} نقطة ولاء كل شهر`
                  : `+${curatedBox.monthlyLoyaltyPoints} loyalty pts / month`}
              </span>
              <span className="inline-flex items-center gap-1 text-[#5B1D30] font-medium">
                <Calendar className="w-3.5 h-3.5" />
                {sub?.nextDispatchDate ?? previewNextDispatch}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Step 1: Monthly Box Tier Selection */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
              {isAr ? '01 · اختاري الباقة الشهرية' : '01 · CHOOSE YOUR MONTHLY TIER'}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#23191C] mt-0.5">
              {isAr ? 'ثلاث باقات سفر مصممة لروتينك' : 'Three Travel-Sized Curation Tiers'}
            </h2>
          </div>
          <p className="text-xs text-[#6E6165]">
            {isAr
              ? 'بدون التزام طويل · بدّلي الباقة أو تخطي أي شهر بضغطة زر'
              : 'Zero lock-in · Switch tiers, skip a month, or pause anytime'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {BEAUTY_BOX_TIERS.map((tier) => {
            const selected = selectedTierId === tier.id;
            const savings = Math.round(
              ((tier.estimatedRetailValueEgp - tier.monthlyPriceEgp) /
                tier.estimatedRetailValueEgp) *
                100,
            );
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setSelectedTierId(tier.id)}
                className={`text-start p-6 rounded-2xl border transition-all flex flex-col justify-between gap-5 ${
                  selected
                    ? 'bg-white border-[#5B1D30] ring-1 ring-[#5B1D30] shadow-sm'
                    : 'bg-white border-[#EADDE0] hover:border-[#B95B6E]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B95B6E]">
                        {tier.popular
                          ? isAr
                            ? 'الأكثر اختياراً'
                            : 'MOST POPULAR'
                          : isAr
                            ? `${tier.itemCount} إصدارات سفر`
                            : `${tier.itemCount} TRAVEL MINIS`}
                      </p>
                      <h3 className="font-serif text-xl font-semibold text-[#23191C] mt-0.5">
                        {isAr ? tier.nameAr : tier.nameEn}
                      </h3>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-1 ${
                        selected
                          ? 'bg-[#5B1D30] border-[#5B1D30] text-white'
                          : 'border-[#D8C0C6]'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </span>
                  </div>

                  <p className="text-xs text-[#55474B] leading-relaxed">
                    {isAr ? tier.taglineAr : tier.taglineEn}
                  </p>
                </div>

                <div className="space-y-2.5 pt-4 border-t border-[#F4EAEB]">
                  <div className="flex items-baseline justify-between tabular-nums">
                    <span className="text-2xl font-bold text-[#23191C]">
                      {formatEGP(tier.monthlyPriceEgp, locale)}
                      <span className="text-xs font-normal text-[#7D6B70]">
                        /{isAr ? 'شهر' : 'mo'}
                      </span>
                    </span>
                    <span className="text-xs font-semibold text-[#2F6F5E]">
                      {isAr ? `توفير ${savings}%` : `Save ${savings}%`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6E6165] tabular-nums">
                    {isAr
                      ? `القيمة التقديرية ${formatEGP(tier.estimatedRetailValueEgp, locale)} · +${tier.monthlyLoyaltyPoints} نقطة ولاء`
                      : `Est. value ${formatEGP(tier.estimatedRetailValueEgp, locale)} · +${tier.monthlyLoyaltyPoints} pts/mo`}
                  </p>
                  <p className="text-[11px] text-[#5B1D30] font-medium">
                    {isAr ? tier.perkAr : tier.perkEn}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Live Curated Box Preview (Left) + Opt-In & Subscription Controls (Right) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Live Personalized Box Contents */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
                {isAr ? '02 · معاينة صندوقك القادم' : '02 · YOUR PERSONALIZED BOX PREVIEW'}
              </p>
              <h2 className="font-serif text-2xl text-[#23191C] mt-0.5">
                {isAr ? curatedBox.editionLabelAr : curatedBox.editionLabelEn}
              </h2>
              <p className="text-xs text-[#6E6165] mt-1">
                {isAr ? curatedBox.personalizedNoteAr : curatedBox.personalizedNoteEn}
              </p>
            </div>
          </div>

          {/* Curation Mix Toggles */}
          <div className="bg-white border border-[#EADDE0] rounded-2xl p-4 flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includePharmacyMinis}
                onChange={(e) => setIncludePharmacyMinis(e.target.checked)}
                className="rounded accent-[#5B1D30] w-4 h-4"
              />
              <span className="font-medium text-[#23191C]">
                {isAr
                  ? 'تضمين مستحضرات الصيدلية الطبية (بحجم السفر)'
                  : 'Include Verified Pharmacy Minis (Dermocosmetics & SPF)'}
              </span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeMakeupSamples}
                onChange={(e) => setIncludeMakeupSamples(e.target.checked)}
                className="rounded accent-[#5B1D30] w-4 h-4"
              />
              <span className="font-medium text-[#23191C]">
                {isAr
                  ? 'تضمين عينات المكياج والألوان'
                  : 'Include Makeup & Shade Samples'}
              </span>
            </label>
          </div>

          {/* Travel-Sized Item List */}
          <div className="space-y-3.5">
            {curatedBox.items.map((item, idx) => {
              const isPharma = item.product.department === 'pharmacy';
              return (
                <article
                  key={item.product.id}
                  className="bg-white border border-[#EADDE0] rounded-2xl p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center"
                >
                  <div className="w-20 h-24 rounded-xl overflow-hidden bg-[#FCF9F7] border border-[#F2E6E9] shrink-0">
                    <SmartImage
                      src={item.product.imageUrl}
                      alt={item.product.nameEn}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                      <span className="text-[#B95B6E] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-[#C7B3B8]">·</span>
                      <span className="text-[#5B1D30]">
                        {isAr ? item.travelSizeLabelAr : item.travelSizeLabelEn}
                      </span>
                      <span className="text-[#C7B3B8]">·</span>
                      <span className="text-[#6E6165] tabular-nums">
                        {isAr
                          ? `قيمة ${formatEGP(item.estimatedMiniValueEgp, locale)}`
                          : `${formatEGP(item.estimatedMiniValueEgp, locale)} mini value`}
                      </span>
                    </div>

                    <h3 className="font-serif text-base font-semibold text-[#23191C] leading-snug">
                      {isAr ? item.product.nameAr : item.product.nameEn}
                    </h3>

                    <p className="text-xs text-[#6E6165] flex flex-wrap items-center gap-1.5">
                      <span>{item.product.storeName}</span>
                      {isPharma && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#2F6F5E] font-medium inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            {isAr ? 'صيدلية معتمدة' : 'Verified Pharmacy'}
                          </span>
                        </>
                      )}
                    </p>

                    <p className="text-xs text-[#55474B] leading-relaxed">
                      {isAr ? item.matchReasonAr : item.matchReasonEn}
                    </p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F4EAEB]">
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'shop', productId: item.product.id })}
                      className="px-3 py-1.5 rounded-lg border border-[#EADDE0] text-[11px] font-semibold text-[#55474B] hover:bg-[#FCF5F6] whitespace-nowrap"
                    >
                      {isAr ? 'الحجم الكامل' : 'View Full Size'}
                    </button>
                    <button
                      type="button"
                      onClick={() => addToCart(item.product.id, 1)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FCF5F6] text-[11px] font-semibold text-[#5B1D30] hover:bg-[#F3E2E6] whitespace-nowrap"
                    >
                      <ShoppingBag className="w-3 h-3" />
                      <span>{isAr ? 'أضف للحقيبة' : 'Shop Full Size'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Right: Opt-In & Active Subscription Manager */}
        <div className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-3xl p-6 space-y-5 lg:sticky lg:top-24">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
              {isSubscribed
                ? isAr
                  ? 'إدارة اشتراكك الشهري'
                  : 'MANAGE YOUR SUBSCRIPTION'
                : isAr
                  ? '03 · تفعيل الاشتراك الشهري'
                  : '03 · OPT-IN & DELIVERY PREFERENCES'}
            </p>
            <h3 className="font-serif text-2xl text-[#23191C]">
              {isSubscribed
                ? isAr
                  ? curatedBox.tier.nameAr
                  : curatedBox.tier.nameEn
                : isAr
                  ? 'احجزي صندوقك الشهري الأول'
                  : 'Start Your Monthly Beauty Box'}
            </h3>
          </div>

          {/* Active / Paused Quick Action Strip */}
          {isSubscribed && sub && (
            <div className="bg-[#FCF5F6] border border-[#EADDE0] rounded-2xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#6E6165]">{isAr ? 'الحالة الحالية' : 'Status'}</span>
                <span
                  className={`font-semibold ${
                    isActive ? 'text-[#2F6F5E]' : 'text-[#A86A28]'
                  }`}
                >
                  {isActive
                    ? isAr
                      ? 'نشط · شحن شهري تلقائي'
                      : 'Active · Monthly Dispatch'
                    : isAr
                      ? 'متوقف مؤقتاً'
                      : 'Paused'}
                </span>
              </div>
              <div className="flex items-center justify-between tabular-nums">
                <span className="text-[#6E6165]">
                  {isAr ? 'موعد الشحنة القادمة' : 'Next Dispatch'}
                </span>
                <strong className="text-[#23191C]">{sub.nextDispatchDate}</strong>
              </div>
              {sub.skippedMonths.length > 0 && (
                <div className="flex items-center justify-between gap-2 text-[#8C6D76]">
                  <span>{isAr ? 'الأشهر التي تم تخطيها' : 'Skipped Months'}</span>
                  <span className="font-mono text-[11px]">{sub.skippedMonths.join(', ')}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EADDE0]">
                {isActive && (
                  <button
                    type="button"
                    onClick={() => void toggleSkipBeautyBoxMonth(sub.nextDispatchDate.slice(0, 7))}
                    className="flex-1 min-w-[130px] px-3 py-2 rounded-xl bg-white border border-[#EADDE0] text-xs font-semibold text-[#5B1D30] hover:bg-[#F8EFEF] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>
                      {isAr
                        ? `تخطي ${sub.nextDispatchDate.slice(0, 7)}`
                        : `Skip ${sub.nextDispatchDate.slice(0, 7)}`}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void setBeautyBoxStatus(isActive ? 'paused' : 'active')}
                  className="flex-1 min-w-[120px] px-3 py-2 rounded-xl bg-white border border-[#EADDE0] text-xs font-semibold text-[#55474B] hover:bg-[#F8EFEF] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  {isActive ? (
                    <>
                      <PauseCircle className="w-3.5 h-3.5 text-[#A86A28]" />
                      <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
                    </>
                  ) : (
                    <>
                      <PlayCircle className="w-3.5 h-3.5 text-[#2F6F5E]" />
                      <span>{isAr ? 'استئناف' : 'Resume'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void setBeautyBoxStatus('cancelled')}
                  className="px-3 py-2 rounded-xl border border-[#F0D3D8] bg-white text-xs font-semibold text-[#A3293E] hover:bg-[#FDF2F4] inline-flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إلغاء' : 'Cancel'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Delivery & Payment Form */}
          <form onSubmit={handleSubscribeOrUpdate} className="space-y-4">
            {/* Monthly Dispatch Day */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#23191C] block">
                {isAr ? 'يوم الشحن الشهري المفضل' : 'Preferred Monthly Dispatch Day'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {DELIVERY_DAYS.map((day) => {
                  const active = deliveryDay === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setDeliveryDay(day)}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors tabular-nums ${
                        active
                          ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                          : 'bg-[#FCF9F7] text-[#43373A] border-[#EADDE0] hover:border-[#B95B6E]'
                      }`}
                    >
                      {isAr ? `يوم ${day}` : `${day}th`}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#7D6B70] tabular-nums">
                {isAr
                  ? `موعد الشحنة القادمة المتوقع: ${previewNextDispatch}`
                  : `Estimated next dispatch: ${previewNextDispatch}`}
              </p>
            </div>

            {/* Delivery Address Selector */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#23191C] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#B95B6E]" />
                <span>{isAr ? 'عنوان التوصيل في مصر' : 'Egyptian Delivery Address'}</span>
              </label>

              {currentUser.addresses.length > 0 && (
                <select
                  value={selectedAddressId}
                  onChange={(e) => setSelectedAddressId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
                >
                  {currentUser.addresses.map((addr) => (
                    <option key={addr.id} value={addr.id}>
                      {addr.label} — {addr.city}, {addr.governorate}
                    </option>
                  ))}
                  <option value="custom">
                    {isAr ? 'إدخال عنوان آخر...' : 'Enter a different address...'}
                  </option>
                </select>
              )}

              {(selectedAddressId === 'custom' || currentUser.addresses.length === 0) && (
                <div className="space-y-2">
                  <select
                    value={customGov}
                    onChange={(e) => setCustomGov(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
                  >
                    {EGYPT_GOVERNORATES.map((g) => (
                      <option key={g.en} value={g.en}>
                        {isAr ? g.ar : g.en}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder={
                      isAr
                        ? 'الشارع، رقم المبنى والمنطقة'
                        : 'Street, building, apartment & district'
                    }
                    value={customStreet}
                    onChange={(e) => setCustomStreet(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
                  />
                </div>
              )}
            </div>

            {/* Payment Method */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#23191C] block">
                {isAr ? 'طريقة الدفع الشهرية' : 'Monthly Payment Method'}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2.5 text-xs bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            {/* Summary Breakdown */}
            <div className="bg-[#FCF9F7] border border-[#EADDE0] rounded-2xl p-4 space-y-2 text-xs tabular-nums">
              <div className="flex justify-between text-[#55474B]">
                <span>
                  {isAr
                    ? `${curatedBox.tier.nameAr} (${curatedBox.items.length} منتجات سفر)`
                    : `${curatedBox.tier.nameEn} (${curatedBox.items.length} travel minis)`}
                </span>
                <span className="font-semibold text-[#23191C]">
                  {formatEGP(curatedBox.monthlyPriceEgp, locale)}
                </span>
              </div>
              <div className="flex justify-between text-[#55474B]">
                <span>{isAr ? 'القيمة التقديرية للمنتجات' : 'Estimated Retail Value'}</span>
                <span className="text-[#2F6F5E] font-semibold">
                  {formatEGP(curatedBox.estimatedRetailValueEgp, locale)}
                </span>
              </div>
              <div className="flex justify-between text-[#55474B]">
                <span>{isAr ? 'الشحن الشهري' : 'Monthly Dispatch'}</span>
                <span className="text-[#2F6F5E] font-semibold">
                  {isAr ? 'مجاني' : 'Complimentary'}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#EADDE0] text-sm font-bold text-[#23191C]">
                <span>{isAr ? 'الإجمالي الشهري' : 'Monthly Total'}</span>
                <span>{formatEGP(curatedBox.monthlyPriceEgp, locale)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !resolvedAddressSummary || (isSubscribed && !hasUnsavedChanges)}
              className="w-full py-3.5 px-5 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] disabled:opacity-45 inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Package className="w-4 h-4" />
              <span>
                {isSubscribed
                  ? hasUnsavedChanges
                    ? isAr
                      ? 'حفظ تعديلات الاشتراك'
                      : 'Save Subscription Updates'
                    : isAr
                      ? 'اشتراكك محدّث ومفعّل'
                      : 'Subscription Up to Date'
                  : isAr
                    ? `اشتركي الآن — ${formatEGP(curatedBox.monthlyPriceEgp, locale)}/شهر`
                    : `Opt-In to Monthly Beauty Box — ${formatEGP(curatedBox.monthlyPriceEgp, locale)}/mo`}
              </span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
