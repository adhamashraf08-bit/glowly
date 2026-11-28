import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  Package,
  Plus,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  Wallet,
} from 'lucide-react';
import { SmartImage } from '../components/SmartImage';
import { useMarketplace } from '../context/MarketplaceContext';
import { PHARMACY_CATEGORIES } from '../shared/i18n';
import type {
  MarketplaceCategory,
  RegulatoryClass,
  SuborderStatus,
} from '../shared/marketplaceTypes';
import {
  computeStoreAnalytics,
  formatEGP,
  getExpiryStatus,
  parseProductsCsv,
  resolveCommissionRate,
} from '../utils/marketplaceLogic';

const SAMPLE_PHARMA_CSV = `nameEn,nameAr,brand,category,priceEgp,sku,stock,expiryDate,batchNumber,prescriptionRequired
Vitamin D3 2000 IU Softgels,فيتامين د٣ ٢٠٠٠ وحدة,VitaPure Clinical,Vitamins & Wellness,340,SHF-VIT-810,50,2028-03-15,VP-2610D,false
Amoxicillin 500mg Rx Antibiotic,أموكسيسيلين مضاد حيوي,RxBlocked,OTC Permitted,120,RX-BLOCK-01,10,2027-06-01,RX-01,true`;

export function PharmacyPortalPage() {
  const {
    locale,
    stores,
    products,
    suborders,
    settlements,
    commissionRules,
    activeSellerStoreId,
    switchPreviewPortal,
    createVendorProduct,
    bulkImportCsvProducts,
    updateVendorProduct,
    advanceSuborderStatus,
    navigate,
  } = useMarketplace();

  const pharmacyStores = useMemo(
    () => stores.filter((s) => s.businessType === 'Pharmacy' && s.approvalStatus === 'approved'),
    [stores],
  );

  const activePharmacy =
    pharmacyStores.find((s) => s.id === activeSellerStoreId) ?? pharmacyStores[0];

  const [tab, setTab] = useState<'expiry' | 'inventory' | 'orders' | 'finance'>('expiry');

  // Pharmacy Listing Form (with explicit Rx Guardrail test toggle)
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<MarketplaceCategory>('Dermocosmetics');
  const [regulatoryClass, setRegulatoryClass] = useState<RegulatoryClass>('Dermocosmetic');
  const [prescriptionRequired, setPrescriptionRequired] = useState(false);
  const [priceEgp, setPriceEgp] = useState('480');
  const [sku, setSku] = useState('');
  const [stock, setStock] = useState('25');
  const [expiryDate, setExpiryDate] = useState('2028-06-30');
  const [batchNumber, setBatchNumber] = useState('');
  const [complianceError, setComplianceError] = useState('');

  // CSV bulk upload
  const [csvText, setCsvText] = useState('');
  const [csvPreview, setCsvPreview] = useState<ReturnType<typeof parseProductsCsv> | null>(null);

  const ownProducts = useMemo(
    () => (activePharmacy ? products.filter((p) => p.storeId === activePharmacy.id) : []),
    [activePharmacy, products],
  );
  const ownSuborders = useMemo(
    () => (activePharmacy ? suborders.filter((s) => s.storeId === activePharmacy.id) : []),
    [activePharmacy, suborders],
  );
  const ownSettlements = useMemo(
    () => (activePharmacy ? settlements.filter((s) => s.storeId === activePharmacy.id) : []),
    [activePharmacy, settlements],
  );

  const analytics = useMemo(
    () => (activePharmacy ? computeStoreAnalytics(activePharmacy.id, suborders) : null),
    [activePharmacy, suborders],
  );
  const commissionInfo = useMemo(
    () =>
      activePharmacy
        ? resolveCommissionRate(commissionRules, activePharmacy.id, 'Dermocosmetics')
        : null,
    [activePharmacy, commissionRules],
  );

  const expiringSoonCount = useMemo(
    () => ownProducts.filter((p) => getExpiryStatus(p.expiryDate) !== 'ok' && p.expiryDate).length,
    [ownProducts],
  );

  if (!activePharmacy || !analytics) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <p className="font-serif text-2xl">No approved pharmacy available.</p>
      </div>
    );
  }

  const handleAddPharmacyProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setComplianceError('');
    const res = await createVendorProduct(activePharmacy.id, {
      nameEn: nameEn.trim(),
      nameAr: nameAr.trim() || nameEn.trim(),
      brand: brand.trim() || 'Clinical Pharma',
      department: 'pharmacy',
      category,
      regulatoryClass,
      prescriptionRequired,
      descriptionEn: `Dispensed by licensed pharmacy ${activePharmacy.nameEn} (${regulatoryClass}).`,
      descriptionAr: `مصروف من صيدلية معتمدة ${activePharmacy.nameAr}.`,
      imageUrl: '/src/assets/images/product_pharmacy_dermo_1795766591180.jpg',
      priceEgp: Math.max(1, Number(priceEgp) || 0),
      sku: sku.trim(),
      stock: Math.max(0, Number(stock) || 0),
      expiryDate: expiryDate || undefined,
      batchNumber: batchNumber.trim() || undefined,
      variants: [{ id: 'v-pharma', label: 'Pharmacy Sealed Pack' }],
      ingredients: 'Active non-prescription dermocosmetic / OTC formulation.',
      specifications: `License ${activePharmacy.pharmacyLicenseNumber} · Batch ${batchNumber || 'Verified'}`,
      featured: false,
      trending: false,
      bestseller: false,
    });
    if (!res.ok) {
      setComplianceError(res.error || 'Blocked by regulatory compliance guardrail.');
      return;
    }
    setNameEn('');
    setNameAr('');
    setBrand('');
    setSku('');
    setBatchNumber('');
    setPrescriptionRequired(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Pharmacy Portal Compliance Header */}
      <div className="bg-white border border-[#CBE5DB] rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <SmartImage
            src={activePharmacy.logoUrl}
            alt={activePharmacy.nameEn}
            className="w-14 h-14 rounded-2xl object-cover border border-[#CBE5DB]"
          />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#2F6F5E] flex items-center gap-1.5">
              <Stethoscope className="w-3.5 h-3.5" />
              LICENSED PHARMACY PORTAL · ISOLATED VIEW
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl text-[#23191C]">
              {activePharmacy.nameEn}
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-[#1F4F42]">
              <span className="inline-flex items-center gap-1 font-semibold">
                <ShieldCheck className="w-4 h-4 text-[#2F6F5E]" />
                License #{activePharmacy.pharmacyLicenseNumber} (
                {activePharmacy.pharmacyVerificationStatus})
              </span>
              <button
                type="button"
                onClick={() => navigate({ page: 'storefront', slug: activePharmacy.slug })}
                className="text-[#5B1D30] underline font-medium"
              >
                /store/{activePharmacy.slug}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-[#6E6165] font-medium">Switch Demo Pharmacy:</label>
          <select
            value={activePharmacy.id}
            onChange={(e) => switchPreviewPortal('pharmacy', e.target.value)}
            aria-label="Switch active pharmacy"
            className="px-3 py-2 text-xs font-semibold bg-[#EFF7F4] border border-[#CBE5DB] rounded-xl text-[#1F4F42]"
          >
            {pharmacyStores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nameEn} ({p.pharmacyLicenseNumber})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Pharmacy Gross Sales', value: formatEGP(analytics.grossSalesEgp, locale) },
          { label: 'Net Pharmacy Earnings', value: formatEGP(analytics.netEarningsEgp, locale) },
          {
            label: 'Expiring Soon Alerts (<=90d)',
            value: `${expiringSoonCount} SKU(s)`,
            warn: expiringSoonCount > 0,
          },
          {
            label: 'Pharmacy Commission Tier',
            value: `${commissionInfo?.ratePercent ?? 8.5}% (${commissionInfo?.scope})`,
          },
        ].map((k) => (
          <div
            key={k.label}
            className={`bg-white border rounded-2xl p-5 ${
              k.warn ? 'border-[#D99B66]' : 'border-[#EADDE0]'
            }`}
          >
            <p className="text-xs text-[#7D6B70]">{k.label}</p>
            <p
              className={`font-serif text-2xl font-semibold mt-1 tabular-nums ${
                k.warn ? 'text-[#9A5218]' : 'text-[#23191C]'
              }`}
            >
              {k.value}
            </p>
          </div>
        ))}
      </div>

      {/* Portal Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#EADDE0] pb-3">
        {[
          { id: 'expiry', label: `Batch & Expiry Tracking (${ownProducts.length})`, icon: CalendarClock },
          { id: 'inventory', label: 'Add Permitted Products & CSV', icon: Package },
          { id: 'orders', label: `Pharmacy Orders (${ownSuborders.length})`, icon: ShoppingBag },
          { id: 'finance', label: 'Financial Reporting', icon: Wallet },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              tab === item.id
                ? 'bg-[#2F6F5E] text-white'
                : 'bg-white border border-[#EADDE0] text-[#55474B] hover:border-[#2F6F5E]'
            }`}
          >
            <item.icon className="w-3.5 h-3.5" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: EXPIRATION DATE & BATCH TRACKING */}
      {tab === 'expiry' && (
        <div className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EADDE0] flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl text-[#23191C]">
                Pharmacy Batch & Expiration Date Compliance Monitor
              </h2>
              <p className="text-xs text-[#6E6165]">
                Track every OTC, dermocosmetic, and vitamin batch to ensure fresh patient dispatch.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-[#EFF7F4] text-[#1F4F42] uppercase">
                <tr>
                  <th className="px-5 py-3 text-start">Product</th>
                  <th className="px-4 py-3 text-start">Regulatory Class</th>
                  <th className="px-4 py-3 text-start">Batch #</th>
                  <th className="px-4 py-3 text-start">Expiry Date</th>
                  <th className="px-4 py-3 text-start">Stock</th>
                  <th className="px-4 py-3 text-start">Expiry Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EAEB]">
                {ownProducts.map((p) => {
                  const status = getExpiryStatus(p.expiryDate);
                  return (
                    <tr key={p.id}>
                      <td className="px-5 py-3 font-medium text-[#23191C]">
                        {p.nameEn}
                        <span className="block text-[11px] text-[#7D6B70] font-mono">{p.sku}</span>
                      </td>
                      <td className="px-4 py-3 text-[#1F4F42] font-medium">{p.regulatoryClass}</td>
                      <td className="px-4 py-3 font-mono">{p.batchNumber || '—'}</td>
                      <td className="px-4 py-3 font-mono">
                        <input
                          type="date"
                          value={p.expiryDate || ''}
                          onChange={(e) =>
                            void updateVendorProduct(p.id, { expiryDate: e.target.value })
                          }
                          aria-label={`Expiry date for ${p.nameEn}`}
                          className="px-2 py-1 border border-[#EADDE0] rounded-lg text-xs"
                        />
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <input
                          type="number"
                          min={0}
                          value={p.stock}
                          onChange={(e) =>
                            void updateVendorProduct(p.id, {
                              stock: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          aria-label={`Stock for ${p.nameEn}`}
                          className="w-20 px-2 py-1 border border-[#EADDE0] rounded-lg"
                        />
                      </td>
                      <td className="px-4 py-3">
                        {status === 'expired' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#A3293E]">
                            <ShieldAlert className="w-3.5 h-3.5" /> Expired — Remove
                          </span>
                        ) : status === 'expiring_soon' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#9A5218]">
                            <AlertTriangle className="w-3.5 h-3.5" /> Expiring &lt;= 90d
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#2F6F5E]">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Compliant
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: ADD PERMITTED PHARMACY ITEMS + RX COMPLIANCE GUARDRAIL */}
      {tab === 'inventory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddPharmacyProduct}
            className="lg:col-span-7 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-serif text-xl text-[#23191C] flex items-center gap-2">
              <Plus className="w-5 h-5 text-[#2F6F5E]" />
              Publish Permitted Non-Rx Pharmacy Product
            </h2>
            <div className="bg-[#EFF7F4] border border-[#CBE5DB] rounded-xl p-3.5 text-xs text-[#1F4F42]">
              <strong>Regulatory Guardrail Active:</strong> Only legally permitted OTC,
              Dermocosmetics, Vitamins &amp; Wellness, and Medical Supplies are allowed. Attempting
              to list prescription-only medications or antibiotics is hard-blocked in both UI and
              Firestore security rules.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Product Name (EN) *"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="text"
                placeholder="Product Name (AR)"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="text"
                placeholder="Manufacturer / Brand"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MarketplaceCategory)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              >
                {PHARMACY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={regulatoryClass}
                onChange={(e) => setRegulatoryClass(e.target.value as RegulatoryClass)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              >
                <option value="Dermocosmetic">Dermocosmetic</option>
                <option value="OTC Permitted">OTC Permitted</option>
                <option value="Vitamins & Wellness">Vitamins &amp; Wellness</option>
                <option value="Medical Supply">Medical Supply</option>
                <option value="Personal Care">Personal Care</option>
              </select>
              <input
                type="number"
                required
                min={1}
                placeholder="Price (EGP) *"
                value={priceEgp}
                onChange={(e) => setPriceEgp(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="text"
                required
                placeholder="SKU *"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="number"
                required
                min={0}
                placeholder="Stock *"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="text"
                placeholder="Batch Number (e.g. VP-2609B)"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#6E6165] cursor-pointer">
              <input
                type="checkbox"
                checked={prescriptionRequired}
                onChange={(e) => setPrescriptionRequired(e.target.checked)}
                className="accent-[#A3293E]"
              />
              <span>
                Requires Physician Prescription (Rx) — <em>checking this tests the hard compliance block</em>
              </span>
            </label>

            {complianceError && (
              <div className="bg-[#FDF2F4] border border-[#EBC5CD] rounded-xl p-3.5 text-xs text-[#A3293E] font-medium flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{complianceError}</span>
              </div>
            )}

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#2F6F5E] text-white text-xs font-semibold hover:bg-[#235447]"
            >
              Validate &amp; Publish Pharmacy SKU
            </button>
          </form>

          {/* Pharmacy CSV Import */}
          <div className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl text-[#23191C] flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[#2F6F5E]" />
                Pharmacy Bulk CSV
              </h2>
              <button
                type="button"
                onClick={() => setCsvText(SAMPLE_PHARMA_CSV)}
                className="text-xs font-semibold text-[#2F6F5E] hover:underline"
              >
                Load Sample (Includes Rx Test)
              </button>
            </div>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="Paste pharmacy CSV with expiryDate, batchNumber, prescriptionRequired..."
              className="w-full p-3 text-xs font-mono bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCsvPreview(parseProductsCsv(csvText, activePharmacy))}
                className="px-4 py-2 rounded-xl border border-[#EADDE0] text-xs font-semibold"
              >
                Screen Compliance
              </button>
              {csvPreview && csvPreview.valid.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await bulkImportCsvProducts(activePharmacy.id, csvPreview.valid);
                    setCsvText('');
                    setCsvPreview(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#2F6F5E] text-white text-xs font-semibold"
                >
                  Import {csvPreview.valid.length} Permitted SKU(s)
                </button>
              )}
            </div>
            {csvPreview && (
              <div className="text-xs bg-[#FCF9F7] border border-[#EADDE0] rounded-xl p-3 space-y-1">
                <p className="text-[#2F6F5E] font-semibold">
                  Permitted rows: {csvPreview.valid.length}
                </p>
                {csvPreview.invalid.map((inv) => (
                  <p key={inv.rowNumber} className="text-[#A3293E]">
                    Blocked Row {inv.rowNumber} ({inv.nameEn}): {inv.error}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PHARMACY ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {ownSuborders.length === 0 ? (
            <p className="text-sm text-[#6E6165]">No pharmacy suborders yet.</p>
          ) : (
            ownSuborders.map((sub) => (
              <div key={sub.id} className="bg-white border border-[#EADDE0] rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-[#23191C]">
                      Pharmacy Suborder <span className="font-mono text-[#2F6F5E]">{sub.id}</span>
                    </p>
                    <p className="text-xs text-[#6E6165]">
                      Patient/Customer: {sub.customerName} · {sub.customerPhone} · {sub.address}
                    </p>
                  </div>
                  <select
                    value={sub.status}
                    onChange={(e) =>
                      void advanceSuborderStatus(sub.id, e.target.value as SuborderStatus)
                    }
                    className="px-3 py-2 text-xs font-semibold bg-[#EFF7F4] border border-[#CBE5DB] rounded-xl text-[#1F4F42]"
                  >
                    {(
                      [
                        'Pending',
                        'Confirmed',
                        'Preparing',
                        'Ready for Pickup',
                        'Out for Delivery',
                        'Delivered',
                        'Cancelled',
                      ] as SuborderStatus[]
                    ).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-xs text-[#55474B] space-y-1">
                  {sub.items.map((it) => (
                    <p key={it.sku}>
                      {it.quantity}× {it.nameEn} ({it.sku}) —{' '}
                      {formatEGP(it.unitPriceEgp * it.quantity, locale)}
                    </p>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: FINANCIAL REPORTING */}
      {tab === 'finance' && (
        <div className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EADDE0]">
            <h2 className="font-serif text-xl text-[#23191C]">
              Pharmacy Financial Settlement Ledger ({ownSettlements.length})
            </h2>
            <p className="text-xs text-[#6E6165]">
              Ledger calculation of gross sales, pharmacy commission tier, and net settlement balance
              (no automated live payout transfer in preview mode).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs tabular-nums">
              <thead className="bg-[#EFF7F4] text-[#1F4F42] uppercase">
                <tr>
                  <th className="px-5 py-3 text-start">Settlement ID</th>
                  <th className="px-4 py-3 text-start">Suborder</th>
                  <th className="px-4 py-3 text-start">Gross</th>
                  <th className="px-4 py-3 text-start">Commission</th>
                  <th className="px-4 py-3 text-start">Net Pharmacy</th>
                  <th className="px-4 py-3 text-start">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EAEB]">
                {ownSettlements.map((st) => (
                  <tr key={st.id}>
                    <td className="px-5 py-3 font-mono text-[#2F6F5E]">{st.id}</td>
                    <td className="px-4 py-3 font-mono">{st.suborderId}</td>
                    <td className="px-4 py-3">{formatEGP(st.grossAmountEgp, locale)}</td>
                    <td className="px-4 py-3 text-[#A3293E]">
                      -{formatEGP(st.commissionEgp, locale)}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#2F6F5E]">
                      {formatEGP(st.netSellerAmountEgp, locale)}
                    </td>
                    <td className="px-4 py-3 font-semibold">{st.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
