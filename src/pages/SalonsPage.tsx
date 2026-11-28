import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Home,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  Scissors,
  Search,
  Sparkles,
  Star,
  UserCheck,
} from 'lucide-react';
import { SalonReviewsSection } from '../components/SalonReviewsSection';
import { SalonServiceMenu } from '../components/SalonServiceMenu';
import { SalonsMapView } from '../components/SalonsMapView';
import { SmartImage } from '../components/SmartImage';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  EGYPT_GOVERNORATES,
  getSalonSpecialtyLabel,
  SALON_SPECIALTIES,
} from '../shared/i18n';
import type {
  Salon,
  SalonBooking,
  SalonSpecialty,
  SalonVisitMode,
} from '../shared/marketplaceTypes';
import {
  computeSalonBookingTotal,
  computeSalonRatingSummary,
  filterSalons,
  formatDuration,
  formatEGP,
  getSalonDirectionsUrl,
  getSalonMenuStats,
  isSalonSlotBooked,
} from '../utils/marketplaceLogic';

function buildUpcomingDates(days = 7): { iso: string; weekdayEn: string; weekdayAr: string; dayNum: string; monthEn: string; monthAr: string }[] {
  const result: { iso: string; weekdayEn: string; weekdayAr: string; dayNum: string; monthEn: string; monthAr: string }[] = [];
  const base = new Date();
  for (let i = 0; i < days; i += 1) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    result.push({
      iso,
      weekdayEn: i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' }),
      weekdayAr: i === 0 ? 'اليوم' : d.toLocaleDateString('ar-EG', { weekday: 'short' }),
      dayNum: String(d.getDate()),
      monthEn: d.toLocaleDateString('en-US', { month: 'short' }),
      monthAr: d.toLocaleDateString('ar-EG', { month: 'short' }),
    });
  }
  return result;
}

export function SalonsPage({ initialSalonId }: { initialSalonId?: string }) {
  const {
    locale,
    salons,
    salonBookings,
    reviews,
    currentUser,
    bookSalonAppointment,
    navigate,
  } = useMarketplace();

  const upcomingDates = useMemo(() => buildUpcomingDates(7), []);
  const defaultAddress = useMemo(
    () => currentUser.addresses.find((a) => a.isDefault) ?? currentUser.addresses[0],
    [currentUser.addresses],
  );

  // Discovery filters & layout mode
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState<SalonSpecialty | 'All'>('All');
  const [governorate, setGovernorate] = useState('All');
  const [homeServiceOnly, setHomeServiceOnly] = useState(false);
  const [directoryView, setDirectoryView] = useState<'grid' | 'map'>('grid');
  const [focusedMapSalonId, setFocusedMapSalonId] = useState<string | null>(null);

  // Selected salon & booking configuration
  const [selectedSalonId, setSelectedSalonId] = useState<string | null>(
    initialSalonId && salons.some((s) => s.id === initialSalonId) ? initialSalonId : null,
  );
  const selectedSalon: Salon | null = useMemo(
    () => salons.find((s) => s.id === selectedSalonId) ?? null,
    [salons, selectedSalonId],
  );

  const [selectedServiceId, setSelectedServiceId] = useState<string>(() => {
    const initSalon = salons.find((s) => s.id === initialSalonId);
    return initSalon?.services[0]?.id ?? '';
  });
  const [visitMode, setVisitMode] = useState<SalonVisitMode>('In-Salon');
  const [specialistName, setSpecialistName] = useState<string>('');
  const [appointmentDate, setAppointmentDate] = useState<string>(upcomingDates[1]?.iso ?? upcomingDates[0].iso);
  const [timeSlot, setTimeSlot] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>(
    currentUser.displayName.replace(/\s*\(Demo\)$/i, ''),
  );
  const [customerPhone, setCustomerPhone] = useState<string>(
    currentUser.phone || defaultAddress?.phone || '+20 101 552 8419',
  );
  const [homeGov, setHomeGov] = useState<string>(defaultAddress?.governorate || 'Cairo');
  const [homeAddress, setHomeAddress] = useState<string>(
    defaultAddress ? `${defaultAddress.streetAddress}, ${defaultAddress.city}` : '',
  );
  const [notes, setNotes] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<SalonBooking | null>(null);
  const scheduleSectionRef = useRef<HTMLElement | null>(null);
  const reviewsSectionRef = useRef<HTMLDivElement | null>(null);

  const selectedSalonStats = useMemo(
    () => (selectedSalon ? getSalonMenuStats(selectedSalon) : null),
    [selectedSalon],
  );

  const selectedSalonRatingSummary = useMemo(
    () => (selectedSalon ? computeSalonRatingSummary(reviews, selectedSalon.id) : null),
    [reviews, selectedSalon],
  );

  const filteredSalons = useMemo(
    () => filterSalons(salons, { search, specialty, governorate, homeServiceOnly }),
    [governorate, homeServiceOnly, salons, search, specialty],
  );

  const myUpcomingCount = useMemo(
    () =>
      salonBookings.filter(
        (b) =>
          b.customerUid === currentUser.uid &&
          (b.status === 'Confirmed' || b.status === 'Pending'),
      ).length,
    [currentUser.uid, salonBookings],
  );

  const activeService = useMemo(() => {
    if (!selectedSalon) return null;
    return (
      selectedSalon.services.find((srv) => srv.id === selectedServiceId) ??
      selectedSalon.services[0] ??
      null
    );
  }, [selectedSalon, selectedServiceId]);

  const totalEgp = useMemo(() => {
    if (!selectedSalon || !activeService) return 0;
    return computeSalonBookingTotal(
      activeService.priceEgp,
      visitMode,
      selectedSalon.homeServiceFeeEgp,
    );
  }, [activeService, selectedSalon, visitMode]);

  const openSalonBooking = (salon: Salon, preselectedServiceId?: string) => {
    setSelectedSalonId(salon.id);
    setSelectedServiceId(preselectedServiceId ?? salon.services[0]?.id ?? '');
    setVisitMode('In-Salon');
    setSpecialistName(salon.specialists[0] ?? '');
    const defaultDate = upcomingDates[1]?.iso ?? upcomingDates[0].iso;
    setAppointmentDate(defaultDate);
    const firstFree = salon.timeSlots.find(
      (slot) => !isSalonSlotBooked(salonBookings, salon.id, defaultDate, slot),
    );
    setTimeSlot(firstFree ?? '');
    setConfirmedBooking(null);
    setFormError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSalonOnMap = (salonId: string) => {
    setSelectedSalonId(null);
    setConfirmedBooking(null);
    setFocusedMapSalonId(salonId);
    setDirectoryView('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDateChange = (nextDate: string) => {
    setAppointmentDate(nextDate);
    setFormError(null);
    if (selectedSalon && timeSlot && isSalonSlotBooked(salonBookings, selectedSalon.id, nextDate, timeSlot)) {
      const nextFree = selectedSalon.timeSlots.find(
        (slot) => !isSalonSlotBooked(salonBookings, selectedSalon.id, nextDate, slot),
      );
      setTimeSlot(nextFree ?? '');
    }
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSalon || !activeService) return;
    if (!timeSlot) {
      setFormError(
        locale === 'ar'
          ? 'يرجى اختيار وقت متاح للموعد.'
          : 'Please select an available time slot.',
      );
      return;
    }

    setSubmitting(true);
    setFormError(null);
    const res = await bookSalonAppointment({
      salonId: selectedSalon.id,
      serviceId: activeService.id,
      specialistName: specialistName || undefined,
      appointmentDate,
      timeSlot,
      visitMode,
      customerName,
      customerPhone,
      governorate: visitMode === 'Home Service' ? homeGov : selectedSalon.governorate,
      homeAddress: visitMode === 'Home Service' ? homeAddress : undefined,
      notes: notes.trim() || undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Could not complete booking.');
      return;
    }

    if (res.booking) {
      setConfirmedBooking(res.booking);
      setNotes('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Confirmation Receipt View
  if (confirmedBooking && selectedSalon) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white border border-[#EADDE0] rounded-3xl p-8 sm:p-10 space-y-6">
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                confirmedBooking.status === 'Pending'
                  ? 'bg-[#FBF6EE] text-[#8A5A19]'
                  : 'bg-[#EFF7F4] text-[#2F6F5E]'
              }`}
            >
              {confirmedBooking.status === 'Pending' ? (
                <Clock className="w-6 h-6" />
              ) : (
                <CheckCircle2 className="w-6 h-6" />
              )}
            </div>
            <div className="space-y-1">
              <p
                className={`text-xs font-semibold uppercase tracking-[0.16em] ${
                  confirmedBooking.status === 'Pending' ? 'text-[#8A5A19]' : 'text-[#2F6F5E]'
                }`}
              >
                {confirmedBooking.status === 'Pending'
                  ? locale === 'ar'
                    ? 'طلب حجز قيد الانتظار'
                    : 'BOOKING REQUEST PENDING'
                  : locale === 'ar'
                    ? 'تم تأكيد الموعد'
                    : 'APPOINTMENT CONFIRMED'}
              </p>
              <h1 className="font-serif text-3xl text-[#23191C]">
                {confirmedBooking.status === 'Pending'
                  ? locale === 'ar'
                    ? 'تم استلام طلب الزيارة المنزلية'
                    : 'Your home-service request is pending confirmation'
                  : locale === 'ar'
                    ? 'حجزك مؤكد في جلوولي'
                    : 'Your salon visit is booked'}
              </h1>
              <p className="text-sm text-[#6E6165]">
                {locale === 'ar' ? 'رقم الحجز المرجعي:' : 'Booking reference:'}{' '}
                <strong className="font-mono text-[#5B1D30]">{confirmedBooking.id}</strong>
                {' · '}
                {locale === 'ar'
                  ? 'تذكير الموعد مفعّل تلقائياً في حجوزاتي.'
                  : 'Appointment reminder enabled in My Bookings.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#F2E6E9] text-sm">
            <div className="space-y-1">
              <p className="text-xs text-[#8C6D76]">{locale === 'ar' ? 'الصالون' : 'Partner Salon'}</p>
              <p className="font-serif text-base font-semibold text-[#23191C]">
                {locale === 'ar' ? selectedSalon.nameAr : selectedSalon.nameEn}
              </p>
              <p className="text-xs text-[#6E6165]">{confirmedBooking.locationLabel}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[#8C6D76]">{locale === 'ar' ? 'الخدمة المختارة' : 'Selected Service'}</p>
              <p className="font-semibold text-[#23191C]">{confirmedBooking.serviceName}</p>
              <p className="text-xs text-[#6E6165] tabular-nums">
                {formatDuration(confirmedBooking.durationMins, locale)} ·{' '}
                {confirmedBooking.visitMode === 'Home Service'
                  ? locale === 'ar'
                    ? 'خدمة منزلية'
                    : 'Home Service'
                  : locale === 'ar'
                    ? 'داخل الصالون'
                    : 'In-Salon Visit'}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[#8C6D76]">{locale === 'ar' ? 'التاريخ والوقت' : 'Date & Time'}</p>
              <p className="font-semibold text-[#23191C] tabular-nums">
                {confirmedBooking.appointmentDate} · {confirmedBooking.timeSlot}
              </p>
              {confirmedBooking.specialistName && (
                <p className="text-xs text-[#6E6165]">
                  {locale === 'ar' ? 'الأخصائية:' : 'Specialist:'} {confirmedBooking.specialistName}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[#8C6D76]">{locale === 'ar' ? 'الإجمالي (الدفع عند الزيارة)' : 'Estimated Total (Pay at Visit)'}</p>
              <p className="text-xl font-bold text-[#5B1D30] tabular-nums">
                {formatEGP(confirmedBooking.priceEgp, locale)}
              </p>
              <p className="text-xs text-[#6E6165]">
                {confirmedBooking.customerName} · {confirmedBooking.customerPhone}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#F2E6E9] flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate({ page: 'account', tab: 'bookings' })}
              className="px-6 py-3 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] transition-colors"
            >
              {locale === 'ar' ? 'عرض حجوزاتي والتذكيرات' : 'View My Bookings'}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmedBooking(null);
                setSelectedSalonId(null);
              }}
              className="px-6 py-3 rounded-xl border border-[#EADDE0] text-sm font-semibold text-[#23191C] hover:bg-[#FCF5F6] transition-colors"
            >
              {locale === 'ar' ? 'تصفح المزيد من الصالونات' : 'Browse More Salons'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Interactive Salon Appointment Booking View
  if (selectedSalon && activeService) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <button
          type="button"
          onClick={() => {
            setSelectedSalonId(null);
            setFormError(null);
          }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#5B1D30] hover:text-[#B95B6E] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{locale === 'ar' ? 'العودة إلى جميع الصالونات' : 'Back to Partner Salons'}</span>
        </button>

        {/* Salon Profile Editorial Header */}
        <div className="bg-white border border-[#EADDE0] rounded-3xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 aspect-[4/3] lg:aspect-auto bg-[#F8EFEF]">
              <SmartImage
                src={selectedSalon.imageUrl}
                alt={selectedSalon.nameEn}
                className="w-full h-full lg:h-full object-cover"
              />
            </div>
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
                  {selectedSalon.specialties.map((sp) => getSalonSpecialtyLabel(sp, locale)).join(' · ')}
                </p>
                <h1 className="font-serif text-3xl sm:text-4xl text-[#23191C] text-balance">
                  {locale === 'ar' ? selectedSalon.nameAr : selectedSalon.nameEn}
                </h1>
                <p className="text-sm text-[#55474B] leading-relaxed">
                  {locale === 'ar' ? selectedSalon.descriptionAr : selectedSalon.descriptionEn}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#F2E6E9] text-xs text-[#55474B]">
                <div className="space-y-1.5">
                  <p className="flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 text-[#B95B6E] shrink-0 mt-0.5" />
                    <span>{locale === 'ar' ? selectedSalon.addressAr : selectedSalon.addressEn}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 ps-5">
                    <button
                      type="button"
                      onClick={() => openSalonOnMap(selectedSalon.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5B1D30] hover:text-[#B95B6E] transition-colors"
                    >
                      <MapIcon className="w-3 h-3" />
                      <span>{locale === 'ar' ? 'عرض على الخريطة' : 'View on Map'}</span>
                    </button>
                    <a
                      href={getSalonDirectionsUrl(selectedSalon)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5B1D30] hover:text-[#B95B6E] transition-colors"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>{locale === 'ar' ? 'الاتجاهات' : 'Directions'}</span>
                      <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                    </a>
                  </div>
                </div>
                <p className="flex items-start gap-1.5">
                  <Clock className="w-4 h-4 text-[#B95B6E] shrink-0 mt-0.5" />
                  <span>{selectedSalon.businessHours}</span>
                </p>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="flex items-center gap-0.5"
                      aria-label={`${(selectedSalonRatingSummary && selectedSalonRatingSummary.totalCount > 0 ? selectedSalonRatingSummary.averageRating : selectedSalon.rating).toFixed(1)} out of 5 stars`}
                    >
                      {[1, 2, 3, 4, 5].map((s) => {
                        const avg =
                          selectedSalonRatingSummary && selectedSalonRatingSummary.totalCount > 0
                            ? selectedSalonRatingSummary.averageRating
                            : selectedSalon.rating;
                        return (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= Math.round(avg)
                                ? 'fill-[#C98A5B] text-[#C98A5B]'
                                : 'text-[#E3D3D7]'
                            }`}
                          />
                        );
                      })}
                    </div>
                    <span className="font-semibold text-[#23191C] tabular-nums">
                      {(selectedSalonRatingSummary && selectedSalonRatingSummary.totalCount > 0
                        ? selectedSalonRatingSummary.averageRating
                        : selectedSalon.rating
                      ).toFixed(1)}{' '}
                      / 5.0
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        reviewsSectionRef.current?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        })
                      }
                      className="text-[11px] font-semibold text-[#5B1D30] hover:text-[#B95B6E] hover:underline tabular-nums whitespace-nowrap"
                    >
                      {(() => {
                        const count =
                          selectedSalonRatingSummary && selectedSalonRatingSummary.totalCount > 0
                            ? selectedSalonRatingSummary.totalCount
                            : selectedSalon.reviewCount;
                        return locale === 'ar'
                          ? `(${count} تقييم · عرض الآراء)`
                          : `(${count} ${count === 1 ? 'review' : 'reviews'} · Read all)`;
                      })()}
                    </button>
                  </div>
                  <p className="inline-flex items-center gap-1.5 text-[#6E6165] tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-[#B95B6E]" />
                    {selectedSalon.phone}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Salon Service Menu Overview Strip */}
          {selectedSalonStats && (
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[#F2E6E9] bg-[#FCF9F7] border-t border-[#EADDE0]">
              <div className="px-6 py-4">
                <p className="text-[11px] text-[#7D6B70]">
                  {locale === 'ar' ? 'عدد الخدمات في القائمة' : 'Menu Treatments'}
                </p>
                <p className="font-serif text-lg font-semibold text-[#23191C] tabular-nums mt-0.5">
                  {selectedSalonStats.serviceCount}{' '}
                  {locale === 'ar' ? 'خدمات متاحة' : 'Services'}
                </p>
              </div>
              <div className="px-6 py-4">
                <p className="text-[11px] text-[#7D6B70]">
                  {locale === 'ar' ? 'نطاق الأسعار' : 'Price Range'}
                </p>
                <p className="font-serif text-lg font-semibold text-[#5B1D30] tabular-nums mt-0.5">
                  {formatEGP(selectedSalonStats.minPriceEgp, locale)} –{' '}
                  {formatEGP(selectedSalonStats.maxPriceEgp, locale)}
                </p>
              </div>
              <div className="px-6 py-4">
                <p className="text-[11px] text-[#7D6B70]">
                  {locale === 'ar' ? 'المدة المقدرة للجلسات' : 'Estimated Duration'}
                </p>
                <p className="font-serif text-lg font-semibold text-[#23191C] tabular-nums mt-0.5">
                  {formatDuration(selectedSalonStats.minDurationMins, locale)} –{' '}
                  {formatDuration(selectedSalonStats.maxDurationMins, locale)}
                </p>
              </div>
              <div className="px-6 py-4">
                <p className="text-[11px] text-[#7D6B70]">
                  {locale === 'ar' ? 'خيارات الزيارة' : 'Visit Options'}
                </p>
                <p className="font-serif text-lg font-semibold text-[#23191C] mt-0.5">
                  {selectedSalon.homeServiceAvailable
                    ? locale === 'ar'
                      ? 'داخل الصالون والمنزل'
                      : 'In-Salon & Home'
                    : locale === 'ar'
                      ? 'داخل الصالون فقط'
                      : 'In-Salon Only'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Detailed Service Menu + Scheduling & Sticky Reservation Summary */}
        <form onSubmit={handleConfirmBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Detailed Service Menu with Category Tabs, Search, Sort, Pricing & Estimated Duration */}
            <SalonServiceMenu
              salon={selectedSalon}
              locale={locale}
              selectedServiceId={activeService.id}
              onSelectService={(srv) => {
                setSelectedServiceId(srv.id);
                setFormError(null);
              }}
              onJumpToSchedule={() => {
                scheduleSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />

            {/* Step 2: Visit Mode & Specialist */}
            <section
              ref={scheduleSectionRef}
              className="bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-5 scroll-mt-24"
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B95B6E]">
                  {locale === 'ar' ? 'الخطوة 2' : 'STEP 2'}
                </p>
                <h2 className="font-serif text-2xl text-[#23191C]">
                  {locale === 'ar' ? 'مكان الزيارة والأخصائية' : 'Visit Mode & Specialist'}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setVisitMode('In-Salon')}
                  className={`p-4 rounded-xl border text-start transition-colors flex items-start gap-3 ${
                    visitMode === 'In-Salon'
                      ? 'border-[#5B1D30] bg-[#FCF5F6]'
                      : 'border-[#EADDE0] hover:border-[#CFA6B0]'
                  }`}
                >
                  <Scissors className="w-4 h-4 text-[#5B1D30] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#23191C]">
                      {locale === 'ar' ? 'داخل الصالون' : 'In-Salon Visit'}
                    </p>
                    <p className="text-xs text-[#6E6165] mt-0.5">
                      {selectedSalon.city}, {selectedSalon.governorate}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={!selectedSalon.homeServiceAvailable}
                  onClick={() => setVisitMode('Home Service')}
                  className={`p-4 rounded-xl border text-start transition-colors flex items-start gap-3 ${
                    !selectedSalon.homeServiceAvailable
                      ? 'border-[#F0E6E8] bg-[#FAF7F8] opacity-55 cursor-not-allowed'
                      : visitMode === 'Home Service'
                        ? 'border-[#5B1D30] bg-[#FCF5F6]'
                        : 'border-[#EADDE0] hover:border-[#CFA6B0]'
                  }`}
                >
                  <Home className="w-4 h-4 text-[#5B1D30] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#23191C]">
                      {locale === 'ar' ? 'خدمة منزلية' : 'Home Service'}
                    </p>
                    <p className="text-xs text-[#6E6165] mt-0.5 tabular-nums">
                      {selectedSalon.homeServiceAvailable
                        ? `+ ${formatEGP(selectedSalon.homeServiceFeeEgp, locale)} ${
                            locale === 'ar' ? 'رسوم زيارة' : 'visit fee'
                          }`
                        : locale === 'ar'
                          ? 'غير متاحة لهذا الصالون'
                          : 'In-salon only'}
                    </p>
                  </div>
                </button>
              </div>

              {visitMode === 'Home Service' && selectedSalon.homeServiceAvailable && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <select
                    value={homeGov}
                    onChange={(e) => setHomeGov(e.target.value)}
                    aria-label="Governorate for home visit"
                    className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
                  >
                    {EGYPT_GOVERNORATES.map((g) => (
                      <option key={g.en} value={g.en}>
                        {locale === 'ar' ? g.ar : g.en}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    placeholder={
                      locale === 'ar'
                        ? 'العنوان التفصيلي للزيارة المنزلية *'
                        : 'Full street address, building & apartment *'
                    }
                    value={homeAddress}
                    onChange={(e) => setHomeAddress(e.target.value)}
                    className="sm:col-span-2 px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#55474B] flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#B95B6E]" />
                  <span>{locale === 'ar' ? 'اختيار الأخصائية (اختياري)' : 'Preferred Specialist (Optional)'}</span>
                </label>
                <select
                  value={specialistName}
                  onChange={(e) => setSpecialistName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
                >
                  <option value="">
                    {locale === 'ar' ? 'أي أخصائية متاحة' : 'Any Available Specialist'}
                  </option>
                  {selectedSalon.specialists.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* Step 3: Date & Time Slot */}
            <section className="bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B95B6E]">
                    {locale === 'ar' ? 'الخطوة 3' : 'STEP 3'}
                  </p>
                  <h2 className="font-serif text-2xl text-[#23191C]">
                    {locale === 'ar' ? 'التاريخ والوقت المتاح' : 'Select Date & Time'}
                  </h2>
                </div>
                <input
                  type="date"
                  min={upcomingDates[0].iso}
                  value={appointmentDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  aria-label="Pick appointment date"
                  className="px-3 py-2 text-xs font-medium bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C] tabular-nums"
                />
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {upcomingDates.map((d) => {
                  const active = appointmentDate === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => handleDateChange(d.iso)}
                      className={`py-2.5 px-2 rounded-xl border text-center transition-colors ${
                        active
                          ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                          : 'bg-[#FCF9F7] text-[#23191C] border-[#EADDE0] hover:border-[#B95B6E]'
                      }`}
                    >
                      <p className={`text-[10px] ${active ? 'text-[#F2C5CF]' : 'text-[#7D6B70]'}`}>
                        {locale === 'ar' ? d.weekdayAr : d.weekdayEn}
                      </p>
                      <p className="text-base font-bold tabular-nums leading-tight mt-0.5">{d.dayNum}</p>
                      <p className={`text-[10px] ${active ? 'text-white/80' : 'text-[#8C6D76]'}`}>
                        {locale === 'ar' ? d.monthAr : d.monthEn}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#55474B] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#B95B6E]" />
                  <span>{locale === 'ar' ? 'المواعيد المتاحة' : 'Available Time Slots'}</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {selectedSalon.timeSlots.map((slot) => {
                    const booked = isSalonSlotBooked(
                      salonBookings,
                      selectedSalon.id,
                      appointmentDate,
                      slot,
                    );
                    const active = timeSlot === slot && !booked;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={booked}
                        onClick={() => {
                          setTimeSlot(slot);
                          setFormError(null);
                        }}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-semibold tabular-nums transition-colors ${
                          booked
                            ? 'bg-[#F6F1F2] text-[#A99A9E] border-[#EFE5E7] line-through cursor-not-allowed'
                            : active
                              ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                              : 'bg-white text-[#23191C] border-[#EADDE0] hover:border-[#B95B6E]'
                        }`}
                      >
                        {slot}
                        {booked && (
                          <span className="block text-[10px] font-normal no-underline">
                            {locale === 'ar' ? 'محجوز' : 'Booked'}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Booking Summary & Contact Details */}
          <aside className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
            <div className="space-y-1 pb-4 border-b border-[#F2E6E9]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B95B6E]">
                {locale === 'ar' ? 'ملخص الحجز' : 'BOOKING SUMMARY'}
              </p>
              <h3 className="font-serif text-2xl text-[#23191C]">
                {locale === 'ar' ? selectedSalon.nameAr : selectedSalon.nameEn}
              </h3>
              <p className="text-sm font-semibold text-[#5B1D30] pt-1">
                {locale === 'ar' ? activeService.nameAr : activeService.nameEn}
              </p>
              <p className="text-xs text-[#6E6165] tabular-nums">
                {getSalonSpecialtyLabel(activeService.specialty, locale)} ·{' '}
                {locale === 'ar' ? 'المدة المقدرة:' : 'Est.'}{' '}
                {formatDuration(activeService.durationMins, locale)}
              </p>
            </div>

            <div className="space-y-2 text-xs text-[#55474B] pb-4 border-b border-[#F2E6E9]">
              <div className="flex items-center justify-between">
                <span>{locale === 'ar' ? 'التاريخ والوقت' : 'Date & Time'}</span>
                <strong className="text-[#23191C] tabular-nums">
                  {appointmentDate} · {timeSlot || (locale === 'ar' ? 'اختر وقتاً' : 'Select slot')}
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span>{locale === 'ar' ? 'نوع الزيارة' : 'Visit Mode'}</span>
                <strong className="text-[#23191C]">
                  {visitMode === 'Home Service'
                    ? locale === 'ar'
                      ? 'خدمة منزلية'
                      : 'Home Service'
                    : locale === 'ar'
                      ? 'داخل الصالون'
                      : 'In-Salon'}
                </strong>
              </div>
              {specialistName && (
                <div className="flex items-center justify-between">
                  <span>{locale === 'ar' ? 'الأخصائية' : 'Specialist'}</span>
                  <strong className="text-[#23191C]">{specialistName}</strong>
                </div>
              )}
            </div>

            {/* Guest Contact Details */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#55474B] mb-1">
                  {locale === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#55474B] mb-1">
                  {locale === 'ar' ? 'رقم الهاتف للتأكيد *' : 'Mobile Phone *'}
                </label>
                <input
                  type="tel"
                  required
                  maxLength={40}
                  placeholder="+20 10..."
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#55474B] mb-1">
                  {locale === 'ar' ? 'ملاحظات إضافية (اختياري)' : 'Notes for the Salon (Optional)'}
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder={
                    locale === 'ar'
                      ? 'مثال: حساسية البشرة، نوع الشعر، أو طلبات خاصة...'
                      : 'e.g. Sensitive skin, hair length, or bridal prep preferences...'
                  }
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
                />
              </div>
            </div>

            {/* Price Breakdown */}
            <div className="space-y-2 pt-3 border-t border-[#F2E6E9] text-sm">
              <div className="flex items-center justify-between text-xs text-[#6E6165]">
                <span>{locale === 'ar' ? 'سعر الخدمة' : 'Service Price'}</span>
                <span className="tabular-nums">{formatEGP(activeService.priceEgp, locale)}</span>
              </div>
              {visitMode === 'Home Service' && selectedSalon.homeServiceAvailable && (
                <div className="flex items-center justify-between text-xs text-[#6E6165]">
                  <span>{locale === 'ar' ? 'رسوم الزيارة المنزلية' : 'Home Service Fee'}</span>
                  <span className="tabular-nums">
                    {formatEGP(selectedSalon.homeServiceFeeEgp, locale)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between font-bold text-base text-[#23191C] pt-2 border-t border-[#F4EAEB]">
                <span>{locale === 'ar' ? 'الإجمالي' : 'Total'}</span>
                <span className="text-[#5B1D30] tabular-nums">{formatEGP(totalEgp, locale)}</span>
              </div>
              <p className="text-[11px] text-[#7D6B70]">
                {locale === 'ar'
                  ? 'لا يتطلب دفع مسبق — الدفع عند الزيارة مع إمكانية الإلغاء المجاني.'
                  : 'No prepayment required — pay at the salon with free cancellation from your account.'}
              </p>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#A3293E] bg-[#FDF2F4] border border-[#EBC5CD] rounded-xl px-3.5 py-2.5">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? locale === 'ar'
                  ? 'جاري تأكيد الحجز...'
                  : 'Confirming Appointment...'
                : locale === 'ar'
                  ? 'تأكيد حجز الصالون'
                  : 'Confirm Salon Appointment'}
            </button>
          </aside>
        </form>

        {/* Live Average Star Rating & Specific Salon Reviews */}
        <div ref={reviewsSectionRef}>
          <SalonReviewsSection salon={selectedSalon} />
        </div>
      </div>
    );
  }

  // Discovery Directory View
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#EADDE0]">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B95B6E] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            {locale === 'ar' ? 'حجز الصالونات والسبا في مصر' : 'GLOWLY PARTNER SALONS & SPAS'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#23191C]">
            {locale === 'ar'
              ? 'احجزي موعدك في أفضل صالونات التجميل والسبا'
              : 'Book verified beauty salons, facial studios & bridal artists'}
          </h1>
          <p className="text-sm text-[#55474B] leading-relaxed">
            {locale === 'ar'
              ? 'تصفحي الصالونات الشريكة المعتمدة في القاهرة والجيزة، اختاري الخدمة والأخصائية والموعد المناسب — داخل الصالون أو بزيارة منزلية.'
              : 'Reserve instant appointments at curated ateliers in Cairo & Giza with transparent EGP pricing, specialist selection, and optional home service.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate({ page: 'account', tab: 'bookings' })}
          className="self-start md:self-auto px-5 py-2.5 rounded-xl bg-white border border-[#EADDE0] hover:border-[#B95B6E] text-xs font-semibold text-[#5B1D30] inline-flex items-center gap-2 shrink-0 whitespace-nowrap transition-colors"
        >
          <Calendar className="w-4 h-4 text-[#B95B6E]" />
          <span>{locale === 'ar' ? 'حجوزاتي' : 'My Bookings'}</span>
          {myUpcomingCount > 0 && (
            <span className="text-[#B95B6E] tabular-nums">({myUpcomingCount})</span>
          )}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#EADDE0] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#8C6D76] absolute start-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'ابحثي عن صالون، خدمة (سيشوار، هيدرافيشل، أظافر) أو منطقة...'
                  : 'Search salon, service (blowout, facial, nails), or area...'
              }
              className="w-full ps-10 pe-4 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              aria-label="Filter by governorate"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
            >
              <option value="All">{locale === 'ar' ? 'جميع المحافظات' : 'All Governorates'}</option>
              <option value="Cairo">{locale === 'ar' ? 'القاهرة' : 'Cairo'}</option>
              <option value="Giza">{locale === 'ar' ? 'الجيزة' : 'Giza'}</option>
            </select>
          </div>

          <label className="md:col-span-4 flex items-center gap-2.5 text-xs font-medium text-[#43373A] cursor-pointer px-2">
            <input
              type="checkbox"
              checked={homeServiceOnly}
              onChange={(e) => setHomeServiceOnly(e.target.checked)}
              className="rounded border-[#CFA6B0] text-[#5B1D30] focus:ring-[#5B1D30]"
            />
            <span>
              {locale === 'ar'
                ? 'صالونات توفر خدمة منزلية فقط'
                : 'Home Service Available Only'}
            </span>
          </label>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSpecialty('All')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                specialty === 'All'
                  ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                  : 'bg-[#FCF9F7] text-[#55474B] border-[#EADDE0] hover:border-[#B95B6E]'
              }`}
            >
              {locale === 'ar' ? 'الكل' : 'All Specialties'}
            </button>
            {SALON_SPECIALTIES.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpecialty(sp)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  specialty === sp
                    ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                    : 'bg-[#FCF9F7] text-[#55474B] border-[#EADDE0] hover:border-[#B95B6E]'
                }`}
              >
                {getSalonSpecialtyLabel(sp, locale)}
              </button>
            ))}
          </div>

          {/* Segmented Directory / Map View Switcher */}
          <div
            role="group"
            aria-label={locale === 'ar' ? 'طريقة عرض الصالونات' : 'Salon view mode'}
            className="inline-flex items-center bg-[#FCF9F7] border border-[#EADDE0] rounded-xl p-1 shrink-0 self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setDirectoryView('grid')}
              aria-pressed={directoryView === 'grid'}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                directoryView === 'grid'
                  ? 'bg-[#5B1D30] text-white shadow-xs'
                  : 'text-[#55474B] hover:text-[#23191C]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'قائمة' : 'Grid View'}</span>
            </button>
            <button
              type="button"
              onClick={() => setDirectoryView('map')}
              aria-pressed={directoryView === 'map'}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                directoryView === 'map'
                  ? 'bg-[#5B1D30] text-white shadow-xs'
                  : 'text-[#55474B] hover:text-[#23191C]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'خريطة الصالونات' : 'Map View'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Partner Salons Grid or Interactive Map View */}
      {filteredSalons.length === 0 ? (
        <div className="bg-white border border-[#EADDE0] rounded-2xl p-12 text-center space-y-3">
          <Scissors className="w-8 h-8 text-[#B95B6E] mx-auto" />
          <p className="font-serif text-xl text-[#23191C]">
            {locale === 'ar' ? 'لا توجد صالونات مطابقة للبحث' : 'No partner salons match your filters'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSpecialty('All');
              setGovernorate('All');
              setHomeServiceOnly(false);
            }}
            className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold"
          >
            {locale === 'ar' ? 'إعادة ضبط الفلاتر' : 'Reset Filters'}
          </button>
        </div>
      ) : directoryView === 'map' ? (
        <SalonsMapView
          salons={filteredSalons}
          locale={locale}
          initialFocusedSalonId={focusedMapSalonId}
          onBookSalon={(salon) => openSalonBooking(salon)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredSalons.map((salon) => {
            const minPrice = Math.min(...salon.services.map((s) => s.priceEgp));
            return (
              <article
                key={salon.id}
                className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden hover:border-[#CFA6B0] hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[16/10] bg-[#F8EFEF] overflow-hidden">
                    <SmartImage
                      src={salon.imageUrl}
                      alt={salon.nameEn}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="p-6 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B95B6E]">
                          {salon.specialties
                            .map((sp) => getSalonSpecialtyLabel(sp, locale))
                            .join(' · ')}
                        </p>
                        <h2 className="font-serif text-2xl text-[#23191C] mt-0.5">
                          {locale === 'ar' ? salon.nameAr : salon.nameEn}
                        </h2>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#23191C] tabular-nums shrink-0 mt-1">
                        <Star className="w-3.5 h-3.5 fill-[#C98A5B] text-[#C98A5B]" />
                        {salon.rating.toFixed(1)} ({salon.reviewCount})
                      </span>
                    </div>

                    <p className="text-xs text-[#6E6165] flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#B95B6E]" />
                        {salon.city}, {salon.governorate}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#B95B6E]" />
                        {salon.businessHours}
                      </span>
                      {salon.homeServiceAvailable && (
                        <span className="inline-flex items-center gap-1 text-[#2F6F5E] font-medium">
                          <Home className="w-3.5 h-3.5" />
                          {locale === 'ar' ? 'خدمة منزلية متاحة' : 'Home Service'}
                        </span>
                      )}
                    </p>

                    <p className="text-xs text-[#55474B] leading-relaxed line-clamp-2">
                      {locale === 'ar' ? salon.descriptionAr : salon.descriptionEn}
                    </p>

                    {/* Preview Services Menu */}
                    <div className="pt-2.5 border-t border-[#F4EAEB] space-y-2">
                      {salon.services.slice(0, 3).map((srv) => (
                        <div
                          key={srv.id}
                          className="flex items-center justify-between text-xs gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => openSalonBooking(salon, srv.id)}
                            className="text-[#23191C] hover:text-[#5B1D30] hover:underline truncate text-start"
                          >
                            {locale === 'ar' ? srv.nameAr : srv.nameEn}{' '}
                            <span className="text-[#8C6D76] tabular-nums">
                              · {formatDuration(srv.durationMins, locale)}
                            </span>
                          </button>
                          <span className="font-semibold text-[#5B1D30] tabular-nums shrink-0">
                            {formatEGP(srv.priceEgp, locale)}
                          </span>
                        </div>
                      ))}
                      {salon.services.length > 3 && (
                        <button
                          type="button"
                          onClick={() => openSalonBooking(salon)}
                          className="text-[11px] font-semibold text-[#B95B6E] hover:text-[#5B1D30] hover:underline pt-0.5"
                        >
                          {locale === 'ar'
                            ? `+ ${salon.services.length - 3} خدمات إضافية في القائمة الكاملة`
                            : `+ ${salon.services.length - 3} more services in full menu`}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 bg-[#FCF9F7] border-t border-[#F2E6E9] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#6E6165] tabular-nums">
                    {locale === 'ar' ? 'تبدأ من' : 'Starting from'}{' '}
                    <strong className="text-sm text-[#23191C]">
                      {formatEGP(minPrice, locale)}
                    </strong>{' '}
                    · {salon.services.length} {locale === 'ar' ? 'خدمات' : 'services'}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openSalonOnMap(salon.id)}
                      className="px-3.5 py-2.5 rounded-xl border border-[#EADDE0] bg-white text-[#5B1D30] text-xs font-semibold hover:border-[#B95B6E] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#B95B6E]" />
                      <span>{locale === 'ar' ? 'على الخريطة' : 'Map'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openSalonBooking(salon)}
                      className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{locale === 'ar' ? 'عرض القائمة والحجز' : 'View Menu & Book'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
