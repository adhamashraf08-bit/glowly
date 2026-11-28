import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  Package,
  Plus,
  Printer,
  Settings,
  ShoppingBag,
  Store as StoreIcon,
  Tag,
  Trash2,
  Wallet,
} from 'lucide-react';
import { SmartImage } from '../components/SmartImage';
import { useMarketplace } from '../context/MarketplaceContext';
import { BEAUTY_CATEGORIES } from '../shared/i18n';
import type {
  DeliveryModel,
  MarketplaceCategory,
  Suborder,
  SuborderStatus,
} from '../shared/marketplaceTypes';
import {
  computeStoreAnalytics,
  formatEGP,
  parseProductsCsv,
  resolveCommissionRate,
} from '../utils/marketplaceLogic';

const SUBORDER_STATUSES: SuborderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const SAMPLE_SELLER_CSV = `nameEn,nameAr,brand,category,priceEgp,sku,stock,expiryDate,batchNumber,prescriptionRequired
Rosewater Hydrating Mist,رذاذ ماء الورد المرطب,Nour Beauty,Skincare,380,NB-MST-011,45,,,false
Velvet Shea Hand Cream,كريم اليدين بزبدة الشيا,Nour Beauty,Body Care,295,NB-HND-019,60,,,false`;

export function SellerDashboardPage() {
  const {
    locale,
    stores,
    products,
    suborders,
    settlements,
    commissionRules,
    coupons,
    activeSellerStoreId,
    switchPreviewPortal,
    createVendorProduct,
    bulkImportCsvProducts,
    updateVendorProduct,
    deleteVendorProduct,
    advanceSuborderStatus,
    updateStoreProfile,
    createVendorCoupon,
    navigate,
  } = useMarketplace();

  const beautyStores = useMemo(
    () => stores.filter((s) => s.businessType !== 'Pharmacy' && s.approvalStatus === 'approved'),
    [stores],
  );

  const activeStore =
    beautyStores.find((s) => s.id === activeSellerStoreId) ?? beautyStores[0];

  const [tab, setTab] = useState<'overview' | 'products' | 'orders' | 'promotions' | 'profile' | 'finance'>('overview');

  // New Product Form
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [brand, setBrand] = useState(activeStore?.nameEn ?? '');
  const [category, setCategory] = useState<MarketplaceCategory>('Skincare');
  const [priceEgp, setPriceEgp] = useState('550');
  const [discountPriceEgp, setDiscountPriceEgp] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [stock, setStock] = useState('30');
  const [ingredients, setIngredients] = useState('');
  const [specifications, setSpecifications] = useState('');

  // Bulk CSV state
  const [csvText, setCsvText] = useState('');
  const [csvPreview, setCsvPreview] = useState<ReturnType<typeof parseProductsCsv> | null>(null);

  // Coupon form
  const [cpnCode, setCpnCode] = useState('');
  const [cpnTitle, setCpnTitle] = useState('');
  const [cpnDiscount, setCpnDiscount] = useState('10');
  const [cpnMinSpend, setCpnMinSpend] = useState('500');

  // Printable Packing Slip
  const [printSuborder, setPrintSuborder] = useState<Suborder | null>(null);

  // Strictly isolated records for ONLY activeStore
  const ownProducts = useMemo(
    () => (activeStore ? products.filter((p) => p.storeId === activeStore.id) : []),
    [activeStore, products],
  );
  const ownSuborders = useMemo(
    () => (activeStore ? suborders.filter((s) => s.storeId === activeStore.id) : []),
    [activeStore, suborders],
  );
  const ownSettlements = useMemo(
    () => (activeStore ? settlements.filter((s) => s.storeId === activeStore.id) : []),
    [activeStore, settlements],
  );
  const ownCoupons = useMemo(
    () => (activeStore ? coupons.filter((c) => c.storeId === activeStore.id) : []),
    [activeStore, coupons],
  );

  const analytics = useMemo(
    () => (activeStore ? computeStoreAnalytics(activeStore.id, suborders) : null),
    [activeStore, suborders],
  );

  const activeCommission = useMemo(
    () =>
      activeStore
        ? resolveCommissionRate(
            commissionRules,
            activeStore.id,
            activeStore.categories[0] ?? 'Skincare',
          )
        : null,
    [activeStore, commissionRules],
  );

  if (!activeStore || !analytics) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <p className="font-serif text-2xl">No approved beauty store selected.</p>
      </div>
    );
  }

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim() || !sku.trim()) return;
    const price = Number(priceEgp);
    const discount = discountPriceEgp ? Number(discountPriceEgp) : undefined;
    const res = await createVendorProduct(activeStore.id, {
      nameEn: nameEn.trim(),
      nameAr: nameAr.trim() || nameEn.trim(),
      brand: brand.trim() || activeStore.nameEn,
      department: 'beauty',
      category,
      regulatoryClass: category === 'Personal Care' ? 'Personal Care' : 'Cosmetic',
      descriptionEn: `${nameEn.trim()} crafted and dispatched directly by ${activeStore.nameEn}.`,
      descriptionAr: `${nameAr.trim() || nameEn.trim()} من ${activeStore.nameAr}.`,
      imageUrl: '/src/assets/images/product_skincare_serum_1795764143533.jpg',
      priceEgp: price,
      discountPriceEgp: discount && discount < price ? discount : undefined,
      sku: sku.trim(),
      barcode: barcode.trim() || undefined,
      stock: Math.max(0, Math.floor(Number(stock) || 0)),
      variants: [{ id: 'v-std', label: 'Standard Size' }],
      ingredients: ingredients.trim() || 'See packaging for full INCI list.',
      specifications: specifications.trim() || `Direct from ${activeStore.nameEn}`,
      featured: false,
      trending: false,
      bestseller: false,
    });
    if (res.ok) {
      setNameEn('');
      setNameAr('');
      setSku('');
      setBarcode('');
      setDiscountPriceEgp('');
      setIngredients('');
      setSpecifications('');
    }
  };

  const handleCsvParse = () => {
    setCsvPreview(parseProductsCsv(csvText, activeStore));
  };

  const handleCsvImport = async () => {
    if (!csvPreview || csvPreview.valid.length === 0) return;
    await bulkImportCsvProducts(activeStore.id, csvPreview.valid);
    setCsvText('');
    setCsvPreview(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Isolated Vendor Portal Header */}
      <div className="bg-white border border-[#EADDE0] rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-4">
          <SmartImage
            src={activeStore.logoUrl}
            alt={activeStore.nameEn}
            className="w-14 h-14 rounded-2xl object-cover border border-[#EADDE0]"
          />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
              VENDOR-ISOLATED SELLER PORTAL · {activeStore.businessType}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl text-[#23191C]">
              {activeStore.nameEn}
            </h1>
            <p className="text-xs text-[#6E6165]">
              Viewing strictly isolated records for <strong>{activeStore.id}</strong> · Storefront:{' '}
              <button
                type="button"
                onClick={() => navigate({ page: 'storefront', slug: activeStore.slug })}
                className="text-[#5B1D30] underline font-medium"
              >
                /store/{activeStore.slug}
              </button>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-[#6E6165] font-medium">Switch Demo Store:</label>
          <select
            value={activeStore.id}
            onChange={(e) => switchPreviewPortal('seller', e.target.value)}
            aria-label="Switch active beauty seller store"
            className="px-3 py-2 text-xs font-semibold bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#23191C]"
          >
            {beautyStores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nameEn} ({s.businessType})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Portal Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#EADDE0] pb-3 no-print">
        {[
          { id: 'overview', label: 'Overview', icon: BarChart3 },
          { id: 'products', label: `Products & CSV (${ownProducts.length})`, icon: Package },
          { id: 'orders', label: `Suborders (${ownSuborders.length})`, icon: ShoppingBag },
          { id: 'promotions', label: `Promotions (${ownCoupons.length})`, icon: Tag },
          { id: 'profile', label: 'Store Profile', icon: Settings },
          { id: 'finance', label: 'Analytics & Settlements', icon: Wallet },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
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

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Gross Store Sales', value: formatEGP(analytics.grossSalesEgp, locale) },
              { label: 'Net Seller Earnings', value: formatEGP(analytics.netEarningsEgp, locale) },
              {
                label: 'Active / Pending Suborders',
                value: `${analytics.pendingCount} pending · ${analytics.completedCount} delivered`,
              },
              {
                label: 'Commission Tier',
                value: `${activeCommission?.ratePercent ?? 12}% (${activeCommission?.scope})`,
              },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-[#EADDE0] rounded-2xl p-5">
                <p className="text-xs text-[#7D6B70]">{kpi.label}</p>
                <p className="font-serif text-2xl font-semibold text-[#23191C] mt-1 tabular-nums">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-xl text-[#23191C]">Recent Store Suborders</h2>
              {ownSuborders.length === 0 ? (
                <p className="text-sm text-[#6E6165]">No suborders received for this store yet.</p>
              ) : (
                <div className="divide-y divide-[#F4EAEB]">
                  {ownSuborders.slice(0, 5).map((s) => (
                    <div key={s.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#23191C]">
                          {s.id} · {s.customerName}
                        </p>
                        <p className="text-[#6E6165]">
                          {s.items.length} SKU(s) · {s.governorate} · {s.deliveryModel}
                        </p>
                      </div>
                      <div className="text-end tabular-nums">
                        <p className="font-bold text-[#5B1D30]">{formatEGP(s.netSellerAmountEgp, locale)} net</p>
                        <p className="text-[#6E6165]">{s.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-xl text-[#23191C]">Top Performing SKUs</h2>
              <div className="space-y-3">
                {ownProducts.slice(0, 4).map((p) => (
                  <div key={p.id} className="flex items-center gap-3 text-xs">
                    <SmartImage
                      src={p.imageUrl}
                      alt={p.nameEn}
                      className="w-11 h-11 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#23191C] truncate">{p.nameEn}</p>
                      <p className="text-[#6E6165] tabular-nums">
                        SKU {p.sku} · Stock: {p.stock}
                      </p>
                    </div>
                    <span className="font-bold text-[#5B1D30] tabular-nums shrink-0">
                      {formatEGP(p.priceEgp, locale)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS & CSV BULK IMPORT */}
      {tab === 'products' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Add Single Product */}
            <form
              onSubmit={handleAddProduct}
              className="lg:col-span-7 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4"
            >
              <h2 className="font-serif text-xl text-[#23191C] flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#5B1D30]" />
                Add Product to {activeStore.nameEn}
              </h2>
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
                  placeholder="Brand"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MarketplaceCategory)}
                  className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
                >
                  {BEAUTY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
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
                  type="number"
                  min={0}
                  placeholder="Discount Price (EGP, optional)"
                  value={discountPriceEgp}
                  onChange={(e) => setDiscountPriceEgp(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
                />
                <input
                  type="text"
                  required
                  placeholder="SKU * (e.g. NB-SRM-022)"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
                />
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Stock Quantity *"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
                />
                <input
                  type="text"
                  placeholder="Barcode (EAN-13)"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
                />
                <input
                  type="text"
                  placeholder="Key Ingredients"
                  value={ingredients}
                  onChange={(e) => setIngredients(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
                />
              </div>
              <input
                type="text"
                placeholder="Specifications (e.g. Fragrance-free, 50ml)"
                value={specifications}
                onChange={(e) => setSpecifications(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold hover:bg-[#3F1120]"
              >
                Publish Product to Storefront
              </button>
            </form>

            {/* CSV Bulk Upload */}
            <div className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-xl text-[#23191C] flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-[#B95B6E]" />
                  Bulk CSV Import
                </h2>
                <button
                  type="button"
                  onClick={() => setCsvText(SAMPLE_SELLER_CSV)}
                  className="text-xs font-semibold text-[#5B1D30] hover:underline inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Load Sample CSV
                </button>
              </div>
              <p className="text-xs text-[#6E6165]">
                Columns: <code>nameEn, nameAr, brand, category, priceEgp, sku, stock</code>. Non-compliant
                or restricted pharmacy rows are automatically screened and rejected.
              </p>
              <textarea
                rows={5}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="Paste CSV rows here..."
                className="w-full p-3 text-xs font-mono bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCsvParse}
                  className="px-4 py-2 rounded-xl border border-[#EADDE0] text-xs font-semibold text-[#23191C] hover:bg-[#F8EFEF]"
                >
                  Validate CSV
                </button>
                {csvPreview && csvPreview.valid.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleCsvImport()}
                    className="px-4 py-2 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold"
                  >
                    Import {csvPreview.valid.length} Valid Row(s)
                  </button>
                )}
              </div>
              {csvPreview && (
                <div className="text-xs space-y-1 bg-[#FCF5F6] border border-[#EADDE0] rounded-xl p-3">
                  <p className="text-[#2F6F5E] font-semibold">
                    Valid rows ready: {csvPreview.valid.length}
                  </p>
                  {csvPreview.invalid.length > 0 && (
                    <div className="text-[#A3293E]">
                      <p className="font-semibold">Rejected rows: {csvPreview.invalid.length}</p>
                      {csvPreview.invalid.map((r) => (
                        <p key={r.rowNumber}>
                          Row {r.rowNumber}: {r.error}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Own Inventory Table */}
          <div className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EADDE0]">
              <h3 className="font-serif text-xl text-[#23191C]">
                {activeStore.nameEn} Inventory ({ownProducts.length} SKUs)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="bg-[#FCF5F6] text-[#7D6B70] uppercase">
                  <tr>
                    <th className="px-5 py-3 text-start">Product</th>
                    <th className="px-4 py-3 text-start">SKU</th>
                    <th className="px-4 py-3 text-start">Category</th>
                    <th className="px-4 py-3 text-start">Price (EGP)</th>
                    <th className="px-4 py-3 text-start">Stock</th>
                    <th className="px-4 py-3 text-end">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4EAEB]">
                  {ownProducts.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-3 font-medium text-[#23191C]">{p.nameEn}</td>
                      <td className="px-4 py-3 font-mono text-[#6E6165]">{p.sku}</td>
                      <td className="px-4 py-3 text-[#55474B]">{p.category}</td>
                      <td className="px-4 py-3 tabular-nums font-semibold">
                        {formatEGP(p.priceEgp, locale)}
                      </td>
                      <td className="px-4 py-3">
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
                          className="w-20 px-2 py-1 border border-[#EADDE0] rounded-lg tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-3 text-end">
                        <button
                          type="button"
                          onClick={() => void deleteVendorProduct(p.id)}
                          aria-label={`Delete ${p.nameEn}`}
                          className="p-1.5 text-[#A3293E] hover:bg-[#FDF2F4] rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: VENDOR SUBORDERS & PACKING SLIP */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {ownSuborders.length === 0 ? (
            <div className="bg-white border border-[#EADDE0] rounded-2xl p-10 text-center text-sm text-[#6E6165]">
              No suborders yet for {activeStore.nameEn}.
            </div>
          ) : (
            ownSuborders.map((sub) => (
              <div
                key={sub.id}
                className="bg-white border border-[#EADDE0] rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-sm text-[#23191C]">
                      Suborder <span className="font-mono text-[#5B1D30]">{sub.id}</span> (Parent:{' '}
                      {sub.parentOrderId})
                    </p>
                    <p className="text-xs text-[#6E6165] mt-0.5">
                      Customer: {sub.customerName} · {sub.customerPhone} · {sub.address},{' '}
                      {sub.governorate}
                    </p>
                    <p className="text-xs text-[#6E6165] mt-0.5">
                      {sub.deliveryModel} · {sub.courierName} · Tracking: {sub.trackingCode}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={sub.status}
                      onChange={(e) =>
                        void advanceSuborderStatus(sub.id, e.target.value as SuborderStatus)
                      }
                      aria-label={`Update status for ${sub.id}`}
                      className="px-3 py-2 text-xs font-semibold bg-[#FCF9F7] border border-[#EADDE0] rounded-xl text-[#5B1D30]"
                    >
                      {SUBORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setPrintSuborder(sub)}
                      className="px-3.5 py-2 rounded-xl border border-[#EADDE0] text-xs font-semibold text-[#23191C] hover:bg-[#F8EFEF] inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print Packing Slip
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#F4EAEB] text-xs">
                  {sub.items.map((it) => (
                    <div
                      key={`${sub.id}-${it.sku}`}
                      className="flex items-center justify-between bg-[#FCF9F7] p-2.5 rounded-xl"
                    >
                      <span>
                        <strong>{it.quantity}×</strong> {it.nameEn} ({it.sku})
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatEGP(it.unitPriceEgp * it.quantity, locale)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap justify-between gap-2 text-xs text-[#6E6165] pt-2 border-t border-[#F4EAEB] tabular-nums">
                  <span>Subtotal: {formatEGP(sub.subtotalEgp, locale)}</span>
                  <span>
                    Glowly Commission ({sub.commissionRatePercent}%): -
                    {formatEGP(sub.commissionEgp, locale)}
                  </span>
                  <span className="font-bold text-[#2F6F5E]">
                    Net Seller Balance: {formatEGP(sub.netSellerAmountEgp, locale)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: STORE PROMOTIONS */}
      {tab === 'promotions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!cpnCode.trim() || !cpnTitle.trim()) return;
              await createVendorCoupon(activeStore.id, {
                code: cpnCode,
                title: cpnTitle,
                discountPercent: Number(cpnDiscount) || 10,
                minSpendEgp: Number(cpnMinSpend) || 0,
              });
              setCpnCode('');
              setCpnTitle('');
            }}
            className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-serif text-xl text-[#23191C]">Create Storefront Coupon</h2>
            <input
              type="text"
              required
              placeholder="Coupon Code (e.g. NOUR20)"
              value={cpnCode}
              onChange={(e) => setCpnCode(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl uppercase"
            />
            <input
              type="text"
              required
              placeholder="Campaign Title"
              value={cpnTitle}
              onChange={(e) => setCpnTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={1}
                max={80}
                placeholder="Discount %"
                value={cpnDiscount}
                onChange={(e) => setCpnDiscount(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="number"
                min={0}
                placeholder="Min Spend (EGP)"
                value={cpnMinSpend}
                onChange={(e) => setCpnMinSpend(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold"
            >
              Launch Store Coupon
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-3">
            <h2 className="font-serif text-xl text-[#23191C]">Active Store Coupons</h2>
            {ownCoupons.length === 0 ? (
              <p className="text-sm text-[#6E6165]">No store-specific coupons yet.</p>
            ) : (
              ownCoupons.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl bg-[#FCF9F7] border border-[#EADDE0] flex items-center justify-between"
                >
                  <div>
                    <p className="font-mono font-bold text-sm text-[#5B1D30]">{c.code}</p>
                    <p className="text-xs text-[#55474B]">{c.title}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#2F6F5E] tabular-nums">
                    {c.discountPercent}% off · min {formatEGP(c.minSpendEgp, locale)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: STORE PROFILE */}
      {tab === 'profile' && (
        <div className="bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4 max-w-3xl">
          <h2 className="font-serif text-xl text-[#23191C] flex items-center gap-2">
            <StoreIcon className="w-5 h-5 text-[#5B1D30]" />
            Storefront Settings & Delivery Options
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-semibold mb-1">Store Display Name</label>
              <input
                type="text"
                value={activeStore.nameEn}
                onChange={(e) => void updateStoreProfile(activeStore.id, { nameEn: e.target.value })}
                className="w-full px-3.5 py-2 bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Delivery Model</label>
              <select
                value={activeStore.deliveryModel}
                onChange={(e) =>
                  void updateStoreProfile(activeStore.id, {
                    deliveryModel: e.target.value as DeliveryModel,
                  })
                }
                className="w-full px-3.5 py-2 bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              >
                <option value="Marketplace Delivery">Marketplace Delivery</option>
                <option value="Seller Delivery">Seller Delivery</option>
                <option value="Third-Party Courier">Third-Party Courier</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Delivery Fee (EGP)</label>
              <input
                type="number"
                min={0}
                value={activeStore.deliveryFeeEgp}
                onChange={(e) =>
                  void updateStoreProfile(activeStore.id, {
                    deliveryFeeEgp: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3.5 py-2 bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Business Hours</label>
              <input
                type="text"
                value={activeStore.businessHours}
                onChange={(e) =>
                  void updateStoreProfile(activeStore.id, { businessHours: e.target.value })
                }
                className="w-full px-3.5 py-2 bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={activeStore.isOpen}
              onChange={(e) => void updateStoreProfile(activeStore.id, { isOpen: e.target.checked })}
              className="accent-[#5B1D30]"
            />
            <span>Storefront Open & Accepting New Orders</span>
          </label>
        </div>
      )}

      {/* TAB 6: ANALYTICS & SETTLEMENT LEDGER */}
      {tab === 'finance' && (
        <div className="space-y-6">
          <div className="bg-[#FCF5F6] border border-[#EADDE0] rounded-2xl p-4 text-xs text-[#5B1D30]">
            <strong>Transparent Ledger Notice:</strong> Settlement records calculate exact Gross
            Sales, Glowly Commissions, and Net Seller Balances per suborder. Automated bank payout
            disbursements are not connected in this preview build.
          </div>

          <div className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EADDE0]">
              <h2 className="font-serif text-xl text-[#23191C]">
                Financial Settlement Ledger ({ownSettlements.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs tabular-nums">
                <thead className="bg-[#FCF5F6] text-[#7D6B70] uppercase">
                  <tr>
                    <th className="px-5 py-3 text-start">Settlement ID</th>
                    <th className="px-4 py-3 text-start">Suborder</th>
                    <th className="px-4 py-3 text-start">Gross</th>
                    <th className="px-4 py-3 text-start">Commission</th>
                    <th className="px-4 py-3 text-start">Net Seller</th>
                    <th className="px-4 py-3 text-start">Ledger Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4EAEB]">
                  {ownSettlements.map((st) => (
                    <tr key={st.id}>
                      <td className="px-5 py-3 font-mono text-[#5B1D30]">{st.id}</td>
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
        </div>
      )}

      {/* Printable Order Packing Slip Modal */}
      {printSuborder && (
        <div className="fixed inset-0 z-50 bg-[#23191C]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#EADDE0] rounded-2xl max-w-xl w-full p-8 space-y-5">
            <div className="flex items-start justify-between border-b border-[#EADDE0] pb-4">
              <div>
                <p className="font-serif text-2xl text-[#5B1D30]">glowly · Packing Slip</p>
                <p className="text-xs text-[#6E6165]">Vendor: {printSuborder.storeName}</p>
              </div>
              <div className="text-end text-xs font-mono">
                <p>Suborder: {printSuborder.id}</p>
                <p>Date: {printSuborder.createdAt}</p>
              </div>
            </div>
            <div className="text-xs space-y-1">
              <p>
                <strong>Ship To:</strong> {printSuborder.customerName} ({printSuborder.customerPhone})
              </p>
              <p>
                {printSuborder.address}, {printSuborder.governorate}
              </p>
              <p>
                <strong>Courier:</strong> {printSuborder.courierName} · Tracking:{' '}
                {printSuborder.trackingCode}
              </p>
            </div>
            <table className="w-full text-xs border-t border-b border-[#EADDE0]">
              <thead>
                <tr className="text-start text-[#7D6B70]">
                  <th className="py-2 text-start">SKU</th>
                  <th className="py-2 text-start">Item</th>
                  <th className="py-2 text-end">Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EAEB]">
                {printSuborder.items.map((i) => (
                  <tr key={i.sku}>
                    <td className="py-2 font-mono">{i.sku}</td>
                    <td className="py-2">{i.nameEn}</td>
                    <td className="py-2 text-end font-bold">{i.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => setPrintSuborder(null)}
                className="px-4 py-2 rounded-xl border border-[#EADDE0] text-xs font-semibold"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> Print Slip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
