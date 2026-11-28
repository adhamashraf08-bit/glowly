import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Heart,
  Moon,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { SmartImage } from './SmartImage';
import type {
  Locale,
  Product,
  RoutineTimeOfDay,
  RoutineTrack,
  UserRoutineItem,
} from '../shared/marketplaceTypes';
import {
  formatEGP,
  organizeUserRoutine,
  type ResolvedRoutineStep,
} from '../utils/marketplaceLogic';

interface CustomerRoutineSectionProps {
  routineItems: UserRoutineItem[];
  products: Product[];
  wishlistIds: string[];
  purchasedProductIds: string[];
  locale: Locale;
  onAddProduct: (
    productId: string,
    timeOfDay: RoutineTimeOfDay,
    track: RoutineTrack,
    note?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onRemoveItem: (itemId: string) => Promise<void>;
  onReorderItem: (itemId: string, direction: 'up' | 'down') => Promise<void>;
  onMoveItem: (
    itemId: string,
    targetTimeOfDay: RoutineTimeOfDay,
    targetTrack: RoutineTrack,
  ) => Promise<void>;
  onUpdateNote: (itemId: string, note: string) => Promise<void>;
  onAddToBag: (productId: string, quantity?: number) => void;
  onRestockRoutine: (productIds: string[]) => void;
  onViewProduct: (productId: string) => void;
  onOpenQuiz: () => void;
}

type TimeFilter = 'both' | RoutineTimeOfDay;
type TrackFilter = 'all' | RoutineTrack;
type PickerSource = 'wishlist' | 'purchased' | 'catalog';

export function CustomerRoutineSection({
  routineItems,
  products,
  wishlistIds,
  purchasedProductIds,
  locale,
  onAddProduct,
  onRemoveItem,
  onReorderItem,
  onMoveItem,
  onUpdateNote,
  onAddToBag,
  onRestockRoutine,
  onViewProduct,
  onOpenQuiz,
}: CustomerRoutineSectionProps) {
  const isAr = locale === 'ar';

  const [timeFilter, setTimeFilter] = useState<TimeFilter>('both');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('all');

  // Product picker drawer/panel state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSource, setPickerSource] = useState<PickerSource>('wishlist');
  const [pickerTime, setPickerTime] = useState<RoutineTimeOfDay>('morning');
  const [pickerTrack, setPickerTrack] = useState<RoutineTrack>('skincare');
  const [pickerNote, setPickerNote] = useState('');
  const [pickerQuery, setPickerQuery] = useState('');

  // Inline note editing state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteDraft, setEditingNoteDraft] = useState('');

  const organized = useMemo(
    () => organizeUserRoutine(routineItems, products),
    [products, routineItems],
  );

  const approvedProducts = useMemo(
    () => products.filter((p) => p.moderationStatus === 'approved'),
    [products],
  );

  const pickerCandidates = useMemo(() => {
    let base: Product[];
    if (pickerSource === 'wishlist') {
      base = approvedProducts.filter((p) => wishlistIds.includes(p.id));
    } else if (pickerSource === 'purchased') {
      base = approvedProducts.filter((p) => purchasedProductIds.includes(p.id));
    } else {
      base = approvedProducts;
    }
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.nameEn.toLowerCase().includes(q) ||
        p.nameAr.includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [approvedProducts, pickerQuery, pickerSource, purchasedProductIds, wishlistIds]);

  const openPickerForSlot = (timeOfDay: RoutineTimeOfDay, track: RoutineTrack) => {
    setPickerTime(timeOfDay);
    setPickerTrack(track);
    setPickerSource(wishlistIds.length > 0 ? 'wishlist' : 'catalog');
    setPickerOpen(true);
  };

  const handleQuickAdd = async (productId: string) => {
    const res = await onAddProduct(productId, pickerTime, pickerTrack, pickerNote);
    if (res.ok) {
      setPickerNote('');
    }
  };

  const startEditingNote = (item: UserRoutineItem) => {
    setEditingNoteId(item.id);
    setEditingNoteDraft(item.note ?? '');
  };

  const saveEditingNote = async (itemId: string) => {
    await onUpdateNote(itemId, editingNoteDraft);
    setEditingNoteId(null);
    setEditingNoteDraft('');
  };

  const renderTrackSteps = (
    timeOfDay: RoutineTimeOfDay,
    track: RoutineTrack,
    steps: ResolvedRoutineStep[],
  ) => {
    const trackTitle =
      track === 'skincare'
        ? isAr
          ? 'العناية بالبشرة'
          : 'Skincare'
        : isAr
          ? 'المكياج'
          : 'Makeup';
    const otherTime: RoutineTimeOfDay = timeOfDay === 'morning' ? 'evening' : 'morning';
    const otherTrack: RoutineTrack = track === 'skincare' ? 'makeup' : 'skincare';

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <h4 className="font-semibold uppercase tracking-[0.14em] text-[#5B1D30]">
              {trackTitle}
            </h4>
            <span className="text-[#C7B3B8]">·</span>
            <span className="text-[#7D6B70] tabular-nums">
              {isAr ? `${steps.length} خطوة` : `${steps.length} step${steps.length === 1 ? '' : 's'}`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => openPickerForSlot(timeOfDay, track)}
            className="text-xs font-semibold text-[#B95B6E] hover:text-[#5B1D30] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة منتج' : 'Add step'}</span>
          </button>
        </div>

        {steps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E3D1D6] bg-[#FCF9F7] px-4 py-5 text-center space-y-2">
            <p className="text-xs text-[#6E6165]">
              {isAr
                ? `لا توجد منتجات في ${trackTitle} ${timeOfDay === 'morning' ? 'الصباحي' : 'المسائي'} بعد.`
                : `No ${track} steps saved for your ${timeOfDay} routine yet.`}
            </p>
            <button
              type="button"
              onClick={() => openPickerForSlot(timeOfDay, track)}
              className="px-3.5 py-1.5 rounded-lg bg-white border border-[#EADDE0] text-xs font-semibold text-[#5B1D30] hover:border-[#B95B6E] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {isAr ? `أضيفي إلى ${trackTitle}` : `Add ${trackTitle} Product`}
              </span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#F4EAEB] border border-[#F0E3E6] rounded-2xl bg-white overflow-hidden">
            {steps.map((entry, idx) => {
              const { item, product, effectivePriceEgp } = entry;
              const isEditing = editingNoteId === item.id;
              const stepNum = String(idx + 1).padStart(2, '0');

              return (
                <div key={item.id} className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    {/* Step Index & Reorder Controls */}
                    <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                      <span className="font-mono text-xs font-bold text-[#B95B6E] tabular-nums">
                        {stepNum}
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void onReorderItem(item.id, 'up')}
                          aria-label={isAr ? 'تحريك لأعلى' : 'Move step up'}
                          className="p-0.5 text-[#7D6B70] hover:text-[#5B1D30] disabled:opacity-25"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === steps.length - 1}
                          onClick={() => void onReorderItem(item.id, 'down')}
                          aria-label={isAr ? 'تحريك لأسفل' : 'Move step down'}
                          className="p-0.5 text-[#7D6B70] hover:text-[#5B1D30] disabled:opacity-25"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Product Thumbnail */}
                    <button
                      type="button"
                      onClick={() => onViewProduct(product.id)}
                      className="w-14 h-16 rounded-xl overflow-hidden bg-[#FCF9F7] border border-[#F2E6E9] shrink-0"
                    >
                      <SmartImage
                        src={product.imageUrl}
                        alt={product.nameEn}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    {/* Product Info & Note */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => onViewProduct(product.id)}
                        className="font-serif text-sm sm:text-base font-semibold text-[#23191C] hover:text-[#5B1D30] hover:underline text-start line-clamp-1"
                      >
                        {isAr ? product.nameAr : product.nameEn}
                      </button>
                      <p className="text-xs text-[#6E6165] tabular-nums">
                        {product.storeName} ·{' '}
                        <strong className="text-[#23191C]">
                          {formatEGP(effectivePriceEgp, locale)}
                        </strong>
                      </p>

                      {isEditing ? (
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="text"
                            value={editingNoteDraft}
                            maxLength={140}
                            onChange={(e) => setEditingNoteDraft(e.target.value)}
                            placeholder={
                              isAr
                                ? 'ملاحظة الاستخدام (مثلاً: قطرتان قبل واقي الشمس)'
                                : 'Application tip (e.g. 2 drops on damp skin)'
                            }
                            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#FCF9F7] border border-[#D8C0C6] rounded-lg focus:outline-none focus:border-[#5B1D30]"
                          />
                          <button
                            type="button"
                            onClick={() => void saveEditingNote(item.id)}
                            aria-label="Save note"
                            className="p-1.5 rounded-lg bg-[#5B1D30] text-white hover:bg-[#3F1120]"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            aria-label="Cancel note edit"
                            className="p-1.5 rounded-lg border border-[#EADDE0] text-[#55474B] hover:bg-[#FCF5F6]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 pt-0.5">
                          <p className="text-xs text-[#7D6B70] italic truncate">
                            {item.note
                              ? item.note
                              : isAr
                                ? 'أضيفي ملاحظة لطريقة الاستخدام...'
                                : 'Add application note...'}
                          </p>
                          <button
                            type="button"
                            onClick={() => startEditingNote(item)}
                            aria-label={isAr ? 'تعديل الملاحظة' : 'Edit note'}
                            className="text-[#8C6D76] hover:text-[#5B1D30] shrink-0"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Controls Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F7EFF1]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void onMoveItem(item.id, otherTime, track)}
                        className="px-2.5 py-1 rounded-lg border border-[#EADDE0] text-[11px] font-medium text-[#55474B] hover:bg-[#FCF5F6] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        {otherTime === 'morning' ? (
                          <Sun className="w-3 h-3 text-[#C98A5B]" />
                        ) : (
                          <Moon className="w-3 h-3 text-[#5B1D30]" />
                        )}
                        <span>
                          {otherTime === 'morning'
                            ? isAr
                              ? 'نقل للصباح'
                              : 'Move to AM'
                            : isAr
                              ? 'نقل للمساء'
                              : 'Move to PM'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void onMoveItem(item.id, timeOfDay, otherTrack)}
                        className="px-2.5 py-1 rounded-lg border border-[#EADDE0] text-[11px] font-medium text-[#55474B] hover:bg-[#FCF5F6] whitespace-nowrap shrink-0"
                      >
                        {otherTrack === 'makeup'
                          ? isAr
                            ? 'نقل للمكياج'
                            : 'Move to Makeup'
                          : isAr
                            ? 'نقل للبشرة'
                            : 'Move to Skincare'}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={product.stock <= 0}
                        onClick={() => onAddToBag(product.id, 1)}
                        className="px-2.5 py-1 rounded-lg bg-[#F8EFEF] text-[#5B1D30] text-[11px] font-semibold hover:bg-[#F0E1E5] disabled:opacity-40 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <ShoppingBag className="w-3 h-3" />
                        <span>{isAr ? 'إعادة طلب' : 'Restock'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onRemoveItem(item.id)}
                        aria-label={isAr ? 'حذف من الروتين' : `Remove ${product.nameEn} from routine`}
                        className="p-1.5 rounded-lg text-[#8F2438] hover:bg-[#FDF2F4]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderTimeColumn = (timeOfDay: RoutineTimeOfDay) => {
    const isMorning = timeOfDay === 'morning';
    const slotData = isMorning ? organized.morning : organized.evening;
    const count = isMorning ? organized.morningCount : organized.eveningCount;

    return (
      <section className="bg-white border border-[#EADDE0] rounded-3xl overflow-hidden flex flex-col">
        <div className="px-6 py-5 bg-[#FCF9F7] border-b border-[#EADDE0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                isMorning
                  ? 'bg-[#FDF4EA] text-[#B87333] border border-[#F3DFC6]'
                  : 'bg-[#F5E8EC] text-[#5B1D30] border border-[#E7CFD7]'
              }`}
            >
              {isMorning ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-serif text-xl text-[#23191C]">
                {isMorning
                  ? isAr
                    ? 'الروتين الصباحي (AM)'
                    : 'Morning Routine (AM)'
                  : isAr
                    ? 'الروتين المسائي (PM)'
                    : 'Evening Routine (PM)'}
              </h3>
              <p className="text-xs text-[#6E6165] tabular-nums">
                {isMorning
                  ? isAr
                    ? `التحضير، الحماية والمكياج اليومي · ${count} خطوة`
                    : `Prep, protection & daytime colour · ${count} step${count === 1 ? '' : 's'}`
                  : isAr
                    ? `التنظيف، الترميم وإطلالة المساء · ${count} خطوة`
                    : `Cleanse, overnight repair & evening glam · ${count} step${count === 1 ? '' : 's'}`}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {(trackFilter === 'all' || trackFilter === 'skincare') &&
            renderTrackSteps(timeOfDay, 'skincare', slotData.skincare)}
          {trackFilter === 'all' && <hr className="border-[#F2E6E9]" />}
          {(trackFilter === 'all' || trackFilter === 'makeup') &&
            renderTrackSteps(timeOfDay, 'makeup', slotData.makeup)}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Routine Header & Summary Bar */}
      <section className="bg-white border border-[#EADDE0] rounded-3xl overflow-hidden">
        <div className="p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
              {isAr ? 'مُنظّم روتين الجمال الخاص بك' : 'PERSONAL ROUTINE PLANNER'}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#23191C]">
              {isAr ? 'روتيني الصباحي والمسائي' : 'My Morning & Evening Routine'}
            </h2>
            <p className="text-xs sm:text-sm text-[#6E6165]">
              {isAr
                ? 'رتّبي منتجاتك المحفوظة والمشتراة في خطوات واضحة للعناية بالبشرة والمكياج صباحاً ومساءً.'
                : 'Organize your saved wishlist and purchased products into ordered morning and evening skincare or makeup rituals.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPickerOpen((o) => !o)}
              className="px-4 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'إضافة منتج للروتين' : 'Add Saved Product'}</span>
            </button>

            {organized.uniqueProductIds.length > 0 && (
              <button
                type="button"
                onClick={() => onRestockRoutine(organized.uniqueProductIds)}
                className="px-4 py-2.5 rounded-xl border border-[#D8C0C6] bg-[#FCF9F7] text-xs font-semibold text-[#5B1D30] hover:bg-[#F8EFEF] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>
                  {isAr
                    ? `إعادة طلب الروتين (${formatEGP(organized.restockTotalEgp, locale)})`
                    : `Restock All · ${formatEGP(organized.restockTotalEgp, locale)}`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenQuiz}
              className="px-3.5 py-2.5 rounded-xl border border-[#EADDE0] text-xs font-semibold text-[#55474B] hover:border-[#B95B6E] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B95B6E]" />
              <span>{isAr ? 'اختبار البشرة' : 'Skin Quiz'}</span>
            </button>
          </div>
        </div>

        {/* 4-Column Hairline Breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x rtl:sm:divide-x-reverse divide-[#F0E3E6] border-t border-[#F0E3E6] bg-[#FCF9F7]">
          <div className="px-5 py-3.5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#7D6B70]">
              {isAr ? 'خطوات الصباح' : 'Morning (AM)'}
            </p>
            <p className="font-serif text-xl text-[#23191C] tabular-nums mt-0.5">
              {organized.morningCount}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#7D6B70]">
              {isAr ? 'خطوات المساء' : 'Evening (PM)'}
            </p>
            <p className="font-serif text-xl text-[#23191C] tabular-nums mt-0.5">
              {organized.eveningCount}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#7D6B70]">
              {isAr ? 'العناية بالبشرة' : 'Skincare Steps'}
            </p>
            <p className="font-serif text-xl text-[#23191C] tabular-nums mt-0.5">
              {organized.skincareCount}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#7D6B70]">
              {isAr ? 'المكياج' : 'Makeup Steps'}
            </p>
            <p className="font-serif text-xl text-[#23191C] tabular-nums mt-0.5">
              {organized.makeupCount}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Quick-Add Product Picker Panel */}
      {pickerOpen && (
        <section className="bg-white border border-[#CFA6B0] rounded-3xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl text-[#23191C]">
                {isAr ? 'أضيفي منتجاً إلى روتينك' : 'Add a Product to Your Routine'}
              </h3>
              <p className="text-xs text-[#6E6165] mt-0.5">
                {isAr
                  ? 'اختاري وقت الاستخدام والتصنيف ثم أضيفي من المفضلة أو مشترياتك السابقة أو الكتالوج.'
                  : 'Choose morning or evening and skincare or makeup, then pick from your saved wishlist, past orders, or catalog.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              aria-label="Close product picker"
              className="p-2 rounded-xl border border-[#EADDE0] text-[#55474B] hover:bg-[#FCF5F6]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Target Slot Controls */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#FCF9F7] border border-[#F0E3E6] rounded-2xl p-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7D6B70]">
                {isAr ? 'الوقت' : 'Time of Day'}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'morning', en: 'Morning (AM)', ar: 'الصباح (AM)', icon: Sun },
                    { id: 'evening', en: 'Evening (PM)', ar: 'المساء (PM)', icon: Moon },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPickerTime(opt.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      pickerTime === opt.id
                        ? 'bg-[#5B1D30] text-white'
                        : 'bg-white border border-[#EADDE0] text-[#55474B]'
                    }`}
                  >
                    <opt.icon className="w-3.5 h-3.5" />
                    <span>{isAr ? opt.ar : opt.en}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7D6B70]">
                {isAr ? 'النوع' : 'Routine Category'}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'skincare', en: 'Skincare', ar: 'العناية بالبشرة' },
                    { id: 'makeup', en: 'Makeup', ar: 'المكياج' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPickerTrack(opt.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap ${
                      pickerTrack === opt.id
                        ? 'bg-[#5B1D30] text-white'
                        : 'bg-white border border-[#EADDE0] text-[#55474B]'
                    }`}
                  >
                    {isAr ? opt.ar : opt.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="routine-picker-note"
                className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7D6B70]"
              >
                {isAr ? 'ملاحظة اختيارية' : 'Optional Step Note'}
              </label>
              <input
                id="routine-picker-note"
                type="text"
                maxLength={140}
                value={pickerNote}
                onChange={(e) => setPickerNote(e.target.value)}
                placeholder={isAr ? 'مثلاً: قبل واقي الشمس' : 'e.g. Apply on damp skin'}
                className="w-full px-3 py-2 text-xs bg-white border border-[#EADDE0] rounded-xl focus:outline-none focus:border-[#5B1D30]"
              />
            </div>
          </div>

          {/* Source Filter & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  {
                    id: 'wishlist',
                    en: `Saved Wishlist (${wishlistIds.length})`,
                    ar: `المفضلة (${wishlistIds.length})`,
                    icon: Heart,
                  },
                  {
                    id: 'purchased',
                    en: `Past Orders (${purchasedProductIds.length})`,
                    ar: `مشترياتي (${purchasedProductIds.length})`,
                    icon: Package,
                  },
                  {
                    id: 'catalog',
                    en: 'All Marketplace Products',
                    ar: 'جميع المنتجات',
                    icon: Sparkles,
                  },
                ] as const
              ).map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setPickerSource(src.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    pickerSource === src.id
                      ? 'bg-[#F8EFEF] text-[#5B1D30] border border-[#D8C0C6]'
                      : 'bg-white border border-[#EADDE0] text-[#55474B] hover:border-[#B95B6E]'
                  }`}
                >
                  <src.icon className="w-3.5 h-3.5" />
                  <span>{isAr ? src.ar : src.en}</span>
                </button>
              ))}
            </div>

            <div className="relative sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#8C7B80] absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder={isAr ? 'ابحثي باسم المنتج أو الماركة...' : 'Filter by product or brand...'}
                className="w-full ps-8 pe-3 py-1.5 text-xs bg-[#FCF9F7] border border-[#EADDE0] rounded-lg focus:outline-none focus:border-[#5B1D30]"
              />
            </div>
          </div>

          {/* Candidate Grid */}
          {pickerCandidates.length === 0 ? (
            <div className="p-6 text-center rounded-2xl bg-[#FCF9F7] border border-[#F0E3E6] text-xs text-[#6E6165]">
              {pickerSource === 'wishlist'
                ? isAr
                  ? 'لا توجد منتجات محفوظة في المفضلة حالياً. جربي "جميع المنتجات" لإضافة أي منتج لروتينك.'
                  : 'No saved wishlist items match. Switch to "All Marketplace Products" to pick from the catalog.'
                : isAr
                  ? 'لا توجد منتجات مطابقة للبحث.'
                  : 'No products match your search filter.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-y-auto pe-1">
              {pickerCandidates.map((prod) => {
                const alreadyAdded = routineItems.some(
                  (i) =>
                    i.productId === prod.id &&
                    i.timeOfDay === pickerTime &&
                    i.track === pickerTrack,
                );
                return (
                  <div
                    key={prod.id}
                    className="flex items-center gap-3 p-3 rounded-xl border border-[#F0E3E6] bg-[#FCF9F7]"
                  >
                    <SmartImage
                      src={prod.imageUrl}
                      alt={prod.nameEn}
                      className="w-12 h-14 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#23191C] truncate">
                        {isAr ? prod.nameAr : prod.nameEn}
                      </p>
                      <p className="text-[11px] text-[#6E6165] truncate">
                        {prod.brand} · {prod.category}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => void handleQuickAdd(prod.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        alreadyAdded
                          ? 'bg-[#EFF7F4] text-[#2F6F5E] cursor-default'
                          : 'bg-[#5B1D30] text-white hover:bg-[#3F1120]'
                      }`}
                    >
                      {alreadyAdded
                        ? isAr
                          ? 'مُضاف'
                          : 'Added'
                        : isAr
                          ? 'إضافة'
                          : 'Add'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3. View Filter Controls (Time & Category) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'both', en: 'Morning & Evening', ar: 'الصباح والمساء' },
              { id: 'morning', en: 'Morning Only (AM)', ar: 'الصباح فقط' },
              { id: 'evening', en: 'Evening Only (PM)', ar: 'المساء فقط' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTimeFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                timeFilter === f.id
                  ? 'bg-[#5B1D30] text-white'
                  : 'bg-white border border-[#EADDE0] text-[#55474B] hover:border-[#B95B6E]'
              }`}
            >
              {isAr ? f.ar : f.en}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', en: 'Skincare & Makeup', ar: 'البشرة والمكياج' },
              { id: 'skincare', en: 'Skincare Only', ar: 'العناية بالبشرة' },
              { id: 'makeup', en: 'Makeup Only', ar: 'المكياج' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTrackFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                trackFilter === f.id
                  ? 'bg-[#F8EFEF] text-[#5B1D30] border border-[#D8C0C6]'
                  : 'bg-white border border-[#EADDE0] text-[#55474B] hover:border-[#B95B6E]'
              }`}
            >
              {isAr ? f.ar : f.en}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Morning & Evening Columns */}
      <div
        className={`grid grid-cols-1 ${
          timeFilter === 'both' ? 'lg:grid-cols-2' : ''
        } gap-6 items-start`}
      >
        {(timeFilter === 'both' || timeFilter === 'morning') && renderTimeColumn('morning')}
        {(timeFilter === 'both' || timeFilter === 'evening') && renderTimeColumn('evening')}
      </div>
    </div>
  );
}
