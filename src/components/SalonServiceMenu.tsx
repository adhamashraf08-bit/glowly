import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Search,
} from 'lucide-react';
import { getSalonSpecialtyLabel } from '../shared/i18n';
import type {
  Locale,
  Salon,
  SalonService,
  SalonSpecialty,
} from '../shared/marketplaceTypes';
import {
  filterAndSortSalonServices,
  formatDuration,
  formatEGP,
  getSalonMenuStats,
  type SalonServiceSortOption,
} from '../utils/marketplaceLogic';

interface SalonServiceMenuProps {
  salon: Salon;
  locale: Locale;
  selectedServiceId: string;
  onSelectService: (service: SalonService) => void;
  onJumpToSchedule?: () => void;
}

export function SalonServiceMenu({
  salon,
  locale,
  selectedServiceId,
  onSelectService,
  onJumpToSchedule,
}: SalonServiceMenuProps) {
  const [categoryFilter, setCategoryFilter] = useState<SalonSpecialty | 'All'>('All');
  const [menuQuery, setMenuQuery] = useState('');
  const [sortBy, setSortBy] = useState<SalonServiceSortOption>('curated');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const menuStats = useMemo(() => getSalonMenuStats(salon), [salon]);

  const visibleServices = useMemo(
    () =>
      filterAndSortSalonServices(salon.services, {
        specialty: categoryFilter,
        search: menuQuery,
        sortBy,
      }),
    [categoryFilter, menuQuery, salon.services, sortBy],
  );

  // Group services by specialty when using curated order & viewing All categories
  const groupedSections = useMemo(() => {
    if (sortBy !== 'curated' || categoryFilter !== 'All') {
      return [
        {
          key: 'filtered',
          heading: null as string | null,
          items: visibleServices,
        },
      ];
    }

    const groups = new Map<SalonSpecialty, SalonService[]>();
    for (const srv of visibleServices) {
      const list = groups.get(srv.specialty) ?? [];
      list.push(srv);
      groups.set(srv.specialty, list);
    }

    return Array.from(groups.entries()).map(([spec, items]) => ({
      key: spec,
      heading: getSalonSpecialtyLabel(spec, locale),
      items,
    }));
  }, [categoryFilter, locale, sortBy, visibleServices]);

  const toggleDetails = (serviceId: string) => {
    setExpandedIds((prev) => ({ ...prev, [serviceId]: !prev[serviceId] }));
  };

  return (
    <section
      aria-label={locale === 'ar' ? 'قائمة خدمات الصالون والأسعار' : 'Salon Service Menu & Pricing'}
      className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden"
    >
      {/* Menu Header & Toolbar */}
      <div className="p-6 border-b border-[#F2E6E9] space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B95B6E]">
              {locale === 'ar' ? 'الخطوة 1 · قائمة الخدمات الكاملة' : 'STEP 1 · FULL SERVICE MENU'}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#23191C] mt-0.5">
              {locale === 'ar' ? 'الخدمات والأسعار والمدة المقدرة' : 'Treatments, Pricing & Duration'}
            </h2>
          </div>
          <p className="text-xs text-[#6E6165] tabular-nums">
            {visibleServices.length} {locale === 'ar' ? 'من' : 'of'} {salon.services.length}{' '}
            {locale === 'ar' ? 'خدمة' : 'services'}
          </p>
        </div>

        {/* Interactive Category Tabs (only when salon offers multiple specialties) */}
        {menuStats.categories.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Service categories">
            <button
              type="button"
              role="tab"
              aria-selected={categoryFilter === 'All'}
              onClick={() => setCategoryFilter('All')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === 'All'
                  ? 'bg-[#5B1D30] text-white'
                  : 'bg-[#FCF9F7] text-[#55474B] border border-[#EADDE0] hover:border-[#B95B6E]'
              }`}
            >
              {locale === 'ar' ? 'جميع الخدمات' : 'All Services'} ({salon.services.length})
            </button>
            {menuStats.categories.map((cat) => {
              const count = salon.services.filter((s) => s.specialty === cat).length;
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#5B1D30] text-white'
                      : 'bg-[#FCF9F7] text-[#55474B] border border-[#EADDE0] hover:border-[#B95B6E]'
                  }`}
                >
                  {getSalonSpecialtyLabel(cat, locale)} ({count})
                </button>
              );
            })}
          </div>
        )}

        {/* Search & Sort Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-7 relative">
            <Search className="w-4 h-4 text-[#8C6D76] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'ابحثي في القائمة (سيشوار، مانيكير، هيدرافيشل)...'
                  : 'Search menu (blowout, manicure, facial, bridal)...'
              }
              aria-label={locale === 'ar' ? 'ابحثي في قائمة خدمات الصالون' : 'Search salon service menu'}
              className="w-full ps-10 pe-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C] focus:outline-none focus:border-[#5B1D30]"
            />
          </div>
          <div className="sm:col-span-5">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SalonServiceSortOption)}
              aria-label={locale === 'ar' ? 'ترتيب الخدمات' : 'Sort salon services'}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C] focus:outline-none focus:border-[#5B1D30]"
            >
              <option value="curated">
                {locale === 'ar' ? 'الترتيب حسب القسم' : 'Sort: By Category'}
              </option>
              <option value="price-asc">
                {locale === 'ar' ? 'السعر: من الأقل للأعلى' : 'Price: Low to High'}
              </option>
              <option value="price-desc">
                {locale === 'ar' ? 'السعر: من الأعلى للأقل' : 'Price: High to Low'}
              </option>
              <option value="duration-asc">
                {locale === 'ar' ? 'المدة: من الأقصر للأطول' : 'Duration: Shortest First'}
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Categorized Treatment Menu Rows */}
      {visibleServices.length === 0 ? (
        <div className="p-10 text-center space-y-3">
          <p className="font-serif text-lg text-[#23191C]">
            {locale === 'ar' ? 'لا توجد خدمات مطابقة للبحث' : 'No services match your search'}
          </p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('All');
              setMenuQuery('');
              setSortBy('curated');
            }}
            className="px-4 py-2 rounded-xl border border-[#EADDE0] text-xs font-semibold text-[#5B1D30] hover:bg-[#FCF5F6]"
          >
            {locale === 'ar' ? 'عرض جميع الخدمات' : 'Show All Services'}
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#EADDE0]">
          {groupedSections.map((group) => (
            <div key={group.key}>
              {group.heading && (
                <div className="px-6 py-3 bg-[#FCF9F7] border-b border-[#F2E6E9] flex items-center justify-between">
                  <h3 className="font-serif text-base font-semibold text-[#5B1D30]">
                    {group.heading}
                  </h3>
                  <span className="text-[11px] text-[#7D6B70] tabular-nums">
                    {group.items.length} {locale === 'ar' ? 'خدمات' : group.items.length === 1 ? 'treatment' : 'treatments'}
                  </span>
                </div>
              )}

              <div className="divide-y divide-[#F4EAEB]">
                {group.items.map((srv) => {
                  const isSelected = selectedServiceId === srv.id;
                  const highlights = locale === 'ar' ? srv.highlightsAr : srv.highlightsEn;
                  const hasHighlights = Boolean(highlights && highlights.length > 0);
                  const isExpanded = isSelected || Boolean(expandedIds[srv.id]);

                  return (
                    <div
                      key={srv.id}
                      className={`p-5 sm:p-6 transition-colors ${
                        isSelected ? 'bg-[#FCF5F6]' : 'bg-white hover:bg-[#FEFCFC]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        {/* Left: Treatment Details */}
                        <div className="space-y-2 flex-1 min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                            <h4 className="font-serif text-lg font-semibold text-[#23191C] leading-snug">
                              {locale === 'ar' ? srv.nameAr : srv.nameEn}
                            </h4>
                            {srv.popular && (
                              <span className="text-[11px] font-semibold text-[#B95B6E]">
                                {locale === 'ar' ? 'خدمة مميزة' : 'Signature'}
                              </span>
                            )}
                          </div>

                          <p className="text-xs sm:text-sm text-[#55474B] leading-relaxed">
                            {locale === 'ar' ? srv.descriptionAr : srv.descriptionEn}
                          </p>

                          {/* Unboxed Metadata Line: Category · Estimated Duration */}
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#7D6B70]">
                            <span>{getSalonSpecialtyLabel(srv.specialty, locale)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-medium text-[#43373A] tabular-nums">
                              <Clock className="w-3.5 h-3.5 text-[#B95B6E]" />
                              {locale === 'ar' ? 'المدة المقدرة:' : 'Est. duration:'}{' '}
                              {formatDuration(srv.durationMins, locale)}
                            </span>

                            {hasHighlights && !isSelected && (
                              <>
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => toggleDetails(srv.id)}
                                  className="inline-flex items-center gap-1 text-[#5B1D30] font-semibold hover:underline"
                                >
                                  <span>
                                    {isExpanded
                                      ? locale === 'ar'
                                        ? 'إخفاء التفاصيل'
                                        : 'Hide inclusions'
                                      : locale === 'ar'
                                        ? 'ما تشمله الجلسة'
                                        : 'What’s included'}
                                  </span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </>
                            )}
                          </div>

                          {/* Treatment Inclusions */}
                          {hasHighlights && isExpanded && highlights && (
                            <ul className="pt-2 space-y-1 text-xs text-[#55474B]">
                              {highlights.map((item) => (
                                <li key={item} className="flex items-start gap-2">
                                  <Check className="w-3.5 h-3.5 text-[#2F6F5E] shrink-0 mt-0.5" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        {/* Right: Price, Duration Summary & Action */}
                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0 pt-3 sm:pt-0 border-t sm:border-t-0 border-[#F2E6E9] sm:min-w-[144px]">
                          <div className="text-start sm:text-end">
                            <p className="text-lg font-bold text-[#5B1D30] tabular-nums leading-tight">
                              {formatEGP(srv.priceEgp, locale)}
                            </p>
                            <p className="text-[11px] text-[#7D6B70] tabular-nums mt-0.5">
                              {formatDuration(srv.durationMins, locale)}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectService(srv)}
                              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                                isSelected
                                  ? 'bg-[#5B1D30] text-white'
                                  : 'bg-white border border-[#D8C0C6] text-[#5B1D30] hover:bg-[#FCF5F6] hover:border-[#5B1D30]'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5" />}
                              <span>
                                {isSelected
                                  ? locale === 'ar'
                                    ? 'تم الاختيار'
                                    : 'Selected'
                                  : locale === 'ar'
                                    ? 'اختيار الخدمة'
                                    : 'Select'}
                              </span>
                            </button>
                            {isSelected && onJumpToSchedule && (
                              <button
                                type="button"
                                onClick={onJumpToSchedule}
                                className="px-3 py-2 rounded-xl border border-[#EADDE0] bg-white text-[11px] font-semibold text-[#55474B] hover:text-[#5B1D30] hover:border-[#B95B6E] whitespace-nowrap shrink-0"
                              >
                                {locale === 'ar' ? 'اختاري الموعد ↓' : 'Schedule ↓'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
