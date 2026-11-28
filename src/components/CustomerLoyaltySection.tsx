import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Check,
  Clock,
  Copy,
  Gift,
  Scissors,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import type { Locale, LoyaltyRedemption } from '../shared/marketplaceTypes';
import {
  formatEGP,
  LOYALTY_REWARD_CATALOG,
  type CustomerLoyaltySummary,
  type LoyaltyLedgerEntryType,
} from '../utils/marketplaceLogic';

interface CustomerLoyaltySectionProps {
  summary: CustomerLoyaltySummary;
  redemptions: LoyaltyRedemption[];
  locale: Locale;
  onRedeem: (rewardId: string) => Promise<{ ok: boolean; redemption?: LoyaltyRedemption; error?: string }>;
  onApplyVoucher: (couponCode: string) => void;
  onBrowseShop: () => void;
  onBrowseSalons: () => void;
}

type ActivityFilter = 'all' | LoyaltyLedgerEntryType;

export function CustomerLoyaltySection({
  summary,
  redemptions,
  locale,
  onRedeem,
  onApplyVoucher,
  onBrowseShop,
  onBrowseSalons,
}: CustomerLoyaltySectionProps) {
  const isAr = locale === 'ar';
  const [confirmingRewardId, setConfirmingRewardId] = useState<string | null>(null);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');

  const activeRedemptions = useMemo(
    () => redemptions.filter((r) => r.status === 'active'),
    [redemptions],
  );
  const usedRedemptions = useMemo(
    () => redemptions.filter((r) => r.status === 'used'),
    [redemptions],
  );

  const filteredLedger = useMemo(() => {
    if (activityFilter === 'all') return summary.ledger;
    return summary.ledger.filter((entry) => entry.type === activityFilter);
  }, [activityFilter, summary.ledger]);

  const handleConfirmRedeem = async (rewardId: string) => {
    setRedeemingId(rewardId);
    try {
      const res = await onRedeem(rewardId);
      if (res.ok) {
        setConfirmingRewardId(null);
      }
    } finally {
      setRedeemingId(null);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 2200);
    } catch {
      setCopiedCode(code);
    }
  };

  const ptsLabel = (val: number) =>
    isAr ? `${val.toLocaleString('en-US')} نقطة` : `${val.toLocaleString('en-US')} pts`;

  return (
    <div className="space-y-8">
      {/* 1. Editorial Membership Balance & Tier Progress Card */}
      <section className="bg-white border border-[#EADDE0] rounded-3xl overflow-hidden">
        <div className="bg-[#5B1D30] text-white p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F1D5DC] flex items-center gap-2">
                <Award className="w-3.5 h-3.5 text-[#E8B8C4]" />
                <span>
                  {isAr ? 'برنامج ولاء جلولي' : 'GLOWLY PRIVÉ LOYALTY'} ·{' '}
                  {isAr ? summary.tier.nameAr : summary.tier.nameEn}
                </span>
              </p>

              <div className="flex flex-wrap items-baseline gap-3">
                <h2 className="font-serif text-4xl sm:text-5xl text-white tabular-nums tracking-tight">
                  {summary.availablePoints.toLocaleString('en-US')}
                </h2>
                <span className="text-sm font-medium text-[#F1D5DC]">
                  {isAr ? 'نقطة متاحة للاستبدال' : 'available points'}
                </span>
              </div>

              <p className="text-xs text-[#E8CED5]">
                {isAr ? summary.tier.perkAr : summary.tier.perkEn}
                {summary.pendingPoints > 0 && (
                  <>
                    {' · '}
                    <span className="text-white font-medium tabular-nums">
                      {isAr
                        ? `+${summary.pendingPoints.toLocaleString('en-US')} نقطة بانتظار تأكيد الصالون`
                        : `+${summary.pendingPoints.toLocaleString('en-US')} pts pending salon confirmation`}
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onBrowseShop}
                className="px-4 py-2.5 rounded-xl bg-white text-[#5B1D30] text-xs font-semibold hover:bg-[#FCF5F6] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{isAr ? 'تسوق واكسب نقاطاً' : 'Shop & Earn (1 pt / 10 EGP)'}</span>
              </button>
              <button
                type="button"
                onClick={onBrowseSalons}
                className="px-4 py-2.5 rounded-xl border border-[#8E4B5E] text-white text-xs font-semibold hover:bg-[#491525] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>{isAr ? 'احجز صالون (1.5×)' : 'Book Salon (1.5× Bonus)'}</span>
              </button>
            </div>
          </div>

          {/* Tier Progression Bar */}
          <div className="mt-6 pt-5 border-t border-white/15 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#F1D5DC] tabular-nums">
              <span>
                {isAr
                  ? `إجمالي النقاط المكتسبة: ${ptsLabel(summary.lifetimePoints)}`
                  : `Lifetime earned: ${ptsLabel(summary.lifetimePoints)}`}
              </span>
              {summary.tier.nextTierNameEn ? (
                <span>
                  {isAr
                    ? `${summary.tier.pointsToNextTier.toLocaleString('en-US')} نقطة للوصول إلى ${summary.tier.nextTierNameAr}`
                    : `${summary.tier.pointsToNextTier.toLocaleString('en-US')} pts to ${summary.tier.nextTierNameEn}`}
                </span>
              ) : (
                <span className="text-white font-semibold">
                  {isAr ? 'وصلت لأعلى مستوى عضوية' : 'Top membership tier unlocked'}
                </span>
              )}
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#E9B9C4] transition-all duration-300"
                style={{ width: `${summary.tier.progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* 4-Column Hairline Breakdown Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-[#F0E3E6] bg-[#FCF9F7]">
          <div className="p-5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#7D6B70]">
              {isAr ? 'من المشتريات' : 'From Purchases'}
            </p>
            <p className="font-serif text-2xl text-[#23191C] mt-1 tabular-nums">
              {ptsLabel(summary.purchasePoints)}
            </p>
            <p className="text-[11px] text-[#6E6165] mt-0.5">
              {isAr ? '1 نقطة لكل 10 ج.م صافي' : '1 pt per EGP 10 net spend'}
            </p>
          </div>
          <div className="p-5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#7D6B70]">
              {isAr ? 'من زيارات الصالون' : 'From Salon Visits'}
            </p>
            <p className="font-serif text-2xl text-[#23191C] mt-1 tabular-nums">
              {ptsLabel(summary.salonPoints)}
            </p>
            <p className="text-[11px] text-[#6E6165] mt-0.5">
              {isAr ? 'مكافأة 1.5× للمواعيد المؤكدة' : '1.5× bonus on confirmed visits'}
            </p>
          </div>
          <div className="p-5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#7D6B70]">
              {isAr ? 'النقاط المستبدلة' : 'Points Redeemed'}
            </p>
            <p className="font-serif text-2xl text-[#23191C] mt-1 tabular-nums">
              {ptsLabel(summary.redeemedPoints)}
            </p>
            <p className="text-[11px] text-[#6E6165] mt-0.5">
              {isAr ? 'تحولت إلى قسائم خصم' : 'Converted into checkout discounts'}
            </p>
          </div>
          <div className="p-5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#7D6B70]">
              {isAr ? 'القسائم النشطة' : 'Active Vouchers'}
            </p>
            <p className="font-serif text-2xl text-[#5B1D30] mt-1 tabular-nums">
              {summary.activeVoucherCount}
            </p>
            <p className="text-[11px] text-[#6E6165] mt-0.5">
              {isAr ? 'جاهزة للتطبيق في السلة' : 'Ready to apply in shopping bag'}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Redeem Points for Discounts */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
              {isAr ? 'استبدال النقاط' : 'REDEEM FOR DISCOUNTS'}
            </p>
            <h3 className="font-serif text-2xl text-[#23191C] mt-0.5">
              {isAr ? 'حوّل نقاطك إلى قسائم خصم فورية' : 'Turn Your Points into Checkout Vouchers'}
            </h3>
          </div>
          <p className="text-xs text-[#6E6165] tabular-nums">
            {isAr
              ? `رصيدك الحالي: ${ptsLabel(summary.availablePoints)}`
              : `Available balance: ${ptsLabel(summary.availablePoints)}`}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LOYALTY_REWARD_CATALOG.map((reward) => {
            const canAfford = summary.availablePoints >= reward.pointsCost;
            const missingPts = Math.max(0, reward.pointsCost - summary.availablePoints);
            const unlockPct = Math.min(
              100,
              Math.round((summary.availablePoints / reward.pointsCost) * 100),
            );
            const isConfirming = confirmingRewardId === reward.id;
            const isBusy = redeemingId === reward.id;

            return (
              <div
                key={reward.id}
                className="bg-white border border-[#EADDE0] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B95B6E] tabular-nums">
                        {reward.discountPercent}% {isAr ? 'خصم' : 'OFF'} ·{' '}
                        {isAr ? 'الحد الأدنى' : 'Min.'} {formatEGP(reward.minSpendEgp, locale)}
                      </p>
                      <h4 className="font-serif text-xl text-[#23191C] mt-0.5">
                        {isAr ? reward.titleAr : reward.titleEn}
                      </h4>
                    </div>
                    <span className="text-sm font-bold text-[#5B1D30] tabular-nums shrink-0">
                      {ptsLabel(reward.pointsCost)}
                    </span>
                  </div>

                  <p className="text-xs text-[#55474B] leading-relaxed">
                    {isAr ? reward.descriptionAr : reward.descriptionEn}
                  </p>

                  {!canAfford && (
                    <div className="space-y-1 pt-1">
                      <div className="h-1.5 rounded-full bg-[#F3E7EA] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#B95B6E]"
                          style={{ width: `${unlockPct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-[#7D6B70] tabular-nums">
                        {isAr
                          ? `تحتاج ${missingPts.toLocaleString('en-US')} نقطة إضافية`
                          : `Need ${missingPts.toLocaleString('en-US')} more pts to unlock`}
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#F4EAEB] flex items-center justify-between gap-3">
                  {isConfirming ? (
                    <div className="w-full flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-[#5B1D30] font-medium tabular-nums">
                        {isAr
                          ? `تأكيد خصم ${ptsLabel(reward.pointsCost)}؟`
                          : `Spend ${ptsLabel(reward.pointsCost)}?`}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmingRewardId(null)}
                          className="px-3 py-1.5 rounded-xl border border-[#EADDE0] text-xs font-semibold text-[#55474B] hover:bg-[#FCF5F6] whitespace-nowrap shrink-0"
                        >
                          {isAr ? 'إلغاء' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmRedeem(reward.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          {isBusy
                            ? isAr
                              ? 'جارٍ الاستبدال...'
                              : 'Redeeming...'
                            : isAr
                              ? 'تأكيد الاستبدال'
                              : 'Confirm Redemption'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <span className="text-xs text-[#6E6165]">
                        {canAfford
                          ? isAr
                            ? 'متاح للاستبدال الآن'
                            : 'Eligible to redeem now'
                          : isAr
                            ? 'اكسب نقاطاً من التسوق أو الصالون'
                            : 'Earn via orders or salon bookings'}
                      </span>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => setConfirmingRewardId(reward.id)}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                          canAfford
                            ? 'bg-[#5B1D30] text-white hover:bg-[#3F1120]'
                            : 'bg-[#F5ECEE] text-[#9A8A8E] cursor-not-allowed'
                        }`}
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>
                          {canAfford
                            ? isAr
                              ? `استبدال (${reward.pointsCost} نقطة)`
                              : `Redeem · ${reward.pointsCost} pts`
                            : isAr
                              ? 'نقاط غير كافية'
                              : 'Locked'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. My Redeemed Discount Vouchers */}
      <section className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#FCF9F7] border-b border-[#EADDE0] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-xl text-[#23191C]">
              {isAr ? 'قسائم الخصم الخاصة بي' : 'My Discount Vouchers'}
            </h3>
            <p className="text-xs text-[#6E6165] mt-0.5">
              {isAr
                ? 'طبّق أي قسيمة نشطة بنقرة واحدة في حقيبة التسوق متعددة البائعين.'
                : 'Apply any active voucher in one click at multi-vendor checkout.'}
            </p>
          </div>
          <span className="text-xs font-semibold text-[#5B1D30] tabular-nums">
            {isAr
              ? `${activeRedemptions.length} نشطة · ${usedRedemptions.length} مستخدمة`
              : `${activeRedemptions.length} Active · ${usedRedemptions.length} Used`}
          </span>
        </div>

        {redemptions.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Tag className="w-7 h-7 text-[#B95B6E] mx-auto" />
            <p className="text-sm font-medium text-[#23191C]">
              {isAr ? 'لم تستبدل أي قسائم بعد' : 'No vouchers redeemed yet'}
            </p>
            <p className="text-xs text-[#6E6165] max-w-md mx-auto">
              {isAr
                ? 'اختر أي مكافأة من الأعلى لتحويل نقاطك إلى كود خصم فوري يعمل مع جميع المتاجر.'
                : 'Redeem any reward above to generate a personal checkout code valid across Glowly stores.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F4EAEB]">
            {redemptions.map((voucher) => {
              const isActive = voucher.status === 'active';
              const isCopied = copiedCode === voucher.couponCode;

              return (
                <div
                  key={voucher.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#5B1D30] tracking-wide">
                        {voucher.couponCode}
                      </span>
                      <span className="text-xs text-[#7D6B70]">·</span>
                      <span
                        className={`text-xs font-semibold ${
                          isActive ? 'text-[#2F6F5E]' : 'text-[#7D6B70]'
                        }`}
                      >
                        {isActive
                          ? isAr
                            ? 'نشطة وجاهزة للاستخدام'
                            : 'Active · Ready to apply'
                          : isAr
                            ? `مستخدمة${voucher.usedOrderId ? ` في طلب #${voucher.usedOrderId}` : ''}`
                            : `Used${voucher.usedOrderId ? ` on #${voucher.usedOrderId}` : ''}`}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#23191C]">
                      {isAr ? voucher.titleAr : voucher.titleEn}
                    </p>
                    <p className="text-xs text-[#6E6165] tabular-nums">
                      {voucher.discountPercent}% {isAr ? 'خصم' : 'off'} ·{' '}
                      {isAr ? 'الحد الأدنى' : 'Min spend'} {formatEGP(voucher.minSpendEgp, locale)} ·{' '}
                      {isAr ? 'بتاريخ' : 'Issued'} {voucher.createdAt}
                    </p>
                  </div>

                  {isActive && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopyCode(voucher.couponCode)}
                        className="px-3 py-2 rounded-xl border border-[#EADDE0] text-xs font-semibold text-[#55474B] hover:bg-[#FCF5F6] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5 text-[#2F6F5E]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isCopied
                            ? isAr
                              ? 'تم النسخ'
                              : 'Copied'
                            : isAr
                              ? 'نسخ الكود'
                              : 'Copy Code'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onApplyVoucher(voucher.couponCode)}
                        className="px-3.5 py-2 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <span>{isAr ? 'تطبيق في السلة' : 'Apply to Bag'}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Points Activity Ledger */}
      <section className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#FCF9F7] border-b border-[#EADDE0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl text-[#23191C]">
              {isAr ? 'سجل نشاط النقاط' : 'Points Activity Ledger'}
            </h3>
            <p className="text-xs text-[#6E6165] mt-0.5">
              {isAr
                ? 'تتبع شفاف لجميع النقاط المكتسبة من الطلبات وحجوزات الصالون والاستبدالات.'
                : 'Transparent breakdown of points earned from purchases, salon bookings, and redemptions.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', en: 'All', ar: 'الكل' },
                { id: 'purchase', en: 'Purchases', ar: 'المشتريات' },
                { id: 'salon', en: 'Salon Visits', ar: 'زيارات الصالون' },
                { id: 'redemption', en: 'Redemptions', ar: 'الاستبدالات' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setActivityFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  activityFilter === f.id
                    ? 'bg-[#5B1D30] text-white'
                    : 'bg-white border border-[#EADDE0] text-[#55474B] hover:border-[#B95B6E]'
                }`}
              >
                {isAr ? f.ar : f.en}
              </button>
            ))}
          </div>
        </div>

        {filteredLedger.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#6E6165]">
            {isAr
              ? 'لا توجد حركات نقاط في هذا التصنيف بعد.'
              : 'No points activity in this category yet.'}
          </div>
        ) : (
          <div className="divide-y divide-[#F4EAEB]">
            {filteredLedger.map((entry) => {
              const isDebit = entry.pointsDelta < 0;
              return (
                <div
                  key={entry.id}
                  className="px-6 py-4 flex items-start sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#FCF5F6] border border-[#F0E3E6] flex items-center justify-center text-[#5B1D30] shrink-0 mt-0.5">
                      {entry.type === 'purchase' ? (
                        <ShoppingBag className="w-4 h-4" />
                      ) : entry.type === 'salon' ? (
                        <Scissors className="w-4 h-4" />
                      ) : (
                        <Gift className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#23191C] truncate">
                        {isAr ? entry.titleAr : entry.titleEn}
                      </p>
                      <p className="text-xs text-[#6E6165] mt-0.5">
                        {isAr ? entry.subtitleAr : entry.subtitleEn}
                      </p>
                      <p className="text-[11px] text-[#8C7B80] mt-0.5 tabular-nums flex items-center gap-1.5">
                        <span>{entry.date}</span>
                        {entry.pending && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 text-[#9E6B24] font-medium">
                              <Clock className="w-3 h-3" />
                              {isAr ? 'بانتظار تأكيد الصالون' : 'Pending confirmation'}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="text-end shrink-0 tabular-nums">
                    <p
                      className={`text-sm font-bold ${
                        entry.pending
                          ? 'text-[#9E6B24]'
                          : isDebit
                            ? 'text-[#8F2438]'
                            : 'text-[#2F6F5E]'
                      }`}
                    >
                      {entry.pointsDelta > 0 ? '+' : ''}
                      {entry.pointsDelta.toLocaleString('en-US')} {isAr ? 'نقطة' : 'pts'}
                    </p>
                    <p className="text-[11px] font-mono text-[#8C7B80]">{entry.referenceId}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
