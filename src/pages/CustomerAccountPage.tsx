import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  Bookmark,
  Calendar,
  CheckCircle2,
  Gift,
  Heart,
  LogIn,
  LogOut,
  MapPin,
  MessageSquareWarning,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  Truck,
} from 'lucide-react';
import { CustomerBookingsSection } from '../components/CustomerBookingsSection';
import { CustomerLoyaltySection } from '../components/CustomerLoyaltySection';
import { CustomerRoutineSection } from '../components/CustomerRoutineSection';
import { ProductCard } from '../components/ProductCard';
import { SmartImage } from '../components/SmartImage';
import { BeautyBoxPage } from './BeautyBoxPage';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  EGYPT_GOVERNORATES,
  getOrderStatusLabel,
  getSuborderStatusLabel,
  t,
} from '../shared/i18n';
import type { SuborderStatus } from '../shared/marketplaceTypes';
import { computeCustomerLoyaltySummary, formatEGP } from '../utils/marketplaceLogic';

const FULFILLMENT_STEPS: SuborderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
];

export function CustomerAccountPage({ initialTab }: { initialTab?: string }) {
  const {
    locale,
    toggleLocale,
    firebaseUser,
    currentUser,
    signInWithGoogle,
    signOut,
    orders,
    suborders,
    products,
    stores,
    reviews,
    complaints,
    notifications,
    salons,
    salonBookings,
    loyaltyRedemptions,
    cancelSuborderAsCustomer,
    cancelSalonBooking,
    toggleSalonBookingReminder,
    redeemLoyaltyReward,
    applyLoyaltyVoucherToBag,
    addProductToRoutine,
    removeRoutineItem,
    reorderUserRoutineItem,
    moveUserRoutineItem,
    updateRoutineItemNote,
    addToCart,
    setCartOpen,
    showToast,
    saveAddress,
    deleteAddress,
    submitComplaint,
    markAllNotificationsRead,
    toggleSavedStore,
    navigate,
  } = useMarketplace();

  const normalizeAccountTab = (tVal?: string) => {
    if (!tVal) return 'orders';
    if (tVal === 'salons' || tVal === 'bookings') return 'bookings';
    if (tVal === 'loyalty' || tVal === 'rewards') return 'loyalty';
    if (tVal === 'routine' || tVal === 'routines') return 'routine';
    if (tVal === 'beauty-box' || tVal === 'box' || tVal === 'subscription') return 'beauty-box';
    return tVal;
  };

  const [tab, setTab] = useState(() => normalizeAccountTab(initialTab));

  useEffect(() => {
    if (initialTab) {
      setTab(normalizeAccountTab(initialTab));
    }
  }, [initialTab]);
  const [addrFormOpen, setAddrFormOpen] = useState(false);
  const [addrLabel, setAddrLabel] = useState('');
  const [addrRecipient, setAddrRecipient] = useState(currentUser.displayName);
  const [addrPhone, setAddrPhone] = useState(currentUser.phone || '+20 100 000 0000');
  const [addrGov, setAddrGov] = useState('Cairo');
  const [addrCity, setAddrCity] = useState('');
  const [addrStreet, setAddrStreet] = useState('');

  const [complaintSuborderId, setComplaintSuborderId] = useState<string>('');
  const [complaintStoreName, setComplaintStoreName] = useState<string>('');
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintMsg, setComplaintMsg] = useState('');

  const myOrders = useMemo(
    () => orders.filter((o) => o.customerUid === currentUser.uid),
    [currentUser.uid, orders],
  );
  const myWishlist = useMemo(
    () => products.filter((p) => currentUser.wishlistIds.includes(p.id)),
    [currentUser.wishlistIds, products],
  );
  const mySavedStores = useMemo(
    () => stores.filter((s) => currentUser.savedStoreIds.includes(s.id)),
    [currentUser.savedStoreIds, stores],
  );
  const myReviews = useMemo(
    () => reviews.filter((r) => r.authorUid === currentUser.uid || r.authorName === currentUser.displayName),
    [currentUser.displayName, currentUser.uid, reviews],
  );
  const myComplaints = useMemo(
    () => complaints.filter((c) => c.customerUid === currentUser.uid),
    [complaints, currentUser.uid],
  );
  const myNotifs = useMemo(
    () => notifications.filter((n) => n.recipientUid === currentUser.uid),
    [currentUser.uid, notifications],
  );
  const mySalonBookings = useMemo(
    () => salonBookings.filter((b) => b.customerUid === currentUser.uid),
    [currentUser.uid, salonBookings],
  );
  const myUpcomingBookingsCount = useMemo(
    () =>
      mySalonBookings.filter((b) => b.status === 'Pending' || b.status === 'Confirmed').length,
    [mySalonBookings],
  );
  const myLoyaltyRedemptions = useMemo(
    () => loyaltyRedemptions.filter((r) => r.customerUid === currentUser.uid),
    [currentUser.uid, loyaltyRedemptions],
  );
  const loyaltySummary = useMemo(
    () => computeCustomerLoyaltySummary(myOrders, mySalonBookings, myLoyaltyRedemptions),
    [myLoyaltyRedemptions, myOrders, mySalonBookings],
  );
  const myPurchasedProductIds = useMemo(() => {
    const ids = new Set<string>();
    for (const sub of suborders) {
      if (sub.customerUid !== currentUser.uid) continue;
      if (sub.status === 'Cancelled' || sub.status === 'Refunded') continue;
      for (const item of sub.items) {
        ids.add(item.productId);
      }
    }
    return Array.from(ids);
  }, [currentUser.uid, suborders]);

  const handleRestockRoutine = (productIds: string[]) => {
    for (const pid of productIds) {
      addToCart(pid, 1);
    }
    showToast(
      locale === 'ar'
        ? `تمت إضافة ${productIds.length} منتج من روتينك إلى حقيبة التسوق.`
        : `Added ${productIds.length} routine product(s) to your shopping bag.`,
    );
    setCartOpen(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrLabel.trim() || !addrStreet.trim()) return;
    await saveAddress({
      label: addrLabel.trim(),
      recipientName: addrRecipient.trim() || currentUser.displayName,
      phone: addrPhone.trim(),
      governorate: addrGov,
      city: addrCity.trim() || addrGov,
      streetAddress: addrStreet.trim(),
      isDefault: currentUser.addresses.length === 0,
    });
    setAddrFormOpen(false);
    setAddrLabel('');
    setAddrCity('');
    setAddrStreet('');
  };

  const handleComplaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintSubject.trim() || !complaintMsg.trim()) return;
    await submitComplaint({
      suborderId: complaintSuborderId || undefined,
      storeName: complaintStoreName || undefined,
      subject: complaintSubject,
      message: complaintMsg,
    });
    setComplaintSubject('');
    setComplaintMsg('');
    setComplaintSuborderId('');
    setComplaintStoreName('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="bg-white border border-[#EADDE0] rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
            {locale === 'ar' ? 'حساب العميل' : 'CUSTOMER ACCOUNT'}
          </p>
          <h1 className="font-serif text-3xl text-[#23191C] mt-1">{currentUser.displayName}</h1>
          <p className="text-xs text-[#6E6165] mt-1">
            {currentUser.email} ·{' '}
            {firebaseUser
              ? 'Firebase Auth Connected'
              : 'Interactive Preview Mode (Sign in with Google for live Firestore persistence)'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {firebaseUser ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="px-4 py-2.5 rounded-xl border border-[#EADDE0] text-xs font-semibold text-[#8F2438] hover:bg-[#FDF2F4] inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              {t(locale, 'signOut')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-4 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center gap-1.5"
            >
              <LogIn className="w-4 h-4" />
              {t(locale, 'signInGoogle')}
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#EADDE0] pb-3">
        {[
          { id: 'orders', label: locale === 'ar' ? 'طلباتي والطلبات الفرعية' : 'My Orders & Suborders', icon: Package },
          {
            id: 'bookings',
            label:
              myUpcomingBookingsCount > 0
                ? locale === 'ar'
                  ? `حجوزاتي (${myUpcomingBookingsCount})`
                  : `My Bookings (${myUpcomingBookingsCount})`
                : locale === 'ar'
                  ? 'حجوزاتي'
                  : 'My Bookings',
            icon: Calendar,
          },
          {
            id: 'loyalty',
            label:
              locale === 'ar'
                ? `نقاط الولاء (${loyaltySummary.availablePoints.toLocaleString('en-US')})`
                : `Loyalty & Rewards (${loyaltySummary.availablePoints.toLocaleString('en-US')} pts)`,
            icon: Award,
          },
          {
            id: 'routine',
            label:
              currentUser.routineItems.length > 0
                ? locale === 'ar'
                  ? `روتيني (${currentUser.routineItems.length})`
                  : `My Routine (${currentUser.routineItems.length})`
                : locale === 'ar'
                  ? 'روتيني'
                  : 'My Routine',
            icon: Sparkles,
          },
          {
            id: 'beauty-box',
            label:
              currentUser.beautyBoxSubscription?.status === 'active'
                ? locale === 'ar'
                  ? 'صندوق الجمال (نشط)'
                  : 'Beauty Box (Active)'
                : locale === 'ar'
                  ? 'صندوق الجمال'
                  : 'Beauty Box',
            icon: Gift,
          },
          { id: 'wishlist', label: locale === 'ar' ? 'المفضلة' : 'Wishlist', icon: Heart },
          { id: 'stores', label: locale === 'ar' ? 'المتاجر المحفوظة' : 'Saved Stores', icon: Bookmark },
          { id: 'addresses', label: locale === 'ar' ? 'العناوين' : 'Addresses', icon: MapPin },
          { id: 'support', label: locale === 'ar' ? 'التقييمات والشكاوى' : 'Reviews & Support', icon: MessageSquareWarning },
          { id: 'notifications', label: locale === 'ar' ? 'الإشعارات والإعدادات' : 'Notifications & Settings', icon: Bell },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              tab === item.id
                ? 'bg-[#5B1D30] text-white'
                : 'bg-white border border-[#EADDE0] text-[#55474B] hover:border-[#B95B6E]'
            }`}
          >
            <item.icon className="w-3.5 h-3.5" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Orders & Per-Vendor Suborders */}
      {tab === 'orders' && (
        <div className="space-y-6">
          {myOrders.length === 0 ? (
            <div className="bg-white border border-[#EADDE0] rounded-2xl p-12 text-center space-y-3">
              <ShoppingBag className="w-8 h-8 text-[#B95B6E] mx-auto" />
              <p className="font-serif text-xl text-[#23191C]">No orders yet</p>
              <button
                type="button"
                onClick={() => navigate({ page: 'shop' })}
                className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold"
              >
                Start Shopping
              </button>
            </div>
          ) : (
            myOrders.map((order) => {
              const children = suborders.filter((s) => s.parentOrderId === order.id);
              return (
                <div
                  key={order.id}
                  className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden"
                >
                  <div className="px-6 py-4 bg-[#FCF5F6] border-b border-[#EADDE0] flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#7D6B70]">
                        Parent Order <strong className="font-mono text-[#5B1D30]">{order.id}</strong>{' '}
                        · {order.createdAt}
                      </p>
                      <p className="text-xs text-[#55474B] mt-0.5">
                        {order.address}, {order.governorate} · {order.paymentMethod}
                      </p>
                    </div>
                    <div className="text-end tabular-nums">
                      <p className="text-sm font-bold text-[#23191C]">
                        {formatEGP(order.grandTotalEgp, locale)}
                      </p>
                      <p className="text-xs text-[#5B1D30] font-medium">
                        {getOrderStatusLabel(order.status, locale)} · {children.length} Vendor Suborder(s)
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-[#F4EAEB]">
                    {children.map((sub) => {
                      const activeStepIdx = FULFILLMENT_STEPS.indexOf(sub.status);
                      return (
                        <div key={sub.id} className="p-6 space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold text-sm text-[#23191C] flex items-center gap-2">
                                <span>{sub.storeName}</span>
                                <span className="font-mono text-[11px] bg-[#F8EFEF] text-[#5B1D30] px-2 py-0.5 rounded">
                                  {sub.id}
                                </span>
                              </p>
                              <p className="text-xs text-[#6E6165] mt-1 flex items-center gap-1.5">
                                <Truck className="w-3.5 h-3.5 text-[#B95B6E]" />
                                {sub.deliveryModel} · {sub.courierName} · Tracking:{' '}
                                <span className="font-mono">{sub.trackingCode}</span>
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                                  sub.status === 'Delivered'
                                    ? 'bg-[#EFF7F4] text-[#2F6F5E]'
                                    : sub.status === 'Cancelled' || sub.status === 'Refunded'
                                      ? 'bg-[#FDF2F4] text-[#A3293E]'
                                      : 'bg-[#F8EFEF] text-[#5B1D30]'
                                }`}
                              >
                                {getSuborderStatusLabel(sub.status, locale)}
                              </span>
                              {sub.status === 'Pending' && (
                                <button
                                  type="button"
                                  onClick={() => void cancelSuborderAsCustomer(sub.id)}
                                  className="px-3 py-1 rounded-lg border border-[#EADDE0] text-xs font-medium text-[#A3293E] hover:bg-[#FDF2F4]"
                                >
                                  Cancel
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setComplaintSuborderId(sub.id);
                                  setComplaintStoreName(sub.storeName);
                                  setTab('support');
                                }}
                                className="px-3 py-1 rounded-lg border border-[#EADDE0] text-xs font-medium text-[#55474B] hover:bg-[#FCF5F6]"
                              >
                                Report Issue
                              </button>
                            </div>
                          </div>

                          {/* 6-Stage Suborder Status Stepper */}
                          {activeStepIdx >= 0 && (
                            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                              {FULFILLMENT_STEPS.map((st, idx) => {
                                const done = idx <= activeStepIdx;
                                return (
                                  <div key={st} className="space-y-1">
                                    <div
                                      className={`h-1.5 rounded-full ${
                                        done ? 'bg-[#5B1D30]' : 'bg-[#EADDE0]'
                                      }`}
                                    />
                                    <p
                                      className={`text-[10px] ${
                                        done ? 'text-[#5B1D30] font-semibold' : 'text-[#9A8A8E]'
                                      }`}
                                    >
                                      {getSuborderStatusLabel(st, locale)}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Items */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                            {sub.items.map((it) => {
                              const alreadyReviewed = reviews.some(
                                (r) =>
                                  r.targetType === 'product' &&
                                  r.targetId === it.productId &&
                                  r.authorUid === currentUser.uid,
                              );
                              const canReviewItem =
                                sub.status !== 'Cancelled' && sub.status !== 'Refunded';
                              return (
                                <div
                                  key={`${sub.id}-${it.sku}`}
                                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#FCF9F7] border border-[#F2E6E9]"
                                >
                                  <SmartImage
                                    src={it.imageUrl}
                                    alt={it.nameEn}
                                    className="w-12 h-12 rounded-lg object-cover shrink-0"
                                  />
                                  <div className="min-w-0 flex-1 text-xs">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        navigate({ page: 'shop', productId: it.productId })
                                      }
                                      className="font-medium text-[#23191C] hover:text-[#5B1D30] hover:underline truncate block max-w-full text-start"
                                    >
                                      {locale === 'ar' ? it.nameAr : it.nameEn}
                                    </button>
                                    <p className="text-[#6E6165] tabular-nums">
                                      Qty {it.quantity} × {formatEGP(it.unitPriceEgp, locale)}
                                    </p>
                                  </div>
                                  {canReviewItem && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        navigate({ page: 'shop', productId: it.productId })
                                      }
                                      className="px-2.5 py-1.5 rounded-lg border border-[#EADDE0] bg-white text-[11px] font-semibold text-[#5B1D30] hover:bg-[#F8EFEF] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                    >
                                      <Star className="w-3 h-3 fill-[#C98A5B] text-[#C98A5B]" />
                                      <span>
                                        {alreadyReviewed
                                          ? locale === 'ar'
                                            ? 'تم التقييم'
                                            : 'Reviewed'
                                          : locale === 'ar'
                                            ? 'قيّم المنتج'
                                            : 'Review'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 1B: My Bookings (Statuses & Upcoming Appointment Reminders) */}
      {tab === 'bookings' && (
        <CustomerBookingsSection
          bookings={mySalonBookings}
          salons={salons}
          locale={locale}
          onBookNew={() => navigate({ page: 'salons' })}
          onRebook={(salonId) => navigate({ page: 'salons', salonId })}
          onCancelBooking={cancelSalonBooking}
          onToggleReminder={toggleSalonBookingReminder}
        />
      )}

      {/* Tab 1C: Loyalty Program (Points from Purchases & Salon Bookings + Discount Redemptions) */}
      {tab === 'loyalty' && (
        <CustomerLoyaltySection
          summary={loyaltySummary}
          redemptions={myLoyaltyRedemptions}
          locale={locale}
          onRedeem={redeemLoyaltyReward}
          onApplyVoucher={applyLoyaltyVoucherToBag}
          onBrowseShop={() => navigate({ page: 'shop' })}
          onBrowseSalons={() => navigate({ page: 'salons' })}
        />
      )}

      {/* Tab 1D: My Routine (Morning & Evening Skincare / Makeup Organizer) */}
      {tab === 'routine' && (
        <CustomerRoutineSection
          routineItems={currentUser.routineItems}
          products={products}
          wishlistIds={currentUser.wishlistIds}
          purchasedProductIds={myPurchasedProductIds}
          locale={locale}
          onAddProduct={addProductToRoutine}
          onRemoveItem={removeRoutineItem}
          onReorderItem={reorderUserRoutineItem}
          onMoveItem={moveUserRoutineItem}
          onUpdateNote={updateRoutineItemNote}
          onAddToBag={addToCart}
          onRestockRoutine={handleRestockRoutine}
          onViewProduct={(productId) => navigate({ page: 'shop', productId })}
          onOpenQuiz={() => navigate({ page: 'quiz' })}
        />
      )}

      {/* Tab 1E: Monthly Beauty Box Subscription */}
      {tab === 'beauty-box' && <BeautyBoxPage embedded />}

      {/* Tab 2: Wishlist */}
      {tab === 'wishlist' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl text-[#23191C]">
              {locale === 'ar' ? 'المنتجات المحفوظة في المفضلة' : 'Saved Wishlist Products'}
            </h2>
            <button
              type="button"
              onClick={() => setTab('routine')}
              className="px-4 py-2 rounded-xl bg-[#F8EFEF] border border-[#EADDE0] text-xs font-semibold text-[#5B1D30] hover:bg-[#F2E2E6] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B95B6E]" />
              <span>
                {locale === 'ar' ? 'تنظيمها في روتيني اليومي' : 'Organize in My Routine'}
              </span>
            </button>
          </div>
          {myWishlist.length === 0 ? (
            <p className="text-sm text-[#6E6165]">Your wishlist is currently empty.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {myWishlist.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Saved Stores */}
      {tab === 'stores' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {mySavedStores.length === 0 ? (
            <p className="text-sm text-[#6E6165]">No saved stores yet.</p>
          ) : (
            mySavedStores.map((s) => (
              <div
                key={s.id}
                className="bg-white border border-[#EADDE0] rounded-2xl p-5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SmartImage
                    src={s.logoUrl}
                    alt={s.nameEn}
                    className="w-12 h-12 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-serif text-base font-semibold text-[#23191C] truncate">
                      {locale === 'ar' ? s.nameAr : s.nameEn}
                    </p>
                    <p className="text-xs text-[#6E6165]">
                      {s.city}, {s.governorate}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'storefront', slug: s.slug })}
                    className="px-3 py-1.5 rounded-lg bg-[#5B1D30] text-white text-xs font-semibold"
                  >
                    Visit
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleSavedStore(s.id)}
                    aria-label={`Remove ${s.nameEn}`}
                    className="p-1.5 text-[#8F2438] hover:bg-[#FDF2F4] rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Addresses */}
      {tab === 'addresses' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl text-[#23191C]">Saved Egyptian Delivery Addresses</h2>
            <button
              type="button"
              onClick={() => setAddrFormOpen((v) => !v)}
              className="px-4 py-2 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add Address
            </button>
          </div>

          {addrFormOpen && (
            <form
              onSubmit={handleSaveAddress}
              className="bg-white border border-[#EADDE0] rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <input
                type="text"
                required
                placeholder="Label (e.g. Home — Maadi)"
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="text"
                required
                placeholder="Recipient Name"
                value={addrRecipient}
                onChange={(e) => setAddrRecipient(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="tel"
                required
                placeholder="Phone (+20...)"
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <select
                value={addrGov}
                onChange={(e) => setAddrGov(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              >
                {EGYPT_GOVERNORATES.map((g) => (
                  <option key={g.en} value={g.en}>
                    {g.en}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="District / City"
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="text"
                required
                placeholder="Street Address, Building & Apt"
                value={addrStreet}
                onChange={(e) => setAddrStreet(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddrFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#EADDE0] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold"
                >
                  Save Address
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {currentUser.addresses.map((addr) => (
              <div
                key={addr.id}
                className="bg-white border border-[#EADDE0] rounded-2xl p-5 flex items-start justify-between gap-3"
              >
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-sm text-[#23191C]">
                    {addr.label}{' '}
                    {addr.isDefault && (
                      <span className="text-[10px] text-[#2F6F5E] font-semibold ms-1">(Default)</span>
                    )}
                  </p>
                  <p className="text-[#55474B]">{addr.recipientName} · {addr.phone}</p>
                  <p className="text-[#6E6165]">
                    {addr.streetAddress}, {addr.city}, {addr.governorate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteAddress(addr.id)}
                  aria-label={`Delete address ${addr.label}`}
                  className="p-1.5 text-[#8F2438] hover:bg-[#FDF2F4] rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: Reviews & Support Complaints */}
      {tab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <h2 className="font-serif text-2xl text-[#23191C]">Support & Order Complaints</h2>
              {myComplaints.length === 0 ? (
                <p className="text-sm text-[#6E6165]">No open support tickets.</p>
              ) : (
                myComplaints.map((c) => (
                  <div key={c.id} className="bg-white border border-[#EADDE0] rounded-xl p-4 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[#23191C]">{c.subject}</span>
                      <span className="font-semibold text-[#5B1D30] bg-[#F8EFEF] px-2.5 py-0.5 rounded">
                        {c.status}
                      </span>
                    </div>
                    {c.suborderId && (
                      <p className="text-[#7D6B70]">
                        Suborder: {c.suborderId} ({c.storeName})
                      </p>
                    )}
                    <p className="text-[#43373A]">{c.message}</p>
                    {c.resolutionNote && (
                      <p className="text-[#2F6F5E] font-medium pt-1">
                        Admin Note: {c.resolutionNote}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3">
              <h2 className="font-serif text-2xl text-[#23191C]">My Published Reviews</h2>
              {myReviews.length === 0 ? (
                <p className="text-sm text-[#6E6165]">You haven't posted any reviews yet.</p>
              ) : (
                myReviews.map((r) => (
                  <div key={r.id} className="bg-white border border-[#EADDE0] rounded-xl p-4 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Star className="w-3.5 h-3.5 fill-[#C98A5B] text-[#C98A5B]" /> {r.rating}/5
                      </span>
                      <span className="text-[#8C6D76]">{r.createdAt}</span>
                    </div>
                    <p className="text-sm text-[#43373A]">{r.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <form
            onSubmit={handleComplaintSubmit}
            className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4 self-start"
          >
            <h3 className="font-serif text-xl text-[#23191C]">File a Support Complaint</h3>
            <input
              type="text"
              placeholder="Suborder ID (optional, e.g. SUB-4108-A)"
              value={complaintSuborderId}
              onChange={(e) => setComplaintSuborderId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
            />
            <input
              type="text"
              required
              placeholder="Subject *"
              value={complaintSubject}
              onChange={(e) => setComplaintSubject(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
            />
            <textarea
              rows={3}
              required
              placeholder="Describe the issue with delivery, packaging, or item..."
              value={complaintMsg}
              onChange={(e) => setComplaintMsg(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold"
            >
              Submit to Glowly Support
            </button>
          </form>
        </div>
      )}

      {/* Tab 6: Notifications & Settings */}
      {tab === 'notifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-[#23191C]">Notifications</h2>
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="text-xs font-semibold text-[#5B1D30] hover:underline"
              >
                Mark all read
              </button>
            </div>
            <div className="divide-y divide-[#F4EAEB]">
              {myNotifs.map((n) => (
                <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#23191C] flex items-center gap-2">
                      {!n.read && <span className="w-2 h-2 rounded-full bg-[#B95B6E]" />}
                      {n.title}
                    </p>
                    <p className="text-xs text-[#6E6165] mt-0.5">{n.body}</p>
                  </div>
                  <span className="text-[11px] text-[#9A8A8E] shrink-0">{n.createdAt}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4 self-start">
            <h2 className="font-serif text-2xl text-[#23191C]">Account Preferences</h2>
            <div className="flex items-center justify-between py-2 border-b border-[#F4EAEB] text-sm">
              <span>Language & Direction</span>
              <button
                type="button"
                onClick={toggleLocale}
                className="px-3 py-1.5 rounded-lg bg-[#F8EFEF] text-[#5B1D30] text-xs font-semibold"
              >
                {locale === 'en' ? 'Switch to Arabic (RTL)' : 'Switch to English (LTR)'}
              </button>
            </div>
            <div className="text-xs text-[#6E6165] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#2F6F5E] shrink-0" />
              <span>Multi-vendor order updates enabled for all suborders.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
