import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  Check,
  Clock,
  Gift,
  Moon,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
} from 'lucide-react';
import { SmartImage } from '../components/SmartImage';
import { useMarketplace } from '../context/MarketplaceContext';
import type {
  BeautyGoalOption,
  BeautyQuizAnswers,
  ClimateRhythmOption,
  FormulaPreferenceOption,
  RoutineBudgetOption,
  SkinTypeOption,
} from '../shared/marketplaceTypes';
import {
  buildBeautyQuizRecommendation,
  buildPersonalizedBeautyBox,
  formatDuration,
  formatEGP,
  type RoutineTiming,
} from '../utils/marketplaceLogic';

const STORAGE_KEY = 'glowly_beauty_quiz_answers_v1';

const DEFAULT_ANSWERS: BeautyQuizAnswers = {
  skinType: 'combination',
  goals: ['glow', 'pores'],
  climate: 'mixed',
  formulaPreference: 'balanced_mix',
  budget: 'complete',
};

function loadSavedAnswers(): BeautyQuizAnswers | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BeautyQuizAnswers>;
    if (!parsed.skinType || !Array.isArray(parsed.goals)) return null;
    return {
      skinType: parsed.skinType,
      goals: parsed.goals.length > 0 ? parsed.goals : ['glow'],
      climate: parsed.climate ?? 'mixed',
      formulaPreference: parsed.formulaPreference ?? 'balanced_mix',
      budget: parsed.budget ?? 'complete',
    };
  } catch {
    return null;
  }
}

const SKIN_TYPE_OPTIONS: {
  id: SkinTypeOption;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
}[] = [
  {
    id: 'oily',
    titleEn: 'Oily & Shine-Prone',
    titleAr: 'دهنية ولامعة',
    descEn: 'Noticeable midday shine, visible pores, and occasional breakouts.',
    descAr: 'لمعان واضح منتصف اليوم ومسام ظاهرة وقابلية لظهور الحبوب.',
  },
  {
    id: 'dry',
    titleEn: 'Dry & Dehydrated',
    titleAr: 'جافة ومشدودة',
    descEn: 'Feels tight after cleansing with flaky or dull patches.',
    descAr: 'شعور بالشد بعد الغسول مع جفاف أو بهتان في بعض المناطق.',
  },
  {
    id: 'combination',
    titleEn: 'Combination (T-Zone)',
    titleAr: 'مختلطة (منطقة T)',
    descEn: 'Oilier forehead and nose with normal or drier cheeks.',
    descAr: 'دهنية في الجبهة والأنف وعادية أو جافة على الخدين.',
  },
  {
    id: 'sensitive',
    titleEn: 'Sensitive & Reactive',
    titleAr: 'حساسة وسريعة التهيج',
    descEn: 'Flushes easily, reacts to fragrance, or needs barrier soothing.',
    descAr: 'تحمر بسهولة وتتأثر بالعطور وتحتاج عناية طبية مهدئة.',
  },
  {
    id: 'normal',
    titleEn: 'Balanced & Normal',
    titleAr: 'عادية ومتوازنة',
    descEn: 'Comfortable most days—focused on glow, prevention, and SPF.',
    descAr: 'متوازنة أغلب الأيام وتركز على الإشراقة والوقاية والحماية من الشمس.',
  },
];

const GOAL_OPTIONS: {
  id: BeautyGoalOption;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
}[] = [
  {
    id: 'pores',
    titleEn: 'Refine Pores & Control Shine',
    titleAr: 'تقليل المسام والتحكم بالدهون',
    descEn: 'Clarifying niacinamide & zinc balance without stripping.',
    descAr: 'توازن بالنياسيناميد والزنك دون جفاف البشرة.',
  },
  {
    id: 'barrier',
    titleEn: 'Calm Redness & Repair Barrier',
    titleAr: 'تهدئة الاحمرار وترميم الحاجز',
    descEn: 'Panthenol B5, cica, and fragrance-free pharmacy essentials.',
    descAr: 'بانثينول B5 وسيكا ومستحضرات صيدلانية لطيفة.',
  },
  {
    id: 'glow',
    titleEn: 'Brighten Dullness & Glass-Skin Glow',
    titleAr: 'إشراقة وتوحيد لون البشرة',
    descEn: 'Radiant hydration and inner collagen beauty support.',
    descAr: 'ترطيب مشرق مع دعم الكولاجين والفيتامينات.',
  },
  {
    id: 'sun',
    titleEn: 'Daily Egyptian Sun Protection',
    titleAr: 'حماية يومية من شمس مصر',
    descEn: 'High UVA/UVB SPF 50+ with invisible or matte finishes.',
    descAr: 'حماية عالية SPF 50+ بلمسة خفيفة أو مطفية بدون أثر أبيض.',
  },
  {
    id: 'hair_body',
    titleEn: 'Silky Hair & Botanical Body Care',
    titleAr: 'إصلاح الشعر ونعومة الجسم',
    descEn: 'Cold-pressed argan, rosemary, and prickly pear oils.',
    descAr: 'زيوت الأرجان والروزماري والتين الشوكي المعصورة على البارد.',
  },
  {
    id: 'glam',
    titleEn: 'Effortless Soft-Glam & Fragrance',
    titleAr: 'مكياج ناعم ولمسات عطرية',
    descEn: 'Boutique velvet lip tints, palettes, and prep rituals.',
    descAr: 'ألوان مخملية فاخرة وتحضير مثالي قبل المكياج.',
  },
];

const CLIMATE_OPTIONS: {
  id: ClimateRhythmOption;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
}[] = [
  {
    id: 'high_sun',
    titleEn: 'Mostly Outdoors & Direct Sun',
    titleAr: 'تعرض مرتفع للشمس والحركة بالخارج',
    descEn: 'Daily errands, university, or outdoor commute under strong UV.',
    descAr: 'مشاوير يومية أو جامعة أو تنقل في شمس قوية.',
  },
  {
    id: 'indoor_ac',
    titleEn: 'Indoor Air-Conditioned Spaces',
    titleAr: 'معظم اليوم في التكييف والمكتب',
    descEn: 'Dry office or home AC air that pulls moisture from skin.',
    descAr: 'هواء التكييف الجاف يسحب رطوبة البشرة طوال اليوم.',
  },
  {
    id: 'mixed',
    titleEn: 'Balanced City Routine',
    titleAr: 'روتين مدينة متوازن',
    descEn: 'A mix of daytime commutes, indoor work, and evening outings.',
    descAr: 'مزيج بين التنقل نهاراً والعمل الداخلي والمناسبات المسائية.',
  },
];

const FORMULA_OPTIONS: {
  id: FormulaPreferenceOption;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
}[] = [
  {
    id: 'clinical_pharmacy',
    titleEn: 'Licensed Pharmacy & Dermocosmetics',
    titleAr: 'مستحضرات طبية وصيدليات مرخصة',
    descEn: 'Prioritize dermatologist-tested OTC & pharmacy barrier formulas.',
    descAr: 'الأولوية لتركيبات الصيدليات المعتمدة والمختبرة طبياً.',
  },
  {
    id: 'indie_botanical',
    titleEn: 'Egyptian Indie & Botanical Beauty',
    titleAr: 'علامات مصرية مستقلة وتركيبات نباتية',
    descEn: 'Prioritize small-batch local Cairo & Alexandria beauty houses.',
    descAr: 'الأولوية لبيوت التجميل المصرية والزيوت النباتية الطبيعية.',
  },
  {
    id: 'balanced_mix',
    titleEn: 'Best of Both Worlds',
    titleAr: 'مزيج متوازن بين الصيدلية والتجميل',
    descEn: 'Combine pharmacy SPF/barrier care with indie serums and colour.',
    descAr: 'دمج حماية الصيدلية وترميم البشرة مع سيروم وعطور العلامات المحلية.',
  },
];

const BUDGET_OPTIONS: {
  id: RoutineBudgetOption;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  metaEn: string;
  metaAr: string;
}[] = [
  {
    id: 'essential',
    titleEn: 'Essential 3-Step Core',
    titleAr: 'الروتين الأساسي (3 خطوات)',
    descEn: 'Cleanse, treat, and protect with zero clutter.',
    descAr: 'تنظيف، علاج مركز، وحماية يومية بدون خطوات زائدة.',
    metaEn: 'Under EGP 2,200 · 3 Products',
    metaAr: 'أقل من 2,200 ج.م · 3 منتجات',
  },
  {
    id: 'complete',
    titleEn: 'Complete AM & PM Ritual',
    titleAr: 'روتين صباحي ومسائي متكامل',
    descEn: 'Adds night recovery, wellness support, or a targeted boost.',
    descAr: 'يضيف ترميماً ليلياً أو دعماً داخلياً أو عناية إضافية.',
    metaEn: 'EGP 2,200–3,600 · 4–5 Products',
    metaAr: '2,200–3,600 ج.م · 4–5 منتجات',
  },
  {
    id: 'luxury',
    titleEn: 'Full Atelier + Salon Pairing',
    titleAr: 'تجربة فاخرة كاملة + جلسة صالون',
    descEn: 'Complete 5-step multi-vendor edit paired with a tailored spa visit.',
    descAr: 'روتين 5 خطوات متكامل مع توصية جلسة صالون مخصصة لبشرتك.',
    metaEn: '5 Products + Curated Salon Session',
    metaAr: '5 منتجات + ترشيح جلسة صالون',
  },
];

export function BeautyQuizPage() {
  const {
    locale,
    products,
    salons,
    currentUser,
    saveBeautyQuizAnswers,
    addToCart,
    setCartOpen,
    navigate,
    showToast,
  } = useMarketplace();
  const isAr = locale === 'ar';

  const savedInitial = useMemo(
    () => currentUser.beautyQuizAnswers ?? loadSavedAnswers(),
    [currentUser.beautyQuizAnswers],
  );
  const [answers, setAnswers] = useState<BeautyQuizAnswers>(savedInitial ?? DEFAULT_ANSWERS);
  const [step, setStep] = useState<number>(1);
  const [showResults, setShowResults] = useState<boolean>(savedInitial !== null);
  const [timingFilter, setTimingFilter] = useState<'ALL' | RoutineTiming>('ALL');

  const TOTAL_STEPS = 5;

  const recommendation = useMemo(
    () => buildBeautyQuizRecommendation(answers, products, salons),
    [answers, products, salons],
  );

  const boxPreview = useMemo(
    () => buildPersonalizedBeautyBox(answers, 'atelier', products),
    [answers, products],
  );

  const visibleSteps = useMemo(() => {
    if (timingFilter === 'ALL') return recommendation.steps;
    return recommendation.steps.filter(
      (s) => s.timing === timingFilter || s.timing === 'AM & PM',
    );
  }, [recommendation.steps, timingFilter]);

  const toggleGoal = (goalId: BeautyGoalOption) => {
    setAnswers((prev) => {
      const exists = prev.goals.includes(goalId);
      if (exists) {
        if (prev.goals.length === 1) return prev; // Keep at least 1 selected
        return { ...prev, goals: prev.goals.filter((g) => g !== goalId) };
      }
      if (prev.goals.length >= 3) {
        return { ...prev, goals: [...prev.goals.slice(1), goalId] };
      }
      return { ...prev, goals: [...prev.goals, goalId] };
    });
  };

  const handleFinishQuiz = () => {
    void saveBeautyQuizAnswers(answers);
    setShowResults(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetake = () => {
    setShowResults(false);
    setStep(1);
    setTimingFilter('ALL');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddFullRoutine = () => {
    if (recommendation.steps.length === 0) return;
    for (const s of recommendation.steps) {
      addToCart(s.product.id, 1);
    }
    showToast(
      isAr
        ? `تمت إضافة ${recommendation.steps.length} منتجات من روتينك إلى الحقيبة!`
        : `Added all ${recommendation.steps.length} routine products to your bag!`,
    );
    setCartOpen(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Editorial Top Header */}
      <section className="bg-[#F8EFEF] border border-[#EADDE0] rounded-3xl p-7 sm:p-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B95B6E] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'استشارة جلولي الشخصية' : 'GLOWLY ROUTINE DIAGNOSTIC'}</span>
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.75rem] text-[#23191C] leading-[1.12] text-balance">
              {showResults
                ? isAr
                  ? recommendation.archetypeTitleAr
                  : recommendation.archetypeTitleEn
                : isAr
                  ? 'اكتشفي روتين البشرة والجمال المثالي لكِ في 60 ثانية'
                  : 'Find your tailored beauty & pharmacy routine in 60 seconds.'}
            </h1>
            <p className="text-sm sm:text-base text-[#55474B] leading-relaxed">
              {showResults
                ? isAr
                  ? recommendation.summaryAr
                  : recommendation.summaryEn
                : isAr
                  ? 'أجيبي عن 5 أسئلة سريعة لنرشح لكِ روتين صباحي ومسائي من متاجر التجميل المصرية والصيدليات المرخصة مع جلسة الصالون الأنسب لبشرتك.'
                  : 'Answer 5 quick questions to build an AM & PM ritual across verified Egyptian beauty brands, licensed pharmacies, and partner salons.'}
            </p>
          </div>

          {showResults && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleRetake}
                className="px-4 py-2.5 rounded-xl bg-white border border-[#D8C0C6] text-xs font-semibold text-[#5B1D30] hover:bg-[#FCF5F6] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'إعادة الاختبار' : 'Retake Quiz'}</span>
              </button>
              <button
                type="button"
                onClick={handleAddFullRoutine}
                className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="tabular-nums">
                  {isAr
                    ? `أضيفي الروتين كاملاً (${formatEGP(recommendation.totalRoutineEgp, locale)})`
                    : `Add Full Routine · ${formatEGP(recommendation.totalRoutineEgp, locale)}`}
                </span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* INTERACTIVE 5-STEP QUIZ FLOW */}
      {!showResults ? (
        <section className="bg-white border border-[#EADDE0] rounded-3xl overflow-hidden">
          {/* Progress Header */}
          <div className="px-6 sm:px-8 py-5 bg-[#FCF9F7] border-b border-[#EADDE0] space-y-3">
            <div className="flex items-center justify-between text-xs text-[#6E6165] tabular-nums">
              <span className="font-semibold text-[#5B1D30]">
                {isAr ? `الخطوة ${step} من ${TOTAL_STEPS}` : `Step ${step} of ${TOTAL_STEPS}`}
              </span>
              <span>{Math.round((step / TOTAL_STEPS) * 100)}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#EFE3E6] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#5B1D30] transition-all duration-300"
                style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
              />
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Step 1: Skin Type */}
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-[#23191C]">
                    {isAr ? '01. كيف تصفين طبيعة بشرتك؟' : '01. How does your skin usually feel?'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6E6165] mt-1">
                    {isAr
                      ? 'اختاري الوصف الأقرب لبشرتك خلال يوم عادي.'
                      : 'Choose the profile that best matches your skin on a typical day.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {SKIN_TYPE_OPTIONS.map((opt) => {
                    const selected = answers.skinType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, skinType: opt.id }))}
                        className={`text-start p-5 rounded-2xl border transition-all flex flex-col justify-between gap-2 ${
                          selected
                            ? 'bg-[#FCF5F6] border-[#5B1D30] ring-1 ring-[#5B1D30]'
                            : 'bg-white border-[#EADDE0] hover:border-[#B95B6E]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-serif text-lg font-semibold text-[#23191C]">
                            {isAr ? opt.titleAr : opt.titleEn}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                              selected
                                ? 'bg-[#5B1D30] border-[#5B1D30] text-white'
                                : 'border-[#D8C0C6]'
                            }`}
                          >
                            {selected && <Check className="w-3 h-3" />}
                          </span>
                        </div>
                        <p className="text-xs text-[#6E6165] leading-relaxed">
                          {isAr ? opt.descAr : opt.descEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 2: Goals (Multi-Select up to 3) */}
            {step === 2 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-2xl sm:text-3xl text-[#23191C]">
                      {isAr ? '02. ما أهم أهدافك الجمالية حالياً؟' : '02. What are your top beauty priorities?'}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#6E6165] mt-1">
                      {isAr
                        ? 'اختاري من 1 إلى 3 أهداف لنخصص لكِ المكونات الفعالة.'
                        : 'Select 1 to 3 goals so we tailor your active ingredients and categories.'}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#5B1D30] tabular-nums">
                    {isAr
                      ? `تم اختيار ${answers.goals.length} / 3`
                      : `${answers.goals.length} / 3 selected`}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {GOAL_OPTIONS.map((opt) => {
                    const selected = answers.goals.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleGoal(opt.id)}
                        className={`text-start p-5 rounded-2xl border transition-all flex flex-col justify-between gap-2 ${
                          selected
                            ? 'bg-[#FCF5F6] border-[#5B1D30] ring-1 ring-[#5B1D30]'
                            : 'bg-white border-[#EADDE0] hover:border-[#B95B6E]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-serif text-lg font-semibold text-[#23191C]">
                            {isAr ? opt.titleAr : opt.titleEn}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                              selected
                                ? 'bg-[#5B1D30] border-[#5B1D30] text-white'
                                : 'border-[#D8C0C6]'
                            }`}
                          >
                            {selected && <Check className="w-3 h-3" />}
                          </span>
                        </div>
                        <p className="text-xs text-[#6E6165] leading-relaxed">
                          {isAr ? opt.descAr : opt.descEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 3: Sun & Climate */}
            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-[#23191C]">
                    {isAr ? '03. كيف يبدو يومك مع الشمس والطقس؟' : '03. What is your daily sun & climate rhythm?'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6E6165] mt-1">
                    {isAr
                      ? 'يساعدنا هذا في ضبط قوام واقي الشمس ومستوى الترطيب المناسب لمناخ مصر.'
                      : 'This fine-tunes your SPF finish and barrier hydration for Egypt’s climate.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {CLIMATE_OPTIONS.map((opt) => {
                    const selected = answers.climate === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, climate: opt.id }))}
                        className={`text-start p-5 rounded-2xl border transition-all flex flex-col justify-between gap-2 ${
                          selected
                            ? 'bg-[#FCF5F6] border-[#5B1D30] ring-1 ring-[#5B1D30]'
                            : 'bg-white border-[#EADDE0] hover:border-[#B95B6E]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-serif text-lg font-semibold text-[#23191C]">
                            {isAr ? opt.titleAr : opt.titleEn}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                              selected
                                ? 'bg-[#5B1D30] border-[#5B1D30] text-white'
                                : 'border-[#D8C0C6]'
                            }`}
                          >
                            {selected && <Check className="w-3 h-3" />}
                          </span>
                        </div>
                        <p className="text-xs text-[#6E6165] leading-relaxed">
                          {isAr ? opt.descAr : opt.descEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 4: Formula Preference */}
            {step === 4 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-[#23191C]">
                    {isAr ? '04. أي نوع متاجر وتركيبات تفضلين؟' : '04. Which store & formula style do you prefer?'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6E6165] mt-1">
                    {isAr
                      ? 'يمكنك التسوق من صيدليات مرخصة أو علامات مصرية مستقلة أو دمجهما في سلة واحدة.'
                      : 'Shop exclusively from verified pharmacies, local indie houses, or blend both in one bag.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {FORMULA_OPTIONS.map((opt) => {
                    const selected = answers.formulaPreference === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, formulaPreference: opt.id }))}
                        className={`text-start p-5 rounded-2xl border transition-all flex flex-col justify-between gap-2 ${
                          selected
                            ? 'bg-[#FCF5F6] border-[#5B1D30] ring-1 ring-[#5B1D30]'
                            : 'bg-white border-[#EADDE0] hover:border-[#B95B6E]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-serif text-lg font-semibold text-[#23191C]">
                            {isAr ? opt.titleAr : opt.titleEn}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                              selected
                                ? 'bg-[#5B1D30] border-[#5B1D30] text-white'
                                : 'border-[#D8C0C6]'
                            }`}
                          >
                            {selected && <Check className="w-3 h-3" />}
                          </span>
                        </div>
                        <p className="text-xs text-[#6E6165] leading-relaxed">
                          {isAr ? opt.descAr : opt.descEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 5: Budget & Routine Depth */}
            {step === 5 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-[#23191C]">
                    {isAr ? '05. ما حجم الروتين المناسب لميزانيتك؟' : '05. Choose your routine depth & budget'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6E6165] mt-1">
                    {isAr
                      ? 'كل منتج في النتيجة متوفر للشراء بشكل فردي أو كباقة كاملة.'
                      : 'Every recommended item can be added individually or together in one unified checkout.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {BUDGET_OPTIONS.map((opt) => {
                    const selected = answers.budget === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, budget: opt.id }))}
                        className={`text-start p-5 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                          selected
                            ? 'bg-[#FCF5F6] border-[#5B1D30] ring-1 ring-[#5B1D30]'
                            : 'bg-white border-[#EADDE0] hover:border-[#B95B6E]'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-serif text-lg font-semibold text-[#23191C]">
                              {isAr ? opt.titleAr : opt.titleEn}
                            </span>
                            <span
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                selected
                                  ? 'bg-[#5B1D30] border-[#5B1D30] text-white'
                                  : 'border-[#D8C0C6]'
                              }`}
                            >
                              {selected && <Check className="w-3 h-3" />}
                            </span>
                          </div>
                          <p className="text-xs text-[#6E6165] leading-relaxed">
                            {isAr ? opt.descAr : opt.descEn}
                          </p>
                        </div>
                        <p className="text-xs font-semibold text-[#5B1D30] pt-2 border-t border-[#F4EAEB] tabular-nums">
                          {isAr ? opt.metaAr : opt.metaEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step Footer Controls */}
            <div className="pt-5 border-t border-[#F0E3E6] flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="px-4 py-2.5 rounded-xl border border-[#EADDE0] text-xs font-semibold text-[#55474B] hover:bg-[#FCF5F6] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                <span>{isAr ? 'السابق' : 'Back'}</span>
              </button>

              {step < TOTAL_STEPS ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(TOTAL_STEPS, s + 1))}
                  className="px-6 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <span>{isAr ? 'التالي' : 'Continue'}</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinishQuiz}
                  className="px-6 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isAr ? 'عرض روتيني المخصص' : 'Reveal My Personalized Routine'}</span>
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        /* PERSONALIZED ROUTINE RESULTS VIEW */
        <div className="space-y-8">
          {/* 1. Routine Metrics & AM/PM Strategy Strip */}
          <section className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x rtl:md:divide-x-reverse divide-[#F0E3E6]">
              <div className="p-6 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B95B6E] inline-flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تركيز الصباح (AM)' : 'MORNING FOCUS (AM)'}</span>
                </p>
                <p className="text-xs sm:text-sm text-[#43373A] leading-relaxed">
                  {isAr ? recommendation.amFocusAr : recommendation.amFocusEn}
                </p>
              </div>
              <div className="p-6 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5B1D30] inline-flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تركيز المساء (PM)' : 'EVENING FOCUS (PM)'}</span>
                </p>
                <p className="text-xs sm:text-sm text-[#43373A] leading-relaxed">
                  {isAr ? recommendation.pmFocusAr : recommendation.pmFocusEn}
                </p>
              </div>
              <div className="p-6 space-y-2 bg-[#FCF9F7]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7D6B70]">
                  {isAr ? 'ملخص الروتين والنقاط' : 'ROUTINE SUMMARY'}
                </p>
                <p className="font-serif text-2xl text-[#23191C] tabular-nums">
                  {formatEGP(recommendation.totalRoutineEgp, locale)}
                </p>
                <p className="text-xs text-[#6E6165] tabular-nums">
                  {isAr
                    ? `${recommendation.steps.length} خطوات · ${recommendation.vendorCount} متاجر معتمدة`
                    : `${recommendation.steps.length} steps · ${recommendation.vendorCount} verified store(s)`}
                </p>
                <p className="text-xs font-semibold text-[#2F6F5E] inline-flex items-center gap-1 tabular-nums">
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isAr
                      ? `يكسبك +${recommendation.estimatedLoyaltyPoints} نقطة ولاء`
                      : `Earns +${recommendation.estimatedLoyaltyPoints} Glowly loyalty pts`}
                  </span>
                </p>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#F0E3E6] bg-white flex flex-wrap items-center gap-2 text-xs text-[#6E6165]">
              <span className="font-semibold text-[#23191C]">
                {isAr ? 'المكونات المرشحة لبشرتك:' : 'Key recommended actives:'}
              </span>
              {(isAr ? recommendation.keyActivesAr : recommendation.keyActivesEn).map((active, idx) => (
                <React.Fragment key={active}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span className="text-[#5B1D30] font-medium">{active}</span>
                </React.Fragment>
              ))}
            </div>
          </section>

          {/* 2. Step-by-Step Personalized Product Routine */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
                  {isAr ? 'الروتين المقترح خطوة بخطوة' : 'YOUR CURATED ROUTINE'}
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#23191C] mt-0.5">
                  {isAr ? 'منتجات مختارة من متاجر وصيدليات جلولي' : 'Matched Products Across Verified Stores'}
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'ALL', en: 'All Steps', ar: 'كل الخطوات' },
                    { id: 'AM', en: 'Morning (AM)', ar: 'الصباح' },
                    { id: 'PM', en: 'Evening (PM)', ar: 'المساء' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTimingFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      timingFilter === tab.id
                        ? 'bg-[#5B1D30] text-white'
                        : 'bg-white border border-[#EADDE0] text-[#55474B] hover:border-[#B95B6E]'
                    }`}
                  >
                    {isAr ? tab.ar : tab.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {visibleSteps.map((item) => {
                const isPharmacy = item.product.department === 'pharmacy';
                const hasDiscount =
                  typeof item.product.discountPriceEgp === 'number' &&
                  item.product.discountPriceEgp < item.product.priceEgp;

                return (
                  <article
                    key={item.product.id}
                    className="bg-white border border-[#EADDE0] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex gap-4">
                      <div className="w-24 h-28 rounded-xl overflow-hidden bg-[#FCF9F7] border border-[#F2E6E9] shrink-0">
                        <SmartImage
                          src={item.product.imageUrl}
                          alt={item.product.nameEn}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                          <span className="text-[#5B1D30]">
                            {isAr ? item.roleAr : item.roleEn}
                          </span>
                          <span className="text-[#C7B3B8]">·</span>
                          <span className="text-[#8C6D76]">{item.timing}</span>
                        </div>

                        <h3 className="font-serif text-lg font-semibold text-[#23191C] leading-snug">
                          {isAr ? item.product.nameAr : item.product.nameEn}
                        </h3>

                        <p className="text-xs text-[#6E6165] flex flex-wrap items-center gap-1.5">
                          <span>{item.product.storeName}</span>
                          {isPharmacy && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#2F6F5E] font-medium inline-flex items-center gap-1">
                                <ShieldCheck className="w-3 h-3" />
                                {isAr ? 'صيدلية معتمدة' : 'Verified Pharmacy'}
                              </span>
                            </>
                          )}
                        </p>

                        <p className="text-xs text-[#55474B] leading-relaxed pt-1">
                          {isAr ? item.reasonAr : item.reasonEn}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#F4EAEB] flex flex-wrap items-center justify-between gap-3">
                      <div className="tabular-nums">
                        <span className="text-sm font-bold text-[#23191C]">
                          {formatEGP(item.effectivePriceEgp, locale)}
                        </span>
                        {hasDiscount && (
                          <span className="text-xs text-[#9A8A8E] line-through ms-2">
                            {formatEGP(item.product.priceEgp, locale)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => navigate({ page: 'shop', productId: item.product.id })}
                          className="px-3 py-2 rounded-xl border border-[#EADDE0] text-xs font-semibold text-[#55474B] hover:bg-[#FCF5F6] whitespace-nowrap shrink-0"
                        >
                          {isAr ? 'التفاصيل' : 'Details'}
                        </button>
                        <button
                          type="button"
                          onClick={() => addToCart(item.product.id, 1)}
                          className="px-3.5 py-2 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{isAr ? 'أضيفي للحقيبة' : 'Add to Bag'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* 3. Tailored Salon Treatment Pairing */}
          {recommendation.salonPairing && (
            <section className="bg-white border border-[#EADDE0] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-5 min-h-[220px] bg-[#F8EFEF]">
                <SmartImage
                  src={recommendation.salonPairing.salon.imageUrl}
                  alt={recommendation.salonPairing.salon.nameEn}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
                    {isAr ? 'جلسة الصالون المكملة لروتينك' : 'RECOMMENDED SALON TREATMENT PAIRING'}
                  </p>
                  <h3 className="font-serif text-2xl text-[#23191C]">
                    {isAr
                      ? recommendation.salonPairing.service.nameAr
                      : recommendation.salonPairing.service.nameEn}
                  </h3>
                  <p className="text-xs text-[#6E6165] flex flex-wrap items-center gap-2 tabular-nums">
                    <span className="font-semibold text-[#5B1D30]">
                      {isAr
                        ? recommendation.salonPairing.salon.nameAr
                        : recommendation.salonPairing.salon.nameEn}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {recommendation.salonPairing.salon.city},{' '}
                      {recommendation.salonPairing.salon.governorate}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#B95B6E]" />
                      {formatDuration(recommendation.salonPairing.service.durationMins, locale)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#23191C]">
                      {formatEGP(recommendation.salonPairing.service.priceEgp, locale)}
                    </span>
                  </p>
                  <p className="text-sm text-[#55474B] leading-relaxed">
                    {isAr
                      ? recommendation.salonPairing.reasonAr
                      : recommendation.salonPairing.reasonEn}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#F4EAEB]">
                  <span className="text-xs text-[#2F6F5E] font-medium tabular-nums">
                    {isAr
                      ? `يكسبك +${Math.round((recommendation.salonPairing.service.priceEgp * 1.5) / 10)} نقطة ولاء (1.5× صالون)`
                      : `Earns +${Math.round((recommendation.salonPairing.service.priceEgp * 1.5) / 10)} pts (1.5× salon bonus)`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      navigate({
                        page: 'salons',
                        salonId: recommendation.salonPairing?.salon.id,
                      })
                    }
                    className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{isAr ? 'احجزي هذه الجلسة' : 'Book This Treatment'}</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* 4. Monthly Beauty Box Personalized Opt-In Card */}
          <section className="bg-[#FCF5F6] border border-[#EADDE0] rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B95B6E] inline-flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5" />
                <span>
                  {isAr ? 'صندوق الجمال الشهري المخصص' : 'PERSONALIZED MONTHLY BEAUTY BOX'}
                </span>
              </p>
              <h3 className="font-serif text-2xl sm:text-3xl text-[#23191C]">
                {isAr
                  ? 'جرّبي هذه التركيبات شهرياً بأحجام السفر قبل شراء الحجم الكامل'
                  : 'Try these matched formulas in travel sizes every month.'}
              </h3>
              <p className="text-sm text-[#55474B] leading-relaxed">
                {isAr
                  ? `ملف بشرتك جاهز الآن! استلمي ${boxPreview.items.length} منتجات سفر مختارة شهرياً بقيمة ${formatEGP(boxPreview.estimatedRetailValueEgp, locale)} مقابل ${formatEGP(boxPreview.monthlyPriceEgp, locale)}/شهر فقط.`
                  : `Your quiz profile is synced! Receive ${boxPreview.items.length} travel-sized discoveries worth ${formatEGP(boxPreview.estimatedRetailValueEgp, locale)} for just ${formatEGP(boxPreview.monthlyPriceEgp, locale)}/mo—skip or pause anytime.`}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#6E6165]">
                {boxPreview.items.slice(0, 4).map((item, idx) => (
                  <React.Fragment key={item.product.id}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span className="font-medium text-[#5B1D30]">
                      {isAr ? item.product.nameAr : item.product.nameEn}
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate({ page: 'beauty-box' })}
                className="px-6 py-3 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120] inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                <Gift className="w-4 h-4" />
                <span>
                  {currentUser.beautyBoxSubscription?.status === 'active'
                    ? isAr
                      ? 'إدارة اشتراك صندوق الجمال'
                      : 'Manage My Beauty Box'
                    : isAr
                      ? 'استعرضي واشتركي في صندوق الجمال'
                      : 'Preview & Opt-In to Beauty Box'}
                </span>
              </button>
              <span className="text-[11px] text-[#2F6F5E] font-medium tabular-nums text-center lg:text-end">
                {isAr
                  ? `توفير ${boxPreview.savingsPercent}% · +${boxPreview.monthlyLoyaltyPoints} نقطة ولاء شهرياً`
                  : `Save ${boxPreview.savingsPercent}% · +${boxPreview.monthlyLoyaltyPoints} loyalty pts/mo`}
              </span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
