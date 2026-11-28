import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_SELLER_UIDS,
  SEED_COMMISSION_RULES,
  SEED_COUPONS,
  SEED_ORDERS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
  SEED_SALON_BOOKINGS,
  SEED_SALONS,
  SEED_STORES,
  SEED_SUBORDERS,
} from '../shared/marketplaceSeed.ts';
import {
  BEAUTY_BOX_TIERS,
  buildBeautyQuizRecommendation,
  buildBookingCalendarIcs,
  buildPersonalizedBeautyBox,
  calculateOrderPoints,
  calculateSalonBookingPoints,
  checkProductPurchaseEligibility,
  checkSalonReviewEligibility,
  computeCustomerLoyaltySummary,
  computeNextBeautyBoxDispatchDate,
  computeProductRatingSummary,
  computeSalonBookingTotal,
  computeSalonRatingSummary,
  computeSalonsBounds,
  computeStoreAnalytics,
  filterAndSortSalonBookings,
  filterAndSortSalonServices,
  filterSalons,
  formatDuration,
  formatEGP,
  getBookingCountdown,
  getExpiryStatus,
  getSalonDirectionsUrl,
  getSalonMenuStats,
  getSalonReviews,
  getUpcomingSalonReminders,
  groupCartByVendor,
  isSalonSlotBooked,
  LOYALTY_REWARD_CATALOG,
  moveRoutineItemSlot,
  organizeUserRoutine,
  parseProductsCsv,
  parseSalonAppointmentDateTime,
  reorderRoutineItem,
  resolveCommissionRate,
  resolveLoyaltyTier,
  resolveVirtualTryOnConfig,
  slugifyStoreName,
  sortAndFilterProductReviews,
  summarizeSalonBookings,
  validateProductCompliance,
} from './marketplaceLogic.ts';

describe('Glowly Multi-Vendor Marketplace Domain Logic', () => {
  it('formats EGP amounts cleanly for EN and AR locales', () => {
    assert.equal(formatEGP(1450, 'en'), 'EGP 1,450');
    assert.equal(formatEGP(1450, 'ar'), '1,450 ج.م');
  });

  it('slugifies store names into valid URL slugs', () => {
    assert.equal(slugifyStoreName('Al-Shifa Care Pharmacy!'), 'al-shifa-care-pharmacy');
    assert.equal(slugifyStoreName('  Nour   Beauty Cairo  '), 'nour-beauty-cairo');
  });

  it('resolves commission rules by strict priority: promotional -> seller -> category -> default', () => {
    // Nile Botanicals has an active promotional rule (6%)
    const promoRes = resolveCommissionRate(SEED_COMMISSION_RULES, 'store-nile-botanicals', 'Haircare');
    assert.equal(promoRes.ratePercent, 6);
    assert.equal(promoRes.scope, 'promotional');

    // Al-Shifa Care Pharmacy has a seller-specific rule (8.5%)
    const sellerRes = resolveCommissionRate(SEED_COMMISSION_RULES, 'store-al-shifa-pharmacy', 'Dermocosmetics');
    assert.equal(sellerRes.ratePercent, 8.5);
    assert.equal(sellerRes.scope, 'seller');

    // Maison de Beauté Fragrance uses category rule (14%)
    const catRes = resolveCommissionRate(SEED_COMMISSION_RULES, 'store-maison-beaute', 'Fragrance');
    assert.equal(catRes.ratePercent, 14);
    assert.equal(catRes.scope, 'category');

    // Nour Beauty Skincare falls back to default (12%)
    const defRes = resolveCommissionRate(SEED_COMMISSION_RULES, 'store-nour-beauty', 'Skincare');
    assert.equal(defRes.ratePercent, 12);
    assert.equal(defRes.scope, 'default');
  });

  it('groups multi-vendor cart items by store with separate delivery fees, commissions, and net seller amounts', () => {
    const cart = [
      { productId: 'prod-nb-niacinamide', storeId: 'store-nour-beauty', quantity: 1 }, // EGP 620, delivery 55
      { productId: 'prod-shifa-dermo-balm', storeId: 'store-al-shifa-pharmacy', quantity: 1 }, // EGP 795, delivery 40
    ];

    const summary = groupCartByVendor(
      cart,
      SEED_PRODUCTS,
      SEED_STORES,
      SEED_COMMISSION_RULES,
      SEED_COUPONS,
      'GLOW15',
    );

    assert.equal(summary.groups.length, 2);
    assert.equal(summary.subtotalEgp, 1415);
    assert.equal(summary.totalDeliveryFeeEgp, 95);
    assert.equal(summary.appliedCoupon?.code, 'GLOW15');
    assert.equal(summary.discountEgp, 93 + 119);
    assert.equal(summary.grandTotalEgp, 1415 - (93 + 119) + 95);

    const pharmacyGroup = summary.groups.find((g) => g.store.id === 'store-al-shifa-pharmacy')!;
    assert.equal(pharmacyGroup.commissionRatePercent, 8.5);
    assert.equal(pharmacyGroup.deliveryFeeEgp, 40);
    assert.equal(pharmacyGroup.commissionEgp + pharmacyGroup.netSellerAmountEgp, pharmacyGroup.subtotalEgp - pharmacyGroup.discountEgp);
  });

  it('strictly blocks prescription-only medications and unverified pharmacy listings', () => {
    const verifiedPharmacy = SEED_STORES.find((s) => s.id === 'store-al-shifa-pharmacy')!;
    const beautyStore = SEED_STORES.find((s) => s.id === 'store-nour-beauty')!;

    // Prescription flag blocked even for verified pharmacy
    const rxCheck = validateProductCompliance({
      department: 'pharmacy',
      regulatoryClass: 'OTC Permitted',
      prescriptionRequired: true,
      store: verifiedPharmacy,
      nameEn: 'Prescription Cream',
    });
    assert.equal(rxCheck.allowed, false);

    // Keyword screening blocks antibiotics even if flag false
    const antibioticCheck = validateProductCompliance({
      department: 'pharmacy',
      regulatoryClass: 'OTC Permitted',
      prescriptionRequired: false,
      store: verifiedPharmacy,
      nameEn: 'Amoxicillin 500mg Capsules',
    });
    assert.equal(antibioticCheck.allowed, false);

    // Non-pharmacy beauty store cannot list in pharmacy department
    const nonPharmaCheck = validateProductCompliance({
      department: 'pharmacy',
      regulatoryClass: 'Dermocosmetic',
      prescriptionRequired: false,
      store: beautyStore,
      nameEn: 'Soothing Balm',
    });
    assert.equal(nonPharmaCheck.allowed, false);

    // Unverified pharmacy blocked from pharmacy listings
    const unverifiedCheck = validateProductCompliance({
      department: 'pharmacy',
      regulatoryClass: 'Vitamins & Wellness',
      prescriptionRequired: false,
      store: { ...verifiedPharmacy, pharmacyVerificationStatus: 'pending' },
      nameEn: 'Daily Vitamin D3',
    });
    assert.equal(unverifiedCheck.allowed, false);

    // Verified pharmacy listing permitted OTC item passes
    const validCheck = validateProductCompliance({
      department: 'pharmacy',
      regulatoryClass: 'Vitamins & Wellness',
      prescriptionRequired: false,
      store: verifiedPharmacy,
      nameEn: 'Daily Vitamin D3 1000 IU',
    });
    assert.equal(validCheck.allowed, true);
  });

  it('parses bulk CSV product imports and rejects non-compliant rows', () => {
    const verifiedPharmacy = SEED_STORES.find((s) => s.id === 'store-al-shifa-pharmacy')!;
    const csv = [
      'nameEn,nameAr,brand,category,priceEgp,sku,stock,expiryDate,batchNumber,prescriptionRequired',
      'Magnesium Glycinate 400mg,مغنيسيوم جليسينات,VitaPure,Vitamins & Wellness,520,VP-MG-01,40,2027-10-01,B-901,false',
      'Amoxicillin 500mg,أموكسيسيلين,RxLab,OTC Permitted,120,RX-01,10,2027-05-01,B-902,true',
    ].join('\n');

    const { valid, invalid } = parseProductsCsv(csv, verifiedPharmacy);
    assert.equal(valid.length, 1);
    assert.equal(valid[0].sku, 'VP-MG-01');
    assert.equal(invalid.length, 1);
    assert.match(invalid[0].error ?? '', /Prescription-only/);
  });

  it('computes isolated store analytics and expiry status thresholds', () => {
    const analytics = computeStoreAnalytics('store-al-shifa-pharmacy', SEED_SUBORDERS);
    assert.equal(analytics.totalSuborders, 1);
    assert.equal(analytics.completedCount, 1);
    assert.equal(analytics.netEarningsEgp, 619);

    assert.equal(getExpiryStatus('2026-12-28', '2026-11-27'), 'expiring_soon');
    assert.equal(getExpiryStatus('2026-10-01', '2026-11-27'), 'expired');
    assert.equal(getExpiryStatus('2028-04-30', '2026-11-27'), 'ok');
  });

  it('enforces verified-purchase review eligibility and prevents duplicate or cancelled-order reviews', () => {
    const salmaUid = DEMO_SELLER_UIDS.customerDemo;

    // Salma purchased prod-shifa-dermo-balm in Delivered suborder SUB-4108-B
    const eligibleRes = checkProductPurchaseEligibility(
      'prod-shifa-dermo-balm',
      salmaUid,
      SEED_SUBORDERS,
      SEED_REVIEWS,
    );
    assert.equal(eligibleRes.hasPurchased, true);
    assert.equal(eligibleRes.eligible, true);
    assert.equal(eligibleRes.qualifyingSuborder?.id, 'SUB-4108-B');
    assert.equal(eligibleRes.purchasedVariant, '40 ml Tube');

    // Salma has NOT purchased prod-mb-velvet-lip
    const unpurchasedRes = checkProductPurchaseEligibility(
      'prod-mb-velvet-lip',
      salmaUid,
      SEED_SUBORDERS,
      SEED_REVIEWS,
    );
    assert.equal(unpurchasedRes.hasPurchased, false);
    assert.equal(unpurchasedRes.eligible, false);

    // Cancelled suborders do NOT grant purchase eligibility
    const cancelledSubs = SEED_SUBORDERS.map((s) =>
      s.id === 'SUB-4108-B' ? { ...s, status: 'Cancelled' as const } : s,
    );
    const cancelledRes = checkProductPurchaseEligibility(
      'prod-shifa-dermo-balm',
      salmaUid,
      cancelledSubs,
      SEED_REVIEWS,
    );
    assert.equal(cancelledRes.hasPurchased, false);
    assert.equal(cancelledRes.eligible, false);

    // Once Salma has already reviewed the product, eligible becomes false while existingReview is returned
    const withSalmaReview = [
      ...SEED_REVIEWS,
      {
        id: 'rev-salma-1',
        authorUid: salmaUid,
        authorName: 'Salma El-Sherif',
        targetType: 'product' as const,
        targetId: 'prod-shifa-dermo-balm',
        rating: 5,
        comment: 'Really helped calm my dry patches.',
        suborderId: 'SUB-4108-B',
        verifiedPurchase: true,
        createdAt: '2026-11-26',
      },
    ];
    const duplicateRes = checkProductPurchaseEligibility(
      'prod-shifa-dermo-balm',
      salmaUid,
      SEED_SUBORDERS,
      withSalmaReview,
    );
    assert.equal(duplicateRes.hasPurchased, true);
    assert.equal(duplicateRes.eligible, false);
    assert.equal(duplicateRes.existingReview?.id, 'rev-salma-1');
  });

  it('computes rating summary breakdown and sorts/filters product reviews accurately', () => {
    const niacinamideReviews = SEED_REVIEWS.filter(
      (r) => r.targetType === 'product' && r.targetId === 'prod-nb-niacinamide',
    );
    const summary = computeProductRatingSummary(niacinamideReviews);
    assert.equal(summary.totalCount, 2);
    assert.equal(summary.averageRating, 4.5);
    assert.equal(summary.breakdown.find((b) => b.stars === 5)?.count, 1);
    assert.equal(summary.breakdown.find((b) => b.stars === 4)?.percent, 50);

    const onlyFive = sortAndFilterProductReviews(niacinamideReviews, {
      starFilter: 5,
      sortBy: 'recent',
    });
    assert.equal(onlyFive.length, 1);
    assert.equal(onlyFive[0].rating, 5);

    const lowestFirst = sortAndFilterProductReviews(niacinamideReviews, {
      starFilter: 'all',
      sortBy: 'lowest',
    });
    assert.equal(lowestFirst[0].rating, 4);
  });

  it('filters partner salons, detects booked time slots, and computes home-service pricing', () => {
    const homeHairSalons = filterSalons(SEED_SALONS, {
      specialty: 'Hair',
      homeServiceOnly: true,
    });
    assert.equal(homeHairSalons.length, 2);

    const gizaSalons = filterSalons(SEED_SALONS, { governorate: 'Giza' });
    assert.equal(gizaSalons.length, 1);
    assert.equal(gizaSalons[0].id, 'salon-zayed-bridal');

    // Seeded booking occupies 02:30 PM on 2026-12-03 at salon-maison-zamalek
    assert.equal(
      isSalonSlotBooked(SEED_SALON_BOOKINGS, 'salon-maison-zamalek', '2026-12-03', '02:30 PM'),
      true,
    );
    assert.equal(
      isSalonSlotBooked(SEED_SALON_BOOKINGS, 'salon-maison-zamalek', '2026-12-03', '04:00 PM'),
      false,
    );

    assert.equal(computeSalonBookingTotal(650, 'In-Salon', 250), 650);
    assert.equal(computeSalonBookingTotal(650, 'Home Service', 250), 900);
  });

  it('formats treatment durations and filters/sorts a salon service menu accurately', () => {
    assert.equal(formatDuration(45, 'en'), '45 mins');
    assert.equal(formatDuration(60, 'en'), '1 hr');
    assert.equal(formatDuration(75, 'en'), '1 hr 15 mins');
    assert.equal(formatDuration(150, 'en'), '2 hrs 30 mins');
    assert.equal(formatDuration(60, 'ar'), '1 ساعة');

    const maison = SEED_SALONS.find((s) => s.id === 'salon-maison-zamalek')!;
    const stats = getSalonMenuStats(maison);
    assert.equal(stats.serviceCount, 6);
    assert.equal(stats.minPriceEgp, 420);
    assert.equal(stats.maxPriceEgp, 3400);
    assert.equal(stats.minDurationMins, 45);
    assert.equal(stats.maxDurationMins, 180);
    assert.equal(stats.categories.includes('Hair'), true);
    assert.equal(stats.categories.includes('Nails & Lashes'), true);

    const manicureOnly = filterAndSortSalonServices(maison.services, { search: 'manicure' });
    assert.equal(manicureOnly.length, 1);
    assert.equal(manicureOnly[0].id, 'srv-mz-manicure');

    const byShortest = filterAndSortSalonServices(maison.services, { sortBy: 'duration-asc' });
    assert.equal(byShortest[0].durationMins, 45);
    assert.equal(byShortest[byShortest.length - 1].durationMins, 180);
  });

  it('provides valid Cairo & Giza coordinates, map bounds, and directions URLs for all partner salons', () => {
    assert.equal(SEED_SALONS.length, 4);
    for (const salon of SEED_SALONS) {
      assert.equal(typeof salon.coordinates.lat, 'number');
      assert.equal(typeof salon.coordinates.lng, 'number');
      assert.ok(salon.coordinates.lat > 29.8 && salon.coordinates.lat < 30.2);
      assert.ok(salon.coordinates.lng > 30.8 && salon.coordinates.lng < 31.6);
    }

    const { center, bounds } = computeSalonsBounds(SEED_SALONS);
    assert.ok(bounds !== null);
    assert.equal(bounds.north, 30.0626);
    assert.equal(bounds.south, 29.9602);
    assert.equal(bounds.east, 31.4823);
    assert.equal(bounds.west, 30.9968);
    assert.ok(center.lat > bounds.south && center.lat < bounds.north);
    assert.ok(center.lng > bounds.west && center.lng < bounds.east);

    const dirUrl = getSalonDirectionsUrl(SEED_SALONS[0]);
    assert.equal(
      dirUrl,
      'https://www.google.com/maps/dir/?api=1&destination=30.0626%2C31.2197',
    );
  });

  it('summarizes Pending/Confirmed/Completed bookings, orders upcoming reminders, computes countdowns, and generates ICS files', () => {
    const referenceNow = new Date(2026, 10, 28, 10, 0, 0); // 2026-11-28 10:00 local

    const summary = summarizeSalonBookings(SEED_SALON_BOOKINGS, referenceNow);
    assert.equal(summary.total, 3);
    assert.equal(summary.pending, 1);
    assert.equal(summary.confirmed, 1);
    assert.equal(summary.completed, 1);
    assert.equal(summary.cancelled, 0);
    assert.equal(summary.upcomingCount, 2);
    assert.equal(summary.activeRemindersCount, 2);

    const reminders = getUpcomingSalonReminders(SEED_SALON_BOOKINGS, referenceNow);
    assert.equal(reminders.length, 2);
    // Soonest first: 2026-11-30 (Pending) before 2026-12-03 (Confirmed)
    assert.equal(reminders[0].id, 'BKG-2026-8904');
    assert.equal(reminders[0].status, 'Pending');
    assert.equal(reminders[1].id, 'BKG-2026-8821');
    assert.equal(reminders[1].status, 'Confirmed');

    const dt = parseSalonAppointmentDateTime('2026-11-30', '05:00 PM');
    assert.ok(dt !== null);
    assert.equal(dt.getHours(), 17);
    assert.equal(dt.getMinutes(), 0);

    const cd = getBookingCountdown(reminders[0], referenceNow, 'en');
    assert.equal(cd.isUpcoming, true);
    assert.equal(cd.daysUntil, 2);
    assert.equal(cd.label, 'In 2 days · 05:00 PM');

    const onlyCompleted = filterAndSortSalonBookings(SEED_SALON_BOOKINGS, 'Completed');
    assert.equal(onlyCompleted.length, 1);
    assert.equal(onlyCompleted[0].id, 'BKG-2026-8512');

    const ics = buildBookingCalendarIcs(reminders[1]);
    assert.match(ics, /BEGIN:VCALENDAR/);
    assert.match(ics, /BEGIN:VALARM/);
    assert.match(ics, /TRIGGER:-PT2H/);
    assert.match(ics, /BKG-2026-8821/);
  });

  it('computes live salon average star ratings from user reviews and detects verified salon visits', () => {
    for (const salon of SEED_SALONS) {
      const revs = getSalonReviews(SEED_REVIEWS, salon.id);
      assert.ok(revs.length >= 3, `Expected at least 3 reviews for ${salon.id}`);
    }

    // Maison Zamalek has ratings [5, 5, 5, 4] -> avg 4.8
    const mzSummary = computeSalonRatingSummary(SEED_REVIEWS, 'salon-maison-zamalek');
    assert.equal(mzSummary.totalCount, 4);
    assert.equal(mzSummary.averageRating, 4.8);
    assert.equal(mzSummary.breakdown.find((r) => r.stars === 5)?.count, 3);
    assert.equal(mzSummary.breakdown.find((r) => r.stars === 4)?.count, 1);

    // Sera Spa has ratings [5, 5, 4] -> avg 4.7
    const seraSummary = computeSalonRatingSummary(SEED_REVIEWS, 'salon-sera-spa');
    assert.equal(seraSummary.totalCount, 3);
    assert.equal(seraSummary.averageRating, 4.7);

    // Salma completed BKG-2026-8512 at salon-sera-spa -> verifiedVisit true & service prefilled
    const seraElig = checkSalonReviewEligibility(
      'salon-sera-spa',
      DEMO_SELLER_UIDS.customerDemo,
      SEED_SALON_BOOKINGS,
      SEED_REVIEWS,
    );
    assert.equal(seraElig.canReview, true);
    assert.equal(seraElig.verifiedVisit, true);
    assert.equal(seraElig.qualifyingBooking?.id, 'BKG-2026-8512');
    assert.equal(seraElig.visitedServiceName, 'Deep Hydro-Glow Pore Renewal Facial');

    // Salma has not booked salon-zayed-bridal -> can still review, verifiedVisit false
    const zbElig = checkSalonReviewEligibility(
      'salon-zayed-bridal',
      DEMO_SELLER_UIDS.customerDemo,
      SEED_SALON_BOOKINGS,
      SEED_REVIEWS,
    );
    assert.equal(zbElig.canReview, true);
    assert.equal(zbElig.verifiedVisit, false);
  });

  it('tracks loyalty points from purchases and salon bookings, resolves tiers, and applies redeemed vouchers at checkout', () => {
    const salmaUid = DEMO_SELLER_UIDS.customerDemo;
    const salmaOrders = SEED_ORDERS.filter((o) => o.customerUid === salmaUid);
    const salmaBookings = SEED_SALON_BOOKINGS.filter((b) => b.customerUid === salmaUid);

    // Order ORD-2026-4108: (1415 - 212) = 1203 EGP -> 120 pts
    assert.equal(calculateOrderPoints(salmaOrders[0]), 120);
    // Cancelled order earns 0 pts
    assert.equal(calculateOrderPoints({ ...salmaOrders[0], status: 'Cancelled' }), 0);

    // Completed Sera Spa 1450 * 1.5 / 10 = 218 pts; Confirmed Maison Zamalek 650 * 1.5 / 10 = 98 pts
    const completedBooking = salmaBookings.find((b) => b.status === 'Completed')!;
    const confirmedBooking = salmaBookings.find((b) => b.status === 'Confirmed')!;
    assert.equal(calculateSalonBookingPoints(completedBooking), 218);
    assert.equal(calculateSalonBookingPoints(confirmedBooking), 98);
    assert.equal(calculateSalonBookingPoints({ ...confirmedBooking, status: 'Cancelled' }), 0);

    // Initial summary with no redemptions: 120 purchase + 316 salon = 436 available, 147 pending
    const initial = computeCustomerLoyaltySummary(salmaOrders, salmaBookings, []);
    assert.equal(initial.purchasePoints, 120);
    assert.equal(initial.salonPoints, 316);
    assert.equal(initial.pendingPoints, 147);
    assert.equal(initial.lifetimePoints, 436);
    assert.equal(initial.availablePoints, 436);
    assert.equal(initial.tier.id, 'rose');
    assert.equal(initial.tier.pointsToNextTier, 64);

    // Tier thresholds
    assert.equal(resolveLoyaltyTier(500).id, 'velvet');
    assert.equal(resolveLoyaltyTier(1500).id, 'burgundy');

    // Redeem 15% reward (350 pts) -> 86 available pts remaining, 1 active voucher
    const reward15 = LOYALTY_REWARD_CATALOG.find((r) => r.id === 'reward-15-off')!;
    const sampleRedemption = {
      id: 'LOY-TEST-1',
      customerUid: salmaUid,
      rewardId: reward15.id,
      titleEn: reward15.titleEn,
      titleAr: reward15.titleAr,
      pointsCost: reward15.pointsCost,
      discountPercent: reward15.discountPercent,
      minSpendEgp: reward15.minSpendEgp,
      couponCode: 'GLW15-4821',
      status: 'active' as const,
      createdAt: '2026-11-28',
    };

    const afterRedeem = computeCustomerLoyaltySummary(salmaOrders, salmaBookings, [sampleRedemption]);
    assert.equal(afterRedeem.redeemedPoints, 350);
    assert.equal(afterRedeem.availablePoints, 86);
    assert.equal(afterRedeem.activeVoucherCount, 1);

    // Redeemed voucher works directly with groupCartByVendor when merged into coupons
    const mergedCoupons = [
      ...SEED_COUPONS,
      {
        id: sampleRedemption.id,
        code: sampleRedemption.couponCode,
        title: sampleRedemption.titleEn,
        discountPercent: sampleRedemption.discountPercent,
        minSpendEgp: sampleRedemption.minSpendEgp,
        active: true,
      },
    ];
    const cart = [{ productId: 'prod-nb-niacinamide', storeId: 'store-nour-beauty', quantity: 2 }];
    const checkout = groupCartByVendor(
      cart,
      SEED_PRODUCTS,
      SEED_STORES,
      SEED_COMMISSION_RULES,
      mergedCoupons,
      'glw15-4821',
    );
    assert.equal(checkout.appliedCoupon?.code, 'GLW15-4821');
    assert.ok(checkout.discountEgp > 0);
  });

  it('builds tailored multi-vendor beauty & pharmacy routines with salon pairing from quiz answers', () => {
    const sensitiveClinical = buildBeautyQuizRecommendation(
      {
        skinType: 'sensitive',
        goals: ['barrier', 'sun'],
        climate: 'indoor_ac',
        formulaPreference: 'clinical_pharmacy',
        budget: 'essential',
      },
      SEED_PRODUCTS,
      SEED_SALONS,
    );
    assert.equal(sensitiveClinical.steps.length, 3);
    assert.equal(sensitiveClinical.steps[0].product.id, 'prod-elnile-micellar');
    assert.equal(sensitiveClinical.steps[1].product.id, 'prod-shifa-dermo-balm');
    assert.equal(sensitiveClinical.steps[2].product.id, 'prod-elnile-dermo-spf');
    assert.equal(sensitiveClinical.salonPairing?.service.id, 'srv-sera-barrier');
    assert.equal(
      sensitiveClinical.estimatedLoyaltyPoints,
      Math.floor(sensitiveClinical.totalRoutineEgp / 10),
    );

    const luxuryGlam = buildBeautyQuizRecommendation(
      {
        skinType: 'oily',
        goals: ['pores', 'glam'],
        climate: 'high_sun',
        formulaPreference: 'balanced_mix',
        budget: 'luxury',
      },
      SEED_PRODUCTS,
      SEED_SALONS,
    );
    assert.equal(luxuryGlam.steps.length, 5);
    assert.equal(luxuryGlam.steps[1].product.id, 'prod-nb-niacinamide');
    assert.equal(luxuryGlam.salonPairing?.salon.id, 'salon-zayed-bridal');
    assert.ok(luxuryGlam.vendorCount >= 2);
  });

  it('organizes, reorders, and moves saved products across morning/evening skincare & makeup routines', () => {
    const sampleItems = [
      { id: 'r1', productId: 'prod-nb-cleanser', timeOfDay: 'morning' as const, track: 'skincare' as const, stepOrder: 1 },
      { id: 'r2', productId: 'prod-nb-niacinamide', timeOfDay: 'morning' as const, track: 'skincare' as const, stepOrder: 2 },
      { id: 'r3', productId: 'prod-mb-velvet-lip', timeOfDay: 'morning' as const, track: 'makeup' as const, stepOrder: 1 },
      { id: 'r4', productId: 'prod-shifa-dermo-balm', timeOfDay: 'evening' as const, track: 'skincare' as const, stepOrder: 1 },
    ];

    const organized = organizeUserRoutine(sampleItems, SEED_PRODUCTS);
    assert.equal(organized.totalSteps, 4);
    assert.equal(organized.morningCount, 3);
    assert.equal(organized.eveningCount, 1);
    assert.equal(organized.skincareCount, 3);
    assert.equal(organized.makeupCount, 1);
    assert.equal(organized.morning.skincare[0].product.id, 'prod-nb-cleanser');
    assert.equal(organized.morning.makeup[0].product.id, 'prod-mb-velvet-lip');

    // Reorder step 2 (r2) up before step 1 (r1)
    const reordered = reorderRoutineItem(sampleItems, 'r2', 'up');
    const orgAfterReorder = organizeUserRoutine(reordered, SEED_PRODUCTS);
    assert.equal(orgAfterReorder.morning.skincare[0].item.id, 'r2');
    assert.equal(orgAfterReorder.morning.skincare[1].item.id, 'r1');

    // Move morning makeup lip tint (r3) to evening makeup
    const moved = moveRoutineItemSlot(reordered, 'r3', 'evening', 'makeup');
    assert.equal(moved.duplicate, false);
    const orgAfterMove = organizeUserRoutine(moved.items, SEED_PRODUCTS);
    assert.equal(orgAfterMove.morning.makeup.length, 0);
    assert.equal(orgAfterMove.evening.makeup.length, 1);
    assert.equal(orgAfterMove.evening.makeup[0].product.id, 'prod-mb-velvet-lip');
  });

  it('resolves Virtual Try-On configurations for lipstick and eyeshadow products while excluding non-makeup items', () => {
    const velvetLip = SEED_PRODUCTS.find((p) => p.id === 'prod-mb-velvet-lip')!;
    const lipConfig = resolveVirtualTryOnConfig(velvetLip);
    assert.ok(lipConfig !== null);
    assert.equal(lipConfig.mode, 'lipstick');
    assert.equal(lipConfig.shades.length, 3);
    assert.equal(lipConfig.shades[0].variantLabel, '130 Dusty Rose');
    assert.equal(lipConfig.shades[0].hex, '#B95B6E');
    assert.equal(lipConfig.shades[1].variantLabel, '215 Burgundy Velvet');
    assert.equal(lipConfig.shades[1].hex, '#6E1F36');

    const eyePalette = SEED_PRODUCTS.find((p) => p.id === 'prod-mb-palette')!;
    const eyeConfig = resolveVirtualTryOnConfig(eyePalette);
    assert.ok(eyeConfig !== null);
    assert.equal(eyeConfig.mode, 'eyeshadow');
    assert.equal(eyeConfig.shades.length, 6);
    assert.equal(eyeConfig.shades[0].finish, 'shimmer');
    assert.equal(eyeConfig.shades[0].variantLabel, '9 x 1.4g Palette');

    const skincareSerum = SEED_PRODUCTS.find((p) => p.id === 'prod-nb-niacinamide')!;
    assert.equal(resolveVirtualTryOnConfig(skincareSerum), null);

    const pharmacyBalm = SEED_PRODUCTS.find((p) => p.id === 'prod-shifa-dermo-balm')!;
    assert.equal(resolveVirtualTryOnConfig(pharmacyBalm), null);
  });

  it('curates quiz-personalized travel-sized Beauty Boxes across tiers and computes dispatch dates honoring skipped months', () => {
    assert.equal(BEAUTY_BOX_TIERS.length, 3);

    const refDate = new Date(2026, 10, 28); // Nov 28, 2026
    // Day 15 is past in Nov -> next dispatch is 2026-12-15
    assert.equal(computeNextBeautyBoxDispatchDate(15, [], refDate), '2026-12-15');
    // Skipping 2026-12 advances to 2027-01-15
    assert.equal(computeNextBeautyBoxDispatchDate(15, ['2026-12'], refDate), '2027-01-15');

    const sensitiveQuiz = {
      skinType: 'sensitive' as const,
      goals: ['barrier' as const, 'sun' as const],
      climate: 'indoor_ac' as const,
      formulaPreference: 'clinical_pharmacy' as const,
      budget: 'complete' as const,
    };

    const atelierBox = buildPersonalizedBeautyBox(sensitiveQuiz, 'atelier', SEED_PRODUCTS, {
      includePharmacyMinis: true,
      includeMakeupSamples: true,
      monthKey: '2026-12',
    });
    assert.equal(atelierBox.items.length, 5);
    assert.equal(atelierBox.isUsingQuizProfile, true);
    assert.equal(atelierBox.monthlyPriceEgp, 590);
    assert.ok(atelierBox.estimatedRetailValueEgp > atelierBox.monthlyPriceEgp);
    assert.ok(atelierBox.savingsPercent >= 50);
    assert.ok(atelierBox.items.some((i) => i.product.id === 'prod-shifa-dermo-balm'));

    // Excluding pharmacy & makeup filters out those departments cleanly
    const beautyNoMakeupBox = buildPersonalizedBeautyBox(sensitiveQuiz, 'petite', SEED_PRODUCTS, {
      includePharmacyMinis: false,
      includeMakeupSamples: false,
    });
    assert.equal(beautyNoMakeupBox.items.length, 4);
    assert.equal(
      beautyNoMakeupBox.items.every(
        (i) => i.product.department !== 'pharmacy' && i.product.category !== 'Makeup',
      ),
      true,
    );

    const prestigeBox = buildPersonalizedBeautyBox(undefined, 'prestige', SEED_PRODUCTS);
    assert.equal(prestigeBox.items.length, 6);
    assert.equal(prestigeBox.isUsingQuizProfile, false);
  });
});





