import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  LogIn,
  PackageCheck,
  ShoppingBag,
  Star,
  Trash2,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import type { Product } from '../shared/marketplaceTypes';
import {
  checkProductPurchaseEligibility,
  computeProductRatingSummary,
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

interface ProductReviewsProps {
  product: Product;
}

export function ProductReviews({ product }: ProductReviewsProps) {
  const {
    locale,
    reviews,
    suborders,
    currentUser,
    firebaseUser,
    submitReview,
    deleteReview,
    addToCart,
    setCartOpen,
    signInWithGoogle,
    navigate,
  } = useMarketplace();

  const [rating, setRating] = useState<number>(5);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [comment, setComment] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [starFilter, setStarFilter] = useState<number | 'all'>('all');
  const [sortBy, setSortBy] = useState<ReviewSortOption>('recent');

  const productReviews = useMemo(
    () => reviews.filter((r) => r.targetType === 'product' && r.targetId === product.id),
    [product.id, reviews],
  );

  const summary = useMemo(() => computeProductRatingSummary(productReviews), [productReviews]);

  const visibleReviews = useMemo(
    () => sortAndFilterProductReviews(productReviews, { starFilter, sortBy }),
    [productReviews, sortBy, starFilter],
  );

  const eligibility = useMemo(
    () => checkProductPurchaseEligibility(product.id, currentUser.uid, suborders, reviews),
    [currentUser.uid, product.id, reviews, suborders],
  );

  const activeStarValue = hoveredRating ?? rating;
  const displayRating = summary.totalCount > 0 ? summary.averageRating : product.rating;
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
          : 'Please enter at least 3 characters to share your experience.',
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
      const result = await submitReview('product', product.id, rating, comment, {
        suborderId: eligibility.qualifyingSuborder?.id,
        verifiedPurchase: eligibility.hasPurchased,
        purchasedVariant: eligibility.purchasedVariant,
      });

      if (!result.ok) {
        setFormError(result.error ?? 'Could not submit your review.');
      } else {
        setComment('');
        setRating(5);
        setStarFilter('all');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="product-reviews"
      aria-labelledby="product-reviews-heading"
      className="pt-10 border-t border-[#EADDE0] space-y-8"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#B95B6E]">
            {locale === 'ar' ? 'تقييمات المشترين الموثقين' : 'Verified Buyer Feedback'}
          </p>
          <h2
            id="product-reviews-heading"
            className="font-serif text-2xl sm:text-3xl text-[#23191C]"
          >
            {locale === 'ar' ? 'التقييمات والمراجعات' : 'Ratings & Reviews'}
          </h2>
        </div>

        {productReviews.length > 0 && (
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <label htmlFor="review-sort" className="text-xs font-medium text-[#6E6165] whitespace-nowrap">
              {locale === 'ar' ? 'ترتيب حسب' : 'Sort by'}
            </label>
            <select
              id="review-sort"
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

      {/* Main 12-Column Split: Left Summary + Review Feed | Right Purchase-Gated Composer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (7 cols): Rating Breakdown + Review List */}
        <div className="lg:col-span-7 space-y-8">
          {/* Aggregate Rating & Distribution Strip */}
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
                    ? `بناءً على ${summary.totalCount} تقييم موثق`
                    : `Based on ${summary.totalCount} verified ${summary.totalCount === 1 ? 'review' : 'reviews'}`
                  : locale === 'ar'
                    ? 'لا توجد تقييمات مكتوبة بعد'
                    : 'No written reviews yet'}
              </p>
            </div>

            {/* 5-to-1 Star Interactive Distribution Filter */}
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

              {starFilter !== 'all' && (
                <div className="pt-1 flex items-center justify-between text-xs text-[#6E6165]">
                  <span>
                    {locale === 'ar'
                      ? `عرض تقييمات ${starFilter} نجوم فقط`
                      : `Showing ${starFilter}-star reviews only`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStarFilter('all')}
                    className="font-semibold text-[#5B1D30] hover:underline whitespace-nowrap"
                  >
                    {locale === 'ar' ? 'عرض الكل' : 'Show all ratings'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Editorial Review Feed (Hairline-Divided, No Nested Cards) */}
          {visibleReviews.length === 0 ? (
            <div className="py-10 text-center space-y-2 border-y border-[#EADDE0]">
              <p className="font-serif text-lg text-[#23191C]">
                {starFilter !== 'all'
                  ? locale === 'ar'
                    ? `لا توجد تقييمات بـ ${starFilter} نجوم حتى الآن.`
                    : `No ${starFilter}-star reviews for this product yet.`
                  : locale === 'ar'
                    ? 'كن أول من يشارك تجربته بعد الشراء.'
                    : 'No verified reviews yet for this product.'}
              </p>
              <p className="text-xs text-[#6E6165]">
                {starFilter !== 'all'
                  ? locale === 'ar'
                    ? 'جرّب إزالة الفلتر لعرض جميع التقييمات.'
                    : 'Clear the rating filter to read all verified buyer feedback.'
                  : locale === 'ar'
                    ? 'بعد شراء هذا المنتج يمكنك تقييمه ومشاركة رأيك مع مجتمع جلوولي.'
                    : 'Once you purchase this item, you can share your star rating and honest feedback.'}
              </p>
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
                                {locale === 'ar' ? 'شراء موثق' : 'Verified Purchase'}
                              </span>
                            </>
                          )}
                          {rev.purchasedVariant && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{rev.purchasedVariant}</span>
                            </>
                          )}
                        </div>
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

        {/* Right Column (5 cols): Purchase-Gated Review Composer */}
        <div className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-2xl p-6 sm:p-7 space-y-5">
          {eligibility.eligible ? (
            /* State A: Verified Purchaser — Active Rating & Text Review Form */
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="space-y-1.5">
                <p className="text-xs text-[#2F6F5E] font-medium flex items-center gap-1.5">
                  <PackageCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {locale === 'ar'
                      ? `شراء موثق · طلب ${eligibility.qualifyingSuborder?.id}`
                      : `Verified Purchase · Order #${eligibility.qualifyingSuborder?.id}`}
                    {eligibility.purchasedVariant ? ` · ${eligibility.purchasedVariant}` : ''}
                  </span>
                </p>
                <h3 className="font-serif text-xl text-[#23191C]">
                  {locale === 'ar' ? 'شارك تقييمك للمنتج' : 'Write a Product Review'}
                </h3>
                <p className="text-xs text-[#6E6165] leading-relaxed">
                  {locale === 'ar'
                    ? 'ساعد المتسوقين الآخرين في مصر برأيك الصادق حول القوام والفعالية وجودة التغليف.'
                    : 'Help fellow Glowly shoppers with your honest impression of texture, authenticity, and results.'}
                </p>
              </div>

              {/* Interactive Star Rating Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span id="star-rating-label" className="font-semibold text-[#23191C]">
                    {locale === 'ar' ? 'تقييمك بالنجوم' : 'Your Rating'}
                  </span>
                  <span className="font-medium text-[#5B1D30] tabular-nums">
                    {activeStarValue} / 5 — {RATING_LABELS[activeStarValue]?.[locale]}
                  </span>
                </div>

                <div
                  role="radiogroup"
                  aria-labelledby="star-rating-label"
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

              {/* Review Text Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="product-review-textarea" className="font-semibold text-[#23191C]">
                    {locale === 'ar' ? 'تقييمك المكتوب' : 'Your Review'}
                  </label>
                  <span
                    className={`tabular-nums ${
                      trimmedLength > MAX_COMMENT_LENGTH ? 'text-[#A3293E] font-semibold' : 'text-[#8C6D76]'
                    }`}
                  >
                    {comment.length} / {MAX_COMMENT_LENGTH}
                  </span>
                </div>

                <textarea
                  id="product-review-textarea"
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
                      ? 'صف تجربتك مع المنتج: الملمس، الرائحة، التغليف، والنتائج بعد الاستخدام...'
                      : 'Describe texture, scent, authenticity, and how it performed in your routine...'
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
                    ? 'نشر التقييم الموثق'
                    : 'Publish Verified Review'}
              </button>
            </form>
          ) : eligibility.existingReview ? (
            /* State B: Current User Already Reviewed This Product */
            <div className="space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#2F6F5E] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {locale === 'ar' ? 'تم نشر تقييمك الموثق' : 'Your Verified Review Is Live'}
                  </span>
                </p>
                <h3 className="font-serif text-xl text-[#23191C]">
                  {locale === 'ar' ? 'شكراً لمشاركة تجربتك' : 'Thank you for reviewing'}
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
                <p className="text-sm text-[#43373A] leading-relaxed">
                  {eligibility.existingReview.comment}
                </p>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-[#6E6165]">
                  {locale === 'ar'
                    ? 'تريد تعديل رأيك؟ يمكنك حذف تقييمك وكتابة تقييم جديد.'
                    : 'Need to update your thoughts? Remove this review to write a fresh one.'}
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
            /* State C: Not Yet Purchased — Verified Purchase Gate */
            <div className="space-y-4">
              <div className="w-10 h-10 rounded-xl bg-[#FCF5F6] border border-[#EADDE0] flex items-center justify-center text-[#5B1D30]">
                <Lock className="w-4 h-4" />
              </div>

              <div className="space-y-1.5">
                <h3 className="font-serif text-xl text-[#23191C]">
                  {locale === 'ar'
                    ? 'التقييم متاح للمشترين الموثقين فقط'
                    : 'Verified Purchasers Only'}
                </h3>
                <p className="text-sm text-[#55474B] leading-relaxed">
                  {locale === 'ar'
                    ? 'لضمان مصداقية التقييمات على جلوولي، يمكن فقط للعملاء الذين اشتروا هذا المنتج ترك تقييم بالنجوم ومراجعة مكتوبة.'
                    : 'To keep every beauty and pharmacy rating trustworthy, only customers who have purchased this product on Glowly can leave a star rating and review.'}
                </p>
              </div>

              <div className="pt-2 space-y-2.5">
                {product.stock > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(product.id, 1, product.variants[0]?.label);
                      setCartOpen(true);
                    }}
                    className="w-full py-3 px-4 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      {locale === 'ar' ? 'أضف إلى الحقيبة للشراء' : 'Add to Bag to Purchase'}
                    </span>
                  </button>
                )}

                {!firebaseUser ? (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#EADDE0] text-[#5B1D30] text-xs font-semibold hover:bg-[#FCF5F6] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>
                      {locale === 'ar'
                        ? 'اشتريته مسبقاً؟ سجّل الدخول بجوجل'
                        : 'Already bought this? Sign in with Google'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'account', tab: 'orders' })}
                    className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#EADDE0] text-[#55474B] text-xs font-semibold hover:bg-[#FCF5F6] transition-colors whitespace-nowrap"
                  >
                    {locale === 'ar' ? 'عرض طلباتي السابقة' : 'View My Purchased Orders'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
