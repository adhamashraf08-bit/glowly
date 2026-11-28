import React, { useState } from 'react';
import { CheckCircle2, FileCheck2, ShieldCheck, Store as StoreIcon, Truck } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  ALL_CATEGORIES,
  BUSINESS_TYPES,
  EGYPT_GOVERNORATES,
  getBusinessTypeLabel,
  getCategoryLabel,
} from '../shared/i18n';
import type {
  BusinessType,
  DeliveryModel,
  MarketplaceCategory,
  SellerApplication,
} from '../shared/marketplaceTypes';

export function SellOnGlowlyPage() {
  const { locale, submitSellerApplication, switchPreviewPortal } = useMarketplace();

  const [businessType, setBusinessType] = useState<BusinessType>('Beauty Brand');
  const [businessName, setBusinessName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [storeNameAr, setStoreNameAr] = useState('');
  const [brandName, setBrandName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [governorate, setGovernorate] = useState('Cairo');
  const [address, setAddress] = useState('');
  const [taxId, setTaxId] = useState('');
  const [commercialRegisterDoc, setCommercialRegisterDoc] = useState('');
  const [pharmacyLicenseNumber, setPharmacyLicenseNumber] = useState('');
  const [pharmacySyndicateDoc, setPharmacySyndicateDoc] = useState('');
  const [deliveryModel, setDeliveryModel] = useState<DeliveryModel>('Marketplace Delivery');
  const [description, setDescription] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<MarketplaceCategory[]>(['Skincare']);
  const [complianceAgreed, setComplianceAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedApp, setSubmittedApp] = useState<SellerApplication | null>(null);

  const isPharmacy = businessType === 'Pharmacy';

  const toggleCategory = (cat: MarketplaceCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!businessName.trim() || !storeName.trim() || !ownerName.trim() || !email.trim() || !phone.trim()) {
      setError('Please complete all required business and owner fields.');
      return;
    }
    if (isPharmacy && (!pharmacyLicenseNumber.trim() || !complianceAgreed)) {
      setError(
        'Pharmacies must provide a valid Ministry of Health license number and confirm the Non-Rx compliance attestation.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const app = await submitSellerApplication({
        businessName: businessName.trim(),
        storeName: storeName.trim(),
        storeNameAr: storeNameAr.trim() || storeName.trim(),
        brandName: brandName.trim() || undefined,
        businessType,
        ownerName: ownerName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        governorate,
        taxId: taxId.trim() || undefined,
        commercialRegisterDoc: commercialRegisterDoc.trim() || undefined,
        pharmacyLicenseNumber: isPharmacy ? pharmacyLicenseNumber.trim() : undefined,
        pharmacySyndicateDoc: isPharmacy ? pharmacySyndicateDoc.trim() || undefined : undefined,
        description: description.trim(),
        categories: selectedCategories.length ? selectedCategories : ['Skincare'],
        deliveryModel,
      });
      setSubmittedApp(app);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedApp) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-white border border-[#EADDE0] rounded-3xl p-8 sm:p-10 text-center space-y-5">
          <CheckCircle2 className="w-12 h-12 text-[#2F6F5E] mx-auto" />
          <h1 className="font-serif text-3xl text-[#23191C]">
            {locale === 'ar' ? 'تم استلام طلب الانضمام بنجاح' : 'Partner Application Submitted'}
          </h1>
          <p className="text-sm text-[#55474B] leading-relaxed">
            {locale === 'ar'
              ? `طلب متجر "${submittedApp.storeName}" الآن في حالة (قيد المراجعة) لدى إدارة جلوولي.`
              : `Your application for "${submittedApp.storeName}" (${submittedApp.businessType}) is now Pending review by Glowly Administration.`}
          </p>
          <div className="bg-[#FCF5F6] border border-[#EADDE0] rounded-xl p-4 text-xs text-start space-y-1">
            <p>
              <strong>Reference ID:</strong> {submittedApp.id}
            </p>
            <p>
              <strong>Status:</strong> Pending Approval
              {submittedApp.businessType === 'Pharmacy' ? ' & Pharmacy License Verification' : ''}
            </p>
            <p>
              <strong>Delivery Model:</strong> {submittedApp.deliveryModel}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => switchPreviewPortal('admin')}
              className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120]"
            >
              {locale === 'ar' ? 'مراجعة الطلب في لوحة الإدارة' : 'Review in Glowly Admin Console'}
            </button>
            <button
              type="button"
              onClick={() => setSubmittedApp(null)}
              className="px-5 py-2.5 rounded-xl border border-[#EADDE0] text-sm font-semibold text-[#55474B]"
            >
              Submit Another Application
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Intro Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
            {locale === 'ar' ? 'بوابة انضمام الشركاء' : 'SELL ON GLOWLY'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#23191C] leading-tight">
            {locale === 'ar'
              ? 'افتح متجرك أو صيدليتك المعتمدة على جلوولي'
              : 'Launch your independent storefront on Glowly Egypt.'}
          </h1>
          <p className="text-sm text-[#55474B] leading-relaxed">
            {locale === 'ar'
              ? 'جلوولي سوق متعدد البائعين — أنت تملك مخزونك وأسعارك وهوية متجرك، ونحن نوفر لك الوصول للعملاء وإدارة الطلبات والتسويات الشفافة.'
              : 'Glowly is a true multi-vendor marketplace. Your brand, store, or licensed pharmacy retains full ownership of products, pricing, and stock while gaining unified checkout and isolated portal tools.'}
          </p>

          <div className="space-y-3 pt-2">
            {[
              {
                icon: StoreIcon,
                title: locale === 'ar' ? 'واجهة متجر مخصصة' : 'Dedicated Storefront URL',
                desc: 'Glowly.com/store/your-brand with custom logo, cover banner, offers & reviews.',
              },
              {
                icon: FileCheck2,
                title: locale === 'ar' ? 'رفع فردي أو جماعي عبر CSV' : 'SKU & Bulk CSV Management',
                desc: 'Manage variants, barcodes, stock levels, and pharmacy batch/expiry tracking.',
              },
              {
                icon: Truck,
                title: locale === 'ar' ? 'خيارات توصيل مرنة' : 'Flexible Egyptian Delivery Models',
                desc: 'Choose Marketplace Delivery, Seller Delivery, or Third-Party Courier.',
              },
              {
                icon: ShieldCheck,
                title: locale === 'ar' ? 'امتثال صيدلي موثق' : 'Verified Pharmacy Compliance',
                desc: 'Licensed pharmacies undergo admin verification before listing permitted non-Rx products.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-white border border-[#EADDE0] rounded-2xl p-4 flex items-start gap-3"
              >
                <item.icon className="w-5 h-5 text-[#5B1D30] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#23191C]">{item.title}</p>
                  <p className="text-xs text-[#6E6165] mt-0.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Onboarding Application Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-[#EADDE0] rounded-3xl p-6 sm:p-8 space-y-6"
        >
          <div>
            <h2 className="font-serif text-2xl text-[#23191C]">
              {locale === 'ar' ? 'نموذج تسجيل البائع / الصيدلية' : 'Vendor & Pharmacy Registration'}
            </h2>
            <p className="text-xs text-[#6E6165] mt-1">
              Applications enter a Pending state until reviewed and approved by Glowly Administration.
            </p>
          </div>

          {/* Business Type Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#23191C]">
              {locale === 'ar' ? 'نوع النشاط التجاري *' : 'Business Type *'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {BUSINESS_TYPES.map((bt) => (
                <button
                  key={bt}
                  type="button"
                  onClick={() => setBusinessType(bt)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-semibold border text-start transition-colors ${
                    businessType === bt
                      ? bt === 'Pharmacy'
                        ? 'bg-[#2F6F5E] text-white border-[#2F6F5E]'
                        : 'bg-[#5B1D30] text-white border-[#5B1D30]'
                      : 'bg-[#FCF9F7] text-[#23191C] border-[#EADDE0] hover:border-[#B95B6E]'
                  }`}
                >
                  {getBusinessTypeLabel(bt, locale)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#23191C] mb-1">
                Registered Business Name *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Cairo Botanical Labs LLC"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#23191C] mb-1">
                Storefront Display Name (EN) *
              </label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="e.g. Zamalek Glow Pharmacy"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#23191C] mb-1">
                Storefront Name (Arabic)
              </label>
              <input
                type="text"
                value={storeNameAr}
                onChange={(e) => setStoreNameAr(e.target.value)}
                placeholder="مثال: صيدلية الزمالك"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#23191C] mb-1">
                Brand Name (Optional)
              </label>
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="Primary cosmetic brand"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#23191C] mb-1">Owner Name *</label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#23191C] mb-1">Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#23191C] mb-1">Phone *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+20 100 ..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#23191C] mb-1">Governorate *</label>
              <select
                value={governorate}
                onChange={(e) => setGovernorate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              >
                {EGYPT_GOVERNORATES.map((g) => (
                  <option key={g.en} value={g.en}>
                    {locale === 'ar' ? g.ar : g.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#23191C] mb-1">
                Delivery Model *
              </label>
              <select
                value={deliveryModel}
                onChange={(e) => setDeliveryModel(e.target.value as DeliveryModel)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              >
                <option value="Marketplace Delivery">Marketplace Delivery</option>
                <option value="Seller Delivery">Seller Delivery (Own Dispatch)</option>
                <option value="Third-Party Courier">Third-Party Courier</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#23191C] mb-1">
              Business Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, District, City"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
            />
          </div>

          {/* Commercial Registration & Tax */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#23191C] mb-1">
                Egyptian Tax Registration ID
              </label>
              <input
                type="text"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="e.g. EG-TAX-123-456-789"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#23191C] mb-1">
                Commercial Register Document Reference
              </label>
              <input
                type="text"
                value={commercialRegisterDoc}
                onChange={(e) => setCommercialRegisterDoc(e.target.value)}
                placeholder="e.g. CR-CAIRO-2026-0042.pdf"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
          </div>

          {/* Conditional Pharmacy Verification Section */}
          {isPharmacy && (
            <div className="bg-[#EFF7F4] border border-[#CBE5DB] rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-[#1F4F42]">
                <ShieldCheck className="w-5 h-5 text-[#2F6F5E]" />
                <h3 className="text-sm font-semibold">
                  Pharmacy Verification & Regulatory Compliance (Required)
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1F4F42] mb-1">
                    Ministry of Health Pharmacy License # *
                  </label>
                  <input
                    type="text"
                    required
                    value={pharmacyLicenseNumber}
                    onChange={(e) => setPharmacyLicenseNumber(e.target.value)}
                    placeholder="e.g. EG-MOH-PH-64110"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE5DB] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F4F42] mb-1">
                    Pharmacists Syndicate Document Ref
                  </label>
                  <input
                    type="text"
                    value={pharmacySyndicateDoc}
                    onChange={(e) => setPharmacySyndicateDoc(e.target.value)}
                    placeholder="e.g. SYN-EGY-PHARM-64110.pdf"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE5DB] rounded-xl"
                  />
                </div>
              </div>
              <label className="flex items-start gap-2.5 text-xs text-[#1F4F42] cursor-pointer">
                <input
                  type="checkbox"
                  checked={complianceAgreed}
                  onChange={(e) => setComplianceAgreed(e.target.checked)}
                  className="mt-0.5 accent-[#2F6F5E]"
                />
                <span>
                  I attest that our licensed pharmacy will strictly list only legally permitted
                  non-prescription OTC items, dermocosmetics, vitamins, and medical supplies, and
                  will never list prescription-only (Rx) medications on Glowly.
                </span>
              </label>
            </div>
          )}

          {/* Store Categories */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#23191C]">
              Store Categories
            </label>
            <div className="flex flex-wrap gap-2">
              {ALL_CATEGORIES.map((cat) => {
                const active = selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                        : 'bg-[#FCF9F7] text-[#55474B] border-[#EADDE0]'
                    }`}
                  >
                    {getCategoryLabel(cat, locale)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#23191C] mb-1">
              Store Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your product catalog, authenticity guarantees, and dispatch speed..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
            />
          </div>

          {error && <p className="text-xs font-semibold text-[#A3293E]">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] disabled:opacity-50 transition-colors"
          >
            {submitting
              ? 'Submitting Application...'
              : locale === 'ar'
                ? 'إرسال طلب فتح المتجر للمراجعة'
                : 'Submit Partner Application for Admin Approval'}
          </button>
        </form>
      </div>
    </div>
  );
}
