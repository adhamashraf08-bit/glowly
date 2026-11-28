import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MessageSquare, Scissors, Star, Trash2 } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import type { Salon } from '../shared/marketplaceTypes';
import {
  checkSalonReviewEligibility,
  computeSalonRatingSummary,
  getSalonReviews,
  sortAndFilterProductReviews,
  type ReviewSortOption,
} from '../utils/marketplaceLogic';

const RATING_LABELS: Record<number, { en: string; ar: string }> = {
  1: { en: 'Poor', ar: 'ضعيف' },
  2: { en: 'Fair', ar: 'مقبول' },
  3: { en: 'Good', ar: 'جيد' },
  4: { en: 'Very Good', ar: 'جيد جداً' },
  5: { en: 'Exceptional', ar: 'ممتاز' },
};

const MAX_COMMENT_LENGTH = 800;
const MIN_COMMENT_LENGTH = 3;

interface SalonReviewsSectionProps {
  salon: Salon;
}

export function SalonReviewsSection({ salon }: SalonReviewsSectionProps) {
  const {
    locale,
    reviews,
    salonBookings,
    currentUser,
    submitReview,
    deleteReview,
  } = useMarketplace();

  const salonReviews = useMemo(
    () => getSalonReviews(reviews, salon.id),
    [reviews, salon.id],
  );

  const summary = useMemo(
    () => computeSalonRatingSummary(reviews, salon.id),
    [reviews, salon.id],
  );

  const eligibility = useMemo(
    () => checkSalonReviewEligibility(salon.id, currentUser.uid, salonBookings, reviews),
    [currentUser.uid, reviews, salon.id, salonBookings],
  );

  const [starFilter, setStarFilter] = useState<number | 'all'>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<ReviewSortOption>('recent');

  const [rating, setRating] = useState<number>(5);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [selectedServiceName, setSelectedServiceName] = useState<string>(
    eligibility.visitedServiceName ?? '',
  );
  const [comment, setComment] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    setStarFilter('all');
    setServiceFilter('all');
    setSelectedServiceName(eligibility.visitedServiceName ?? '');
    setFormError(null);
  }, [salon.id, eligibility.visitedServiceName]);

  const reviewedServices = useMemo(() => {
    const names = new Set<string>();
    for (const r of salonReviews) {
      if (r.serviceName) names.add(r.serviceName);
    }
    return Array.from(names);
  }, [salonReviews]);

  const visibleReviews = useMemo(() => {
    const base = sortAndFilterProductReviews(salonReviews, { starFilter, sortBy });
    if (serviceFilter === 'all') return base;
    return base.filter((r) => r.serviceName === serviceFilter);
  }, [salonReviews, serviceFilter, sortBy, starFilter]);

  const activeStarValue = hoveredRating ?? rating;
  const displayRating = summary.totalCount > 0 ? summary.averageRating : salon.rating;
  const trimmedLength = comment.trim().length;

  const handleStarKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, starValue: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      setRating(Math.min(5, starValue + 1));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      setRating(Math.max(1, starValue - 1));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (trimmedLength < MIN_COMMENT_LENGTH) {
      setFormError(
        locale === 'ar'
          ? 'يرجى كتابة تقييم لا يقل عن 3 أحرف لمشاركة تجربتك.'
          : 'Please write at least 3 characters to share your salon experience.',
      );
      return;
    }

    if (trimmedLength > MAX_COMMENT_LENGTH) {
      setFormError(
        locale === 'ar'
          ? 'الحد الأقصى للتقييم هو 800 حرف.'
          : 'Reviews must be 800 characters or fewer.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitReview('salon', salon.id, rating, comment, {
        verifiedPurchase: eligibility.verifiedVisit,
        serviceName: selectedServiceName || undefined,
      });

      if (!result.ok) {
        setFormError(result.error ?? 'Could not publish your review.');
      } else {
        setComment('');
        setRating(5);
        setStarFilter('all');
        setServiceFilter('all');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="salon-reviews"
      aria-labelledby="salon-reviews-heading"
      className="pt-10 border-t border-[#EADDE0] space-y-8 scroll-mt-24"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#B95B6E]">
            {locale === 'ar' ? 'آراء وتقييمات العميلات' : 'CLIENT FEEDBACK'}
          </p>
          <h2
            id="salon-reviews-heading"
            className="font-serif text-2xl sm:text-3xl text-[#23191C]"
          >
            {locale === 'ar' ? 'تقييمات ومراجعات الصالون' : 'Salon Ratings & Reviews'}
          </h2>
          <p className="text-xs text-[#6E6165]">
            {locale === 'ar'
              ? `متوسط التقييمات المحسوب مباشرة من تجارب العميلات في ${salon.nameAr}.`
              : `Average star rating computed live from customer reviews at ${salon.nameEn}.`}
          </p>
        </div>

        {salonReviews.length > 0 && (
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <label
              htmlFor="salon-review-sort"
              className="text-xs font-medium text-[#6E6165] whitespace-nowrap"
            >
              {locale === 'ar' ? 'ترتيب حسب' : 'Sort by'}
            </label>
            <select
              id="salon-review-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ReviewSortOption)}
              className="px-3.5 py-2 text-xs font-medium bg-white border border-[#EADDE0] rounded-xl text-[#23191C] focus:outline-none focus:border-[#5B1D30]"
            >
              <option value="recent">{locale === 'ar' ? 'الأحدث' : 'Most Recent'}</option>
              <option value="highest">{locale === 'ar' ? 'الأعلى تقييماً' : 'Highest Rated'}</option>
              <option value="lowest">{locale === 'ar' ? 'الأقل تقييماً' : 'Lowest Rated'}</option>
            </select>
          </div>
        )}
      </div>

      {/* Main 12-Column Split: Left Rating Breakdown + Specific Reviews | Right Review Composer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Aggregate Average Star Rating & Distribution */}
          <div className="bg-white border border-[#EADDE0] rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
            <div className="sm:col-span-4 space-y-2 sm:border-e sm:border-[#F2E6E9] sm:pe-6">
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="font-serif text-5xl font-medium text-[#23191C]">
                  {displayRating > 0 ? displayRating.toFixed(1) : '—'}
                </span>
                <span className="text-xs text-[#7D6B70]">/ 5.0</span>
              </div>

              <div
                className="flex items-center gap-1"
                aria-label={`${displayRating.toFixed(1)} out of 5 stars`}
              >
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-4 h-4 ${
                      s <= Math.round(displayRating)
                        ? 'fill-[#C98A5B] text-[#C98A5B]'
                        : 'text-[#E3D3D7]'
                    }`}
                  />
                ))}
              </div>

              <p className="text-xs text-[#6E6165] tabular-nums">
                {summary.totalCount > 0
                  ? locale === 'ar'
                    ? `بناءً على ${summary.totalCount} تقييم من العميلات`
                    : `Based on ${summary.totalCount} customer ${summary.totalCount === 1 ? 'review' : 'reviews'}`
                  : locale === 'ar'
                    ? 'لا توجد تقييمات مكتوبة بعد'
                    : 'No written reviews yet'}
              </p>
            </div>

            {/* Interactive 5-to-1 Star Distribution Filter */}
            <div className="sm:col-span-8 space-y-2">
              {summary.breakdown.map((row) => {
                const isActive = starFilter === row.stars;
                return (
                  <button
                    key={row.stars}
                    type="button"
                    onClick={() => setStarFilter((prev) => (prev === row.stars ? 'all' : row.stars))}
                    aria-pressed={isActive}
                    className={`w-full flex items-center gap-3 px-2 py-1 rounded-lg text-xs transition-colors ${
                      isActive
                        ? 'bg-[#FCF5F6] text-[#5B1D30] font-semibold'
                        : 'hover:bg-[#FCF9F7] text-[#55474B]'
                    }`}
                  >
                    <span className="w-12 text-start tabular-nums whitespace-nowrap shrink-0">
                      {row.stars} {locale === 'ar' ? 'نجوم' : row.stars === 1 ? 'star' : 'stars'}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-[#F4EAEB] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#5B1D30] transition-all duration-300"
                        style={{ width: `${row.percent}%` }}
                      />
                    </div>
                    <span className="w-8 text-end tabular-nums text-[#7D6B70] shrink-0">
                      {row.count}
                    </span>
                  </button>
                );
              })}

              {(starFilter !== 'all' || serviceFilter !== 'all') && (
                <div className="pt-1 flex items-center justify-between text-xs text-[#6E6165]">
                  <span>
                    {locale === 'ar'
                      ? 'تم تفعيل فلتر التقييمات'
                      : 'Filtered salon feedback active'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStarFilter('all');
                      setServiceFilter('all');
                    }}
                    className="font-semibold text-[#5B1D30] hover:underline whitespace-nowrap"
                  >
                    {locale === 'ar' ? 'عرض جميع التقييمات' : 'Show all reviews'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Filter by Reviewed Service */}
          {reviewedServices.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setServiceFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  serviceFilter === 'all'
                    ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                    : 'bg-white text-[#55474B] border-[#EADDE0] hover:border-[#B95B6E]'
                }`}
              >
                {locale === 'ar' ? 'جميع الخدمات' : 'All Treatments'}
              </button>
              {reviewedServices.map((srvName) => (
                <button
                  key={srvName}
                  type="button"
                  onClick={() =>
                    setServiceFilter((prev) => (prev === srvName ? 'all' : srvName))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors max-w-[260px] truncate ${
                    serviceFilter === srvName
                      ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                      : 'bg-white text-[#55474B] border-[#EADDE0] hover:border-[#B95B6E]'
                  }`}
                >
                  {srvName}
                </button>
              ))}
            </div>
          )}

          {/* Hairline-Divided Salon Review List */}
          {visibleReviews.length === 0 ? (
            <div className="py-10 text-center space-y-2 border-y border-[#EADDE0]">
              <MessageSquare className="w-6 h-6 text-[#B95B6E] mx-auto" />
              <p className="font-serif text-lg text-[#23191C]">
                {starFilter !== 'all' || serviceFilter !== 'all'
                  ? locale === 'ar'
                    ? 'لا توجد تقييمات مطابقة لهذا الفلتر.'
                    : 'No reviews match this filter yet.'
                  : locale === 'ar'
                    ? 'لا توجد تقييمات لهذا الصالون حتى الآن.'
                    : 'No customer reviews for this salon yet.'}
              </p>
              {(starFilter !== 'all' || serviceFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setStarFilter('all');
                    setServiceFilter('all');
                  }}
                  className="text-xs font-semibold text-[#5B1D30] hover:underline"
                >
                  {locale === 'ar' ? 'إزالة الفلتر' : 'Clear filters'}
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[#EADDE0] border-y border-[#EADDE0]">
              {visibleReviews.map((rev) => {
                const canDelete =
                  rev.authorUid === currentUser.uid || currentUser.role === 'admin';
                return (
                  <article key={rev.id} className="py-6 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div
                            className="flex items-center gap-0.5"
                            aria-label={`${rev.rating} out of 5 stars`}
                          >
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-3.5 h-3.5 ${
                                  s <= rev.rating
                                    ? 'fill-[#C98A5B] text-[#C98A5B]'
                                    : 'text-[#E3D3D7]'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-xs font-semibold text-[#23191C] tabular-nums">
                            {rev.rating.toFixed(1)}
                          </span>
                          <span className="text-xs text-[#8C6D76]">
                            {RATING_LABELS[Math.round(rev.rating)]?.[locale] ?? ''}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6E6165]">
                          <span className="font-semibold text-[#23191C]">{rev.authorName}</span>
                          <span aria-hidden="true">·</span>
                          <time dateTime={rev.createdAt} className="tabular-nums">
                            {rev.createdAt}
                          </time>
                          {rev.verifiedPurchase && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#2F6F5E] font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {locale === 'ar' ? 'زيارة موثقة' : 'Verified Visit'}
                              </span>
                            </>
                          )}
                        </div>

                        {rev.serviceName && (
                          <p className="text-xs text-[#5B1D30] font-medium flex items-center gap-1.5 pt-0.5">
                            <Scissors className="w-3 h-3 text-[#B95B6E] shrink-0" />
                            <span>{rev.serviceName}</span>
                          </p>
                        )}
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void deleteReview(rev.id)}
                          aria-label={
                            locale === 'ar' ? 'حذف تقييمي' : `Delete review by ${rev.authorName}`
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#8F2438] hover:underline py-1 px-2 rounded-lg focus-visible:outline-2 focus-visible:outline-[#5B1D30]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{locale === 'ar' ? 'حذف' : 'Remove'}</span>
                        </button>
                      )}
                    </div>

                    <p className="text-sm text-[#3A2E31] leading-relaxed max-w-prose">
                      {rev.comment}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column (5 cols): Customer Salon Review Composer */}
        <div className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-2xl p-6 sm:p-7 space-y-5">
          {eligibility.existingReview ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#2F6F5E] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {locale === 'ar' ? 'تم نشر تقييمك للصالون' : 'Your Salon Review Is Live'}
                  </span>
                </p>
                <h3 className="font-serif text-xl text-[#23191C]">
                  {locale === 'ar' ? 'شكراً لمشاركة تجربتك' : 'Thank you for sharing your visit'}
                </h3>
              </div>

              <div className="p-4 rounded-xl bg-[#FCF9F7] border border-[#F0E3E6] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          s <= eligibility.existingReview!.rating
                            ? 'fill-[#C98A5B] text-[#C98A5B]'
                            : 'text-[#E3D3D7]'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[#8C6D76] tabular-nums">
                    {eligibility.existingReview.createdAt}
                  </span>
                </div>
                {eligibility.existingReview.serviceName && (
                  <p className="text-xs font-medium text-[#5B1D30]">
                    {eligibility.existingReview.serviceName}
                  </p>
                )}
                <p className="text-sm text-[#43373A] leading-relaxed">
                  {eligibility.existingReview.comment}
                </p>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-[#6E6165]">
                  {locale === 'ar'
                    ? 'يمكنك حذف تقييمك الحالي لإضافة تقييم محدّث.'
                    : 'Want to update your rating? Remove this review to write a new one.'}
                </span>
                <button
                  type="button"
                  onClick={() => void deleteReview(eligibility.existingReview!.id)}
                  className="text-[#8F2438] font-semibold hover:underline whitespace-nowrap shrink-0 ms-3"
                >
                  {locale === 'ar' ? 'حذف التقييم' : 'Remove Review'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="space-y-1.5">
                {eligibility.verifiedVisit && (
                  <p className="text-xs text-[#2F6F5E] font-medium flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {locale === 'ar'
                        ? `زيارة موثقة · حجز #${eligibility.qualifyingBooking?.id}`
                        : `Verified Visit · Booking #${eligibility.qualifyingBooking?.id}`}
                    </span>
                  </p>
                )}
                <h3 className="font-serif text-xl text-[#23191C]">
                  {locale === 'ar' ? 'شاركي تقييمك لهذا الصالون' : 'Share Your Salon Experience'}
                </h3>
                <p className="text-xs text-[#6E6165] leading-relaxed">
                  {locale === 'ar'
                    ? 'تقييمك يساعد العميلات الأخريات على اختيار الصالون والأخصائية المناسبة ويُحدّث متوسط التقييم فوراً.'
                    : 'Your rating updates this salon’s live score and helps Glowly clients choose the right atelier and specialist.'}
                </p>
              </div>

              {/* Interactive Star Rating Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span id="salon-star-rating-label" className="font-semibold text-[#23191C]">
                    {locale === 'ar' ? 'تقييمك بالنجوم' : 'Your Rating'}
                  </span>
                  <span className="font-medium text-[#5B1D30] tabular-nums">
                    {activeStarValue} / 5 — {RATING_LABELS[activeStarValue]?.[locale]}
                  </span>
                </div>

                <div
                  role="radiogroup"
                  aria-labelledby="salon-star-rating-label"
                  className="flex items-center gap-1"
                  onMouseLeave={() => setHoveredRating(null)}
                >
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const filled = starValue <= activeStarValue;
                    const selected = starValue === rating;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'} — ${RATING_LABELS[starValue].en}`}
                        onClick={() => setRating(starValue)}
                        onMouseEnter={() => setHoveredRating(starValue)}
                        onKeyDown={(e) => handleStarKeyDown(e, starValue)}
                        className="w-11 h-11 rounded-xl flex items-center justify-center transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B1D30]"
                      >
                        <Star
                          className={`w-7 h-7 transition-colors duration-150 ${
                            filled
                              ? 'fill-[#C98A5B] text-[#C98A5B]'
                              : 'text-[#DFCFD3] hover:text-[#C98A5B]/70'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Treatment Selector */}
              <div className="space-y-1.5">
                <label
                  htmlFor="salon-review-service"
                  className="block text-xs font-semibold text-[#23191C]"
                >
                  {locale === 'ar' ? 'الخدمة التي جربتها (اختياري)' : 'Treatment Experienced (Optional)'}
                </label>
                <select
                  id="salon-review-service"
                  value={selectedServiceName}
                  onChange={(e) => setSelectedServiceName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C] focus:outline-none focus:border-[#5B1D30]"
                >
                  <option value="">
                    {locale === 'ar' ? 'تقييم عام للصالون' : 'General Salon Experience'}
                  </option>
                  {salon.services.map((srv) => (
                    <option key={srv.id} value={srv.nameEn}>
                      {locale === 'ar' ? srv.nameAr : srv.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              {/* Written Feedback Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="salon-review-textarea" className="font-semibold text-[#23191C]">
                    {locale === 'ar' ? 'تقييمك المكتوب' : 'Your Review'}
                  </label>
                  <span
                    className={`tabular-nums ${
                      trimmedLength > MAX_COMMENT_LENGTH
                        ? 'text-[#A3293E] font-semibold'
                        : 'text-[#8C6D76]'
                    }`}
                  >
                    {comment.length} / {MAX_COMMENT_LENGTH}
                  </span>
                </div>

                <textarea
                  id="salon-review-textarea"
                  rows={4}
                  required
                  minLength={MIN_COMMENT_LENGTH}
                  maxLength={MAX_COMMENT_LENGTH}
                  value={comment}
                  onChange={(e) => {
                    setComment(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={
                    locale === 'ar'
                      ? 'شاركي رأيك في نظافة المكان، مهارة الأخصائية، الالتزام بالمواعيد، ونتيجة الجلسة...'
                      : 'Describe the atelier ambiance, hygiene, specialist skill, punctuality, and final results...'
                  }
                  className="w-full px-3.5 py-3 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C] placeholder:text-[#9A8A8E] focus:outline-none focus:border-[#5B1D30] resize-y"
                />

                {formError && (
                  <p role="alert" className="text-xs font-medium text-[#A3293E]">
                    {formError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || trimmedLength < MIN_COMMENT_LENGTH}
                className="w-full py-3 px-5 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {submitting
                  ? locale === 'ar'
                    ? 'جاري نشر التقييم...'
                    : 'Publishing Review...'
                  : locale === 'ar'
                    ? 'نشر تقييم الصالون'
                    : 'Publish Salon Review'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
