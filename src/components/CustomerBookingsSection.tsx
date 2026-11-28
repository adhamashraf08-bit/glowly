import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  Plus,
  RotateCcw,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react';
import { getSalonBookingStatusLabel } from '../shared/i18n';
import type { Locale, Salon, SalonBooking, SalonBookingStatus } from '../shared/marketplaceTypes';
import {
  buildBookingCalendarIcs,
  filterAndSortSalonBookings,
  formatDuration,
  formatEGP,
  getBookingCountdown,
  getSalonDirectionsUrl,
  getUpcomingSalonReminders,
  summarizeSalonBookings,
  type BookingFilterTab,
} from '../utils/marketplaceLogic';

interface CustomerBookingsSectionProps {
  bookings: SalonBooking[];
  salons: Salon[];
  locale: Locale;
  onBookNew: () => void;
  onRebook: (salonId: string) => void;
  onCancelBooking: (bookingId: string) => Promise<void>;
  onToggleReminder: (bookingId: string) => Promise<void>;
}

const BOOKING_STAGES: SalonBookingStatus[] = ['Pending', 'Confirmed', 'Completed'];

function getStatusVisual(status: SalonBookingStatus) {
  switch (status) {
    case 'Pending':
      return {
        icon: Clock,
        textColor: 'text-[#8A5A19]',
        iconColor: 'text-[#B87A24]',
        surface: 'bg-[#FBF6EE] border-[#EDE0CC]',
      };
    case 'Confirmed':
      return {
        icon: CheckCircle2,
        textColor: 'text-[#255C4D]',
        iconColor: 'text-[#2F6F5E]',
        surface: 'bg-[#F2F8F5] border-[#D7E8E1]',
      };
    case 'Completed':
      return {
        icon: Sparkles,
        textColor: 'text-[#5B1D30]',
        iconColor: 'text-[#B95B6E]',
        surface: 'bg-[#FAF4F5] border-[#EADDE0]',
      };
    case 'Cancelled':
      return {
        icon: XCircle,
        textColor: 'text-[#8F2438]',
        iconColor: 'text-[#A3293E]',
        surface: 'bg-[#FDF4F6] border-[#EED6DB]',
      };
  }
}

export function CustomerBookingsSection({
  bookings,
  salons,
  locale,
  onBookNew,
  onRebook,
  onCancelBooking,
  onToggleReminder,
}: CustomerBookingsSectionProps) {
  const [statusFilter, setStatusFilter] = useState<BookingFilterTab>('All');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);

  const now = useMemo(() => new Date(), []);

  const salonById = useMemo(() => {
    const map = new Map<string, Salon>();
    for (const s of salons) map.set(s.id, s);
    return map;
  }, [salons]);

  const summary = useMemo(() => summarizeSalonBookings(bookings, now), [bookings, now]);
  const upcomingReminders = useMemo(() => getUpcomingSalonReminders(bookings, now), [bookings, now]);
  const filteredBookings = useMemo(
    () => filterAndSortSalonBookings(bookings, statusFilter),
    [bookings, statusFilter],
  );

  const handleDownloadIcs = (booking: SalonBooking) => {
    const icsContent = buildBookingCalendarIcs(booking);
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `glowly-booking-${booking.id}.ics`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleConfirmCancel = async (bookingId: string) => {
    setBusyBookingId(bookingId);
    try {
      await onCancelBooking(bookingId);
      setConfirmCancelId(null);
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleToggleReminderClick = async (bookingId: string) => {
    setBusyBookingId(bookingId);
    try {
      await onToggleReminder(bookingId);
    } finally {
      setBusyBookingId(null);
    }
  };

  const filterTabs: { id: BookingFilterTab; label: string; count: number }[] = [
    { id: 'All', label: locale === 'ar' ? 'الكل' : 'All', count: summary.total },
    { id: 'Pending', label: getSalonBookingStatusLabel('Pending', locale), count: summary.pending },
    { id: 'Confirmed', label: getSalonBookingStatusLabel('Confirmed', locale), count: summary.confirmed },
    { id: 'Completed', label: getSalonBookingStatusLabel('Completed', locale), count: summary.completed },
    { id: 'Cancelled', label: getSalonBookingStatusLabel('Cancelled', locale), count: summary.cancelled },
  ];

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B95B6E]">
            {locale === 'ar' ? 'المواعيد والتذكيرات' : 'APPOINTMENTS & REMINDERS'}
          </p>
          <h2 className="font-serif text-3xl text-[#23191C]">
            {locale === 'ar' ? 'حجوزاتي' : 'My Bookings'}
          </h2>
          <p className="text-sm text-[#6E6165]">
            {locale === 'ar'
              ? 'تابعي حالة مواعيد الصالون والزيارات المنزلية، وأديري تذكيرات المواعيد القادمة.'
              : 'Track pending, confirmed, and completed salon visits alongside your upcoming appointment reminders.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onBookNew}
          className="self-start sm:self-auto px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{locale === 'ar' ? 'حجز موعد جديد' : 'Book New Salon Visit'}</span>
        </button>
      </div>

      {/* Hairline-divided 4-column status & reminder summary */}
      <div className="bg-white border border-[#EADDE0] rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[#F2E6E9]">
        <div className="p-5 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6D76]">
            {getSalonBookingStatusLabel('Pending', locale)}
          </p>
          <p className="font-serif text-3xl text-[#8A5A19] tabular-nums">{summary.pending}</p>
          <p className="text-xs text-[#6E6165]">
            {locale === 'ar' ? 'بانتظار تأكيد الصالون' : 'Awaiting salon confirmation'}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6D76]">
            {getSalonBookingStatusLabel('Confirmed', locale)}
          </p>
          <p className="font-serif text-3xl text-[#255C4D] tabular-nums">{summary.confirmed}</p>
          <p className="text-xs text-[#6E6165]">
            {locale === 'ar' ? 'مواعيد مؤكدة ومجدولة' : 'Confirmed & scheduled'}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6D76]">
            {getSalonBookingStatusLabel('Completed', locale)}
          </p>
          <p className="font-serif text-3xl text-[#5B1D30] tabular-nums">{summary.completed}</p>
          <p className="text-xs text-[#6E6165]">
            {locale === 'ar' ? 'زيارات مكتملة' : 'Completed salon visits'}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6D76]">
            {locale === 'ar' ? 'التذكيرات النشطة' : 'Active Reminders'}
          </p>
          <p className="font-serif text-3xl text-[#23191C] tabular-nums">
            {summary.activeRemindersCount}
            <span className="text-sm font-sans font-normal text-[#8C6D76]">
              {' '}
              / {summary.upcomingCount}
            </span>
          </p>
          <p className="text-xs text-[#6E6165]">
            {locale === 'ar' ? 'تنبيه قبل الموعد بساعتين' : '2-hour pre-visit alert'}
          </p>
        </div>
      </div>

      {/* Upcoming Appointment Reminders Panel */}
      <section
        aria-label={locale === 'ar' ? 'تذكيرات المواعيد القادمة' : 'Upcoming Appointment Reminders'}
        className="bg-[#FCF5F6] border border-[#EADDE0] rounded-2xl p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-[#5B1D30] shrink-0" />
            <div>
              <h3 className="font-serif text-xl text-[#23191C]">
                {locale === 'ar' ? 'تذكيرات المواعيد القادمة' : 'Upcoming Appointment Reminders'}
              </h3>
              <p className="text-xs text-[#6E6165]">
                {locale === 'ar'
                  ? 'يتم ترتيب مواعيدك القادمة حسب الأقرب مع إمكانية إضافة تذكير للتقويم.'
                  : 'Chronological schedule of your next appointments with one-tap reminder controls and calendar export.'}
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#5B1D30] tabular-nums">
            {upcomingReminders.length}{' '}
            {locale === 'ar' ? 'موعد قادم' : upcomingReminders.length === 1 ? 'upcoming visit' : 'upcoming visits'}
          </span>
        </div>

        {upcomingReminders.length === 0 ? (
          <div className="bg-white border border-[#EADDE0] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#6E6165]">
              {locale === 'ar'
                ? 'لا توجد مواعيد قادمة حالياً. احجزي زيارتك القادمة لتفعيل التذكيرات التلقائية.'
                : 'You have no upcoming salon appointments scheduled. Book a visit to enable automatic reminders.'}
            </p>
            <button
              type="button"
              onClick={onBookNew}
              className="px-4 py-2 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] whitespace-nowrap shrink-0"
            >
              {locale === 'ar' ? 'استكشاف الصالونات' : 'Explore Salons'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {upcomingReminders.map((booking) => {
              const countdown = getBookingCountdown(booking, now, locale);
              const reminderOn = booking.reminderEnabled ?? true;
              const matchedSalon = salonById.get(booking.salonId);
              const statusVisual = getStatusVisual(booking.status);
              const StatusIcon = statusVisual.icon;

              return (
                <div
                  key={`rem-${booking.id}`}
                  className="bg-white border border-[#EADDE0] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#B95B6E] tabular-nums">
                          {countdown.label} · {booking.appointmentDate}
                        </p>
                        <h4 className="font-serif text-lg text-[#23191C] mt-0.5 truncate">
                          {locale === 'ar' && matchedSalon ? matchedSalon.nameAr : booking.salonName}
                        </h4>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 whitespace-nowrap ${statusVisual.textColor}`}
                      >
                        <StatusIcon className={`w-3.5 h-3.5 ${statusVisual.iconColor}`} />
                        {getSalonBookingStatusLabel(booking.status, locale)}
                      </span>
                    </div>

                    <p className="text-sm font-medium text-[#3A2C30]">
                      {booking.serviceName}{' '}
                      <span className="text-xs font-normal text-[#7D6B70] tabular-nums">
                        · {formatDuration(booking.durationMins, locale)}
                      </span>
                    </p>

                    <p className="text-xs text-[#6E6165] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#B95B6E] shrink-0" />
                      <span className="truncate">
                        {booking.visitMode === 'Home Service'
                          ? locale === 'ar'
                            ? 'زيارة منزلية'
                            : 'Home Service'
                          : locale === 'ar'
                            ? 'داخل الصالون'
                            : 'In-Salon'}{' '}
                        · {booking.locationLabel}
                      </span>
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#F4EAEB] flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={busyBookingId === booking.id}
                      onClick={() => void handleToggleReminderClick(booking.id)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                        reminderOn
                          ? 'bg-[#F2F8F5] border-[#D7E8E1] text-[#255C4D] hover:bg-[#E7F3EE]'
                          : 'bg-[#FCF9F7] border-[#EADDE0] text-[#6E6165] hover:border-[#B95B6E]'
                      }`}
                    >
                      {reminderOn ? (
                        <Bell className="w-3.5 h-3.5" />
                      ) : (
                        <BellOff className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {reminderOn
                          ? locale === 'ar'
                            ? 'التذكير مفعّل'
                            : 'Reminder On'
                          : locale === 'ar'
                            ? 'التذكير متوقف'
                            : 'Reminder Paused'}
                      </span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadIcs(booking)}
                        className="px-3 py-1.5 rounded-lg border border-[#EADDE0] bg-white text-xs font-semibold text-[#5B1D30] hover:bg-[#FCF5F6] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                      >
                        <CalendarPlus className="w-3.5 h-3.5 text-[#B95B6E]" />
                        <span>{locale === 'ar' ? 'إضافة للتقويم' : 'Add to Calendar'}</span>
                      </button>

                      {booking.visitMode === 'In-Salon' && matchedSalon && (
                        <a
                          href={getSalonDirectionsUrl(matchedSalon)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg border border-[#EADDE0] bg-white text-xs font-semibold text-[#55474B] hover:border-[#B95B6E] hover:text-[#5B1D30] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                        >
                          <Navigation className="w-3.5 h-3.5 text-[#B95B6E]" />
                          <span>{locale === 'ar' ? 'الاتجاهات' : 'Directions'}</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Filter Bar for All Bookings */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EADDE0] pb-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Booking status filter">
          {filterTabs.map((item) => {
            const active = statusFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(item.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#5B1D30] text-white'
                    : 'bg-white border border-[#EADDE0] text-[#55474B] hover:border-[#B95B6E]'
                }`}
              >
                <span>{item.label}</span>
                <span className={`tabular-nums ${active ? 'text-[#F3D7DD]' : 'text-[#8C6D76]'}`}>
                  ({item.count})
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-[#7D6B70] tabular-nums">
          {locale === 'ar'
            ? `عرض ${filteredBookings.length} من ${bookings.length} حجز`
            : `Showing ${filteredBookings.length} of ${bookings.length} bookings`}
        </p>
      </div>

      {/* Bookings List */}
      {bookings.length === 0 ? (
        <div className="bg-white border border-[#EADDE0] rounded-2xl p-12 text-center space-y-3">
          <Calendar className="w-8 h-8 text-[#B95B6E] mx-auto" />
          <p className="font-serif text-xl text-[#23191C]">
            {locale === 'ar' ? 'لا توجد حجوزات صالون حالياً' : 'No salon bookings yet'}
          </p>
          <p className="text-xs text-[#6E6165] max-w-md mx-auto">
            {locale === 'ar'
              ? 'اكتشفي الصالونات المعتمدة في القاهرة والجيزة واحجزي موعدك القادم مع تذكيرات تلقائية.'
              : 'Discover verified salons and facial ateliers in Cairo & Giza and reserve your next visit with instant reminders.'}
          </p>
          <button
            type="button"
            onClick={onBookNew}
            className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120]"
          >
            {locale === 'ar' ? 'استكشفي الصالونات الشريكة' : 'Explore Partner Salons'}
          </button>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="bg-white border border-[#EADDE0] rounded-2xl p-10 text-center space-y-2">
          <p className="font-serif text-lg text-[#23191C]">
            {locale === 'ar'
              ? 'لا توجد حجوزات بهذه الحالة'
              : `No ${statusFilter.toLowerCase()} bookings`}
          </p>
          <button
            type="button"
            onClick={() => setStatusFilter('All')}
            className="text-xs font-semibold text-[#5B1D30] hover:underline"
          >
            {locale === 'ar' ? 'عرض جميع الحجوزات' : 'Show all bookings'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((booking) => {
            const matchedSalon = salonById.get(booking.salonId);
            const statusVisual = getStatusVisual(booking.status);
            const StatusIcon = statusVisual.icon;
            const countdown = getBookingCountdown(booking, now, locale);
            const isActionable = booking.status === 'Pending' || booking.status === 'Confirmed';
            const reminderOn = booking.reminderEnabled ?? true;
            const activeStageIndex = BOOKING_STAGES.indexOf(booking.status);
            const isConfirmingCancel = confirmCancelId === booking.id;

            return (
              <article
                key={booking.id}
                className="bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-5"
              >
                {/* Card Top Row */}
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="font-mono font-semibold text-[#5B1D30]">{booking.id}</span>
                      <span className="text-[#D4C2C6]">·</span>
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold ${statusVisual.textColor}`}
                      >
                        <StatusIcon className={`w-3.5 h-3.5 ${statusVisual.iconColor}`} />
                        <span>{getSalonBookingStatusLabel(booking.status, locale)}</span>
                      </span>
                      {isActionable && countdown.isUpcoming && (
                        <>
                          <span className="text-[#D4C2C6]">·</span>
                          <span className="font-semibold text-[#B95B6E] tabular-nums">
                            {countdown.label}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="font-serif text-2xl text-[#23191C]">
                      {locale === 'ar' && matchedSalon ? matchedSalon.nameAr : booking.salonName}
                    </h3>

                    <p className="text-sm font-semibold text-[#5B1D30]">
                      {booking.serviceName}{' '}
                      <span className="text-xs font-normal text-[#6E6165] tabular-nums">
                        · {formatDuration(booking.durationMins, locale)}
                      </span>
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#55474B] pt-0.5">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-[#B95B6E]" />
                        {booking.appointmentDate}
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#B95B6E]" />
                        {booking.timeSlot}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#B95B6E]" />
                        {booking.visitMode === 'Home Service'
                          ? locale === 'ar'
                            ? 'زيارة منزلية'
                            : 'Home Service'
                          : locale === 'ar'
                            ? 'داخل الصالون'
                            : 'In-Salon'}{' '}
                        · {booking.locationLabel}
                      </span>
                      {booking.specialistName && (
                        <span className="inline-flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-[#B95B6E]" />
                          {booking.specialistName}
                        </span>
                      )}
                    </div>

                    {booking.notes && (
                      <p className="text-xs text-[#7D6B70] italic pt-0.5">“{booking.notes}”</p>
                    )}
                  </div>

                  <div className="md:text-end shrink-0 space-y-1">
                    <p className="text-lg font-bold text-[#23191C] tabular-nums">
                      {formatEGP(booking.priceEgp, locale)}
                    </p>
                    <p className="text-[11px] text-[#8C6D76]">
                      {locale === 'ar' ? 'الدفع عند الزيارة' : 'Pay at appointment'}
                    </p>
                  </div>
                </div>

                {/* 3-Stage Appointment Status Progress (Pending -> Confirmed -> Completed) */}
                {activeStageIndex >= 0 && (
                  <div className="grid grid-cols-3 gap-3 pt-1">
                    {BOOKING_STAGES.map((stage, idx) => {
                      const reached = idx <= activeStageIndex;
                      return (
                        <div key={stage} className="space-y-1.5">
                          <div
                            className={`h-1 rounded-full transition-colors ${
                              reached ? 'bg-[#5B1D30]' : 'bg-[#EADDE0]'
                            }`}
                          />
                          <p
                            className={`text-[11px] ${
                              reached ? 'text-[#5B1D30] font-semibold' : 'text-[#9A8A8E]'
                            }`}
                          >
                            {getSalonBookingStatusLabel(stage, locale)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Card Footer Actions */}
                <div className="pt-4 border-t border-[#F4EAEB] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {isActionable && (
                      <button
                        type="button"
                        disabled={busyBookingId === booking.id}
                        onClick={() => void handleToggleReminderClick(booking.id)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                          reminderOn
                            ? 'bg-[#F2F8F5] border-[#D7E8E1] text-[#255C4D]'
                            : 'bg-white border-[#EADDE0] text-[#6E6165] hover:border-[#B95B6E]'
                        }`}
                      >
                        {reminderOn ? (
                          <Bell className="w-3.5 h-3.5" />
                        ) : (
                          <BellOff className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {reminderOn
                            ? locale === 'ar'
                              ? 'التذكير مفعّل (قبل ساعتين)'
                              : 'Reminder Active (2h prior)'
                            : locale === 'ar'
                              ? 'تفعيل التذكير'
                              : 'Enable Reminder'}
                        </span>
                      </button>
                    )}

                    {isActionable && (
                      <button
                        type="button"
                        onClick={() => handleDownloadIcs(booking)}
                        className="px-3 py-1.5 rounded-lg border border-[#EADDE0] bg-white text-xs font-semibold text-[#55474B] hover:border-[#B95B6E] hover:text-[#5B1D30] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                      >
                        <CalendarPlus className="w-3.5 h-3.5 text-[#B95B6E]" />
                        <span>{locale === 'ar' ? 'ملف التقويم (.ics)' : 'Add to Calendar'}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRebook(booking.salonId)}
                      className="px-3.5 py-1.5 rounded-lg border border-[#EADDE0] text-xs font-semibold text-[#5B1D30] hover:bg-[#FCF5F6] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{locale === 'ar' ? 'حجز مرة أخرى' : 'Rebook'}</span>
                    </button>

                    {isActionable && !isConfirmingCancel && (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(booking.id)}
                        className="px-3.5 py-1.5 rounded-lg border border-[#EBC5CD] text-xs font-semibold text-[#A3293E] hover:bg-[#FDF2F4] whitespace-nowrap shrink-0 transition-colors"
                      >
                        {locale === 'ar' ? 'إلغاء الحجز' : 'Cancel Booking'}
                      </button>
                    )}

                    {isActionable && isConfirmingCancel && (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyBookingId === booking.id}
                          onClick={() => void handleConfirmCancel(booking.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#A3293E] text-white text-xs font-semibold hover:bg-[#841E30] whitespace-nowrap shrink-0"
                        >
                          {locale === 'ar' ? 'تأكيد الإلغاء' : 'Confirm Cancel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="px-3 py-1.5 rounded-lg border border-[#EADDE0] text-xs font-semibold text-[#55474B] hover:bg-[#FCF5F6] whitespace-nowrap shrink-0"
                        >
                          {locale === 'ar' ? 'تراجع' : 'Keep'}
                        </button>
                      </div>
                    )}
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
