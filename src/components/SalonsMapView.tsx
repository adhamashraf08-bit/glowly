import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Calendar,
  Clock,
  Crosshair,
  ExternalLink,
  Home,
  MapPin,
  Navigation,
  Star,
} from 'lucide-react';
import { getSalonSpecialtyLabel } from '../shared/i18n';
import type { Locale, Salon } from '../shared/marketplaceTypes';
import {
  CAIRO_DEFAULT_CENTER,
  computeSalonsBounds,
  formatEGP,
  getSalonDirectionsUrl,
} from '../utils/marketplaceLogic';
import { SmartImage } from './SmartImage';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';
const MAP_ID = 'DEMO_MAP_ID';
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

const Z_INDEX_SELECTED = 1000;
const Z_INDEX_HOVER = 999;

type AdvancedMarkerInstance = NonNullable<ReturnType<typeof useAdvancedMarkerRef>[1]>;

interface SalonMarkerPinProps {
  salon: Salon;
  locale: Locale;
  isSelected: boolean;
  isHovered: boolean;
  baseZIndex: number;
  onSelect: (salon: Salon, marker: AdvancedMarkerInstance | null) => void;
  onRegisterMarker: (
    salonId: string,
    marker: AdvancedMarkerInstance | null,
  ) => void;
  onHoverChange: (salonId: string | null) => void;
}

function SalonMarkerPin({
  salon,
  locale,
  isSelected,
  isHovered,
  baseZIndex,
  onSelect,
  onRegisterMarker,
  onHoverChange,
}: SalonMarkerPinProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  useEffect(() => {
    onRegisterMarker(salon.id, marker ?? null);
    return () => onRegisterMarker(salon.id, null);
  }, [marker, onRegisterMarker, salon.id]);

  const zIndex = isSelected ? Z_INDEX_SELECTED : isHovered ? Z_INDEX_HOVER : baseZIndex;

  return (
    <AdvancedMarker
      ref={markerRef}
      position={salon.coordinates}
      zIndex={zIndex}
      title={locale === 'ar' ? salon.nameAr : salon.nameEn}
      onClick={() => onSelect(salon, marker ?? null)}
      onMouseEnter={() => onHoverChange(salon.id)}
      onMouseLeave={() => onHoverChange(null)}
    >
      <Pin
        background={isSelected ? '#5B1D30' : isHovered ? '#7D2943' : '#B95B6E'}
        borderColor={isSelected ? '#23191C' : '#5B1D30'}
        glyphColor="#FCF9F7"
        scale={isSelected ? 1.25 : isHovered ? 1.15 : 1.05}
      />
    </AdvancedMarker>
  );
}

interface MapViewportControllerProps {
  salons: Salon[];
  activeSalon: Salon | null;
  fitTrigger: number;
}

function MapViewportController({
  salons,
  activeSalon,
  fitTrigger,
}: MapViewportControllerProps) {
  const map = useMap();
  const prevIdsRef = useRef<string>('');
  const prevFitTriggerRef = useRef<number>(fitTrigger);

  // Fit bounds when the filtered salon list changes or the user clicks "Fit All Salons"
  useEffect(() => {
    if (!map || salons.length === 0) return;

    const currentIds = salons.map((s) => s.id).join('|');
    const shouldRefit =
      prevIdsRef.current !== currentIds || prevFitTriggerRef.current !== fitTrigger;

    if (!shouldRefit) return;
    prevIdsRef.current = currentIds;
    prevFitTriggerRef.current = fitTrigger;

    if (salons.length === 1) {
      map.panTo(salons[0].coordinates);
      map.setZoom(14);
      return;
    }

    const { bounds } = computeSalonsBounds(salons);
    if (bounds) {
      map.fitBounds(bounds, { top: 72, right: 48, bottom: 56, left: 48 });
    }
  }, [fitTrigger, map, salons]);

  // Smoothly pan to the selected salon when user clicks a card or marker
  useEffect(() => {
    if (!map || !activeSalon) return;
    map.panTo(activeSalon.coordinates);
    const currentZoom = map.getZoom();
    if (typeof currentZoom === 'number' && currentZoom < 13) {
      map.setZoom(13);
    }
  }, [activeSalon, map]);

  return null;
}

export interface SalonsMapViewProps {
  salons: Salon[];
  locale: Locale;
  initialFocusedSalonId?: string | null;
  onBookSalon: (salon: Salon) => void;
}

export function SalonsMapView({
  salons,
  locale,
  initialFocusedSalonId = null,
  onBookSalon,
}: SalonsMapViewProps) {
  const [selectedSalonId, setSelectedSalonId] = useState<string | null>(() => {
    if (initialFocusedSalonId && salons.some((s) => s.id === initialFocusedSalonId)) {
      return initialFocusedSalonId;
    }
    return salons[0]?.id ?? null;
  });
  const [hoveredSalonId, setHoveredSalonId] = useState<string | null>(null);
  const [infoWindowOpen, setInfoWindowOpen] = useState<boolean>(Boolean(initialFocusedSalonId));
  const [fitTrigger, setFitTrigger] = useState(0);
  const [quotaReached, setQuotaReached] = useState(false);

  // Store resolved marker instances in a plain Record (avoiding shadowing global Map)
  const markersByIdRef = useRef<Record<string, AdvancedMarkerInstance | null>>({});
  const [anchorMarker, setAnchorMarker] = useState<AdvancedMarkerInstance | null>(null);

  useEffect(() => {
    const onQuota = () => setQuotaReached(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Sync if parent focuses a specific salon (e.g. clicking "View on Map" on a salon card)
  useEffect(() => {
    if (initialFocusedSalonId && salons.some((s) => s.id === initialFocusedSalonId)) {
      setSelectedSalonId(initialFocusedSalonId);
      setInfoWindowOpen(true);
      const resolved = markersByIdRef.current[initialFocusedSalonId] ?? null;
      if (resolved) setAnchorMarker(resolved);
    }
  }, [initialFocusedSalonId, salons]);

  // Keep selectedSalonId valid when filters change
  useEffect(() => {
    if (selectedSalonId && !salons.some((s) => s.id === selectedSalonId)) {
      setSelectedSalonId(salons[0]?.id ?? null);
      setInfoWindowOpen(false);
      setAnchorMarker(null);
    }
  }, [salons, selectedSalonId]);

  const activeSalon = useMemo(
    () => salons.find((s) => s.id === selectedSalonId) ?? null,
    [salons, selectedSalonId],
  );

  // Sort markers north-to-south so southern pins render cleanly in front
  const sortedForZIndex = useMemo(
    () =>
      [...salons]
        .sort((a, b) => b.coordinates.lat - a.coordinates.lat)
        .map((salon, index) => ({ salon, baseZIndex: index + 1 })),
    [salons],
  );

  const defaultCenter = useMemo(
    () => computeSalonsBounds(salons).center ?? CAIRO_DEFAULT_CENTER,
    [salons],
  );

  const handleRegisterMarker = useCallback(
    (salonId: string, marker: AdvancedMarkerInstance | null) => {
      markersByIdRef.current[salonId] = marker;
      if (salonId === selectedSalonId && marker) {
        setAnchorMarker(marker);
      }
    },
    [selectedSalonId],
  );

  const handleMarkerSelect = useCallback(
    (salon: Salon, marker: AdvancedMarkerInstance | null) => {
      setSelectedSalonId(salon.id);
      setAnchorMarker(marker ?? markersByIdRef.current[salon.id] ?? null);
      setInfoWindowOpen(true);
    },
    [],
  );

  const handleListCardSelect = useCallback((salon: Salon) => {
    setSelectedSalonId(salon.id);
    setAnchorMarker(markersByIdRef.current[salon.id] ?? null);
    setInfoWindowOpen(true);
  }, []);

  const handleFitAll = useCallback(() => {
    setInfoWindowOpen(false);
    setSelectedSalonId(null);
    setAnchorMarker(null);
    setFitTrigger((n) => n + 1);
  }, []);

  const activeMinPrice = activeSalon
    ? Math.min(...activeSalon.services.map((s) => s.priceEgp))
    : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Companion Partner Salon List (Desktop Start Column) */}
      <div className="lg:col-span-5 space-y-3 lg:max-h-[580px] lg:overflow-y-auto lg:pe-1 order-2 lg:order-1">
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-semibold text-[#55474B] tabular-nums">
            {locale === 'ar'
              ? `${salons.length} صالونات على الخريطة`
              : `${salons.length} Partner Salons Mapped`}
          </p>
          <p className="text-[11px] text-[#8C6D76]">
            {locale === 'ar'
              ? 'اضغطي على أي صالون لتحديد موقعه'
              : 'Select a salon to focus its pin'}
          </p>
        </div>

        {salons.map((salon) => {
          const isSelected = salon.id === selectedSalonId;
          const minPrice = Math.min(...salon.services.map((s) => s.priceEgp));
          return (
            <div
              key={salon.id}
              role="button"
              tabIndex={0}
              onClick={() => handleListCardSelect(salon)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleListCardSelect(salon);
                }
              }}
              onMouseEnter={() => setHoveredSalonId(salon.id)}
              onMouseLeave={() => setHoveredSalonId(null)}
              className={`rounded-2xl border p-4 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#FCF5F6] border-[#5B1D30] shadow-sm'
                  : 'bg-white border-[#EADDE0] hover:border-[#CFA6B0]'
              }`}
            >
              <div className="flex gap-3.5 items-start">
                <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#F8EFEF] shrink-0">
                  <SmartImage
                    src={salon.imageUrl}
                    alt={salon.nameEn}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#B95B6E] truncate">
                      {salon.specialties
                        .map((sp) => getSalonSpecialtyLabel(sp, locale))
                        .join(' · ')}
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#23191C] tabular-nums shrink-0">
                      <Star className="w-3 h-3 fill-[#C98A5B] text-[#C98A5B]" />
                      {salon.rating.toFixed(1)}
                    </span>
                  </div>

                  <h3 className="font-serif text-lg leading-snug text-[#23191C] truncate">
                    {locale === 'ar' ? salon.nameAr : salon.nameEn}
                  </h3>

                  <p className="text-xs text-[#6E6165] flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 text-[#B95B6E] shrink-0" />
                    <span className="truncate">
                      {locale === 'ar' ? salon.addressAr : salon.addressEn}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6E6165] pt-0.5 tabular-nums">
                    <span>
                      {locale === 'ar' ? 'تبدأ من' : 'From'}{' '}
                      <strong className="text-[#23191C]">{formatEGP(minPrice, locale)}</strong>
                    </span>
                    <span>
                      · {salon.services.length} {locale === 'ar' ? 'خدمات' : 'services'}
                    </span>
                    {salon.homeServiceAvailable && (
                      <span className="inline-flex items-center gap-1 text-[#2F6F5E] font-medium">
                        <Home className="w-3 h-3" />
                        {locale === 'ar' ? 'خدمة منزلية' : 'Home Service'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-[#F0E4E7] flex items-center justify-between gap-2">
                <a
                  href={getSalonDirectionsUrl(salon)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B1D30] hover:text-[#B95B6E] transition-colors whitespace-nowrap"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>{locale === 'ar' ? 'الاتجاهات' : 'Get Directions'}</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onBookSalon(salon);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{locale === 'ar' ? 'القائمة والحجز' : 'View Menu & Book'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Google Map Canvas (Desktop End Column) */}
      <div className="lg:col-span-7 order-1 lg:order-2">
        <div className="relative rounded-2xl overflow-hidden border border-[#EADDE0] bg-[#F8EFEF] shadow-sm">
          {!MAPS_API_KEY || quotaReached ? (
            <div className="h-[460px] lg:h-[580px] w-full flex flex-col items-center justify-center p-8 text-center bg-[#FCF9F7] space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#F8EFEF] text-[#5B1D30] flex items-center justify-center">
                <MapPin className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="font-serif text-2xl text-[#23191C]">
                  {locale === 'ar'
                    ? 'خريطة الصالونات غير متاحة مؤقتاً'
                    : 'Interactive Map Temporarily Unavailable'}
                </h3>
                <p className="text-xs text-[#6E6165] leading-relaxed">
                  {quotaReached
                    ? locale === 'ar'
                      ? 'تم بلوغ الحد اليومي لخرائط جوجل. يمكنك الاستمرار في تصفح عناوين الصالونات وفتح الاتجاهات مباشرة من القائمة.'
                      : 'Map loading quota has been reached. You can still browse salon addresses, open directions, and book appointments from the directory list.'
                    : locale === 'ar'
                      ? 'يرجى تفعيل مفتاح Google Maps Platform لعرض دبابيس الصالونات التفاعلية. يمكنك فتح اتجاهات كل صالون من القائمة.'
                      : 'Configure VITE_GOOGLE_MAPS_API_KEY to load interactive map pins. You can still open Google Maps directions for every partner salon from the list.'}
                </p>
              </div>
              {activeSalon && (
                <a
                  href={getSalonDirectionsUrl(activeSalon)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] transition-colors inline-flex items-center gap-2"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>
                    {locale === 'ar'
                      ? `الاتجاهات إلى ${activeSalon.nameAr}`
                      : `Directions to ${activeSalon.nameEn}`}
                  </span>
                </a>
              )}
            </div>
          ) : (
            <APIProvider
              apiKey={MAPS_API_KEY}
              libraries={['marker']}
              language={locale}
              region="EG"
            >
              {/* Top-start floating map toolbar — keeps bottom corners clear for Google Maps attribution */}
              <div className="absolute top-3 start-3 z-10 flex items-center gap-2 pointer-events-none">
                <button
                  type="button"
                  onClick={handleFitAll}
                  className="pointer-events-auto px-3.5 py-2 rounded-xl bg-white/95 backdrop-blur border border-[#EADDE0] text-xs font-semibold text-[#5B1D30] hover:border-[#B95B6E] shadow-sm inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Crosshair className="w-3.5 h-3.5 text-[#B95B6E]" />
                  <span>{locale === 'ar' ? 'عرض جميع الصالونات' : 'Fit All Salons'}</span>
                </button>
              </div>

              {/* Explicit CSS height prevents 0x0 collapse (CF2) */}
              <div className="h-[460px] lg:h-[580px] w-full">
                <GoogleMap
                  mapId={MAP_ID}
                  defaultCenter={defaultCenter}
                  defaultZoom={11}
                  gestureHandling="greedy"
                  mapTypeControl={false}
                  streetViewControl={false}
                  fullscreenControl
                  zoomControl
                  internalUsageAttributionIds={ATTRIBUTION_IDS}
                  onClick={() => setInfoWindowOpen(false)}
                >
                  <MapViewportController
                    salons={salons}
                    activeSalon={activeSalon}
                    fitTrigger={fitTrigger}
                  />

                  {sortedForZIndex.map(({ salon, baseZIndex }) => (
                    <SalonMarkerPin
                      key={salon.id}
                      salon={salon}
                      locale={locale}
                      isSelected={salon.id === selectedSalonId}
                      isHovered={salon.id === hoveredSalonId}
                      baseZIndex={baseZIndex}
                      onSelect={handleMarkerSelect}
                      onRegisterMarker={handleRegisterMarker}
                      onHoverChange={setHoveredSalonId}
                    />
                  ))}

                  {infoWindowOpen && activeSalon && anchorMarker && (
                    <InfoWindow
                      anchor={anchorMarker}
                      maxWidth={300}
                      onCloseClick={() => setInfoWindowOpen(false)}
                    >
                      <div
                        dir={locale === 'ar' ? 'rtl' : 'ltr'}
                        className="w-[260px] text-[#23191C] font-sans space-y-2.5 p-0.5"
                      >
                        <div className="flex gap-2.5 items-start">
                          <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#F8EFEF] shrink-0">
                            <SmartImage
                              src={activeSalon.imageUrl}
                              alt={activeSalon.nameEn}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#B95B6E] truncate">
                              {activeSalon.city}, {activeSalon.governorate}
                            </p>
                            <h4 className="font-serif text-sm font-semibold leading-snug text-[#23191C]">
                              {locale === 'ar' ? activeSalon.nameAr : activeSalon.nameEn}
                            </h4>
                            <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#23191C] tabular-nums">
                              <Star className="w-3 h-3 fill-[#C98A5B] text-[#C98A5B]" />
                              {activeSalon.rating.toFixed(1)} ({activeSalon.reviewCount})
                            </p>
                          </div>
                        </div>

                        <div className="text-[11px] text-[#55474B] space-y-1 border-t border-[#F2E6E9] pt-2">
                          <p className="flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#B95B6E] shrink-0 mt-0.5" />
                            <span>
                              {locale === 'ar' ? activeSalon.addressAr : activeSalon.addressEn}
                            </span>
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#B95B6E] shrink-0" />
                            <span>{activeSalon.businessHours}</span>
                          </p>
                        </div>

                        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#F2E6E9] tabular-nums">
                          <span className="text-[#6E6165]">
                            {locale === 'ar' ? 'تبدأ من' : 'From'}{' '}
                            <strong className="text-[#5B1D30]">
                              {formatEGP(activeMinPrice, locale)}
                            </strong>
                          </span>
                          {activeSalon.homeServiceAvailable && (
                            <span className="text-[#2F6F5E] font-semibold">
                              {locale === 'ar' ? 'خدمة منزلية' : 'Home Service'}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onBookSalon(activeSalon)}
                            className="flex-1 py-2 px-3 rounded-lg bg-[#5B1D30] text-white text-[11px] font-semibold hover:bg-[#3F1120] transition-colors whitespace-nowrap"
                          >
                            {locale === 'ar' ? 'القائمة والحجز' : 'View Menu & Book'}
                          </button>
                          <a
                            href={getSalonDirectionsUrl(activeSalon)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-2 px-2.5 rounded-lg border border-[#EADDE0] text-[#5B1D30] hover:bg-[#FCF5F6] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                          >
                            <Navigation className="w-3 h-3" />
                            <span>{locale === 'ar' ? 'اتجاهات' : 'Directions'}</span>
                          </a>
                        </div>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              </div>
            </APIProvider>
          )}
        </div>
      </div>
    </div>
  );
}
