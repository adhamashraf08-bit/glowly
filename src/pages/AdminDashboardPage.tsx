import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  CloudUpload,
  MapPin,
  MessageSquareWarning,
  Package,
  Percent,
  ShieldCheck,
  ShoppingBag,
  Store as StoreIcon,
  XCircle,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import type {
  CommissionScope,
  SettlementStatus,
  SuborderStatus,
} from '../shared/marketplaceTypes';
import { formatEGP } from '../utils/marketplaceLogic';

export function AdminDashboardPage() {
  const {
    locale,
    firebaseUser,
    currentUser,
    stores,
    products,
    applications,
    orders,
    suborders,
    settlements,
    commissionRules,
    deliveryZones,
    coupons,
    banners,
    complaints,
    reviewSellerApplication,
    updateStoreGovernance,
    moderateProduct,
    advanceSuborderStatus,
    saveCommissionRule,
    toggleCommissionRule,
    updateSettlementStatus,
    saveDeliveryZone,
    saveBanner,
    saveAdminCoupon,
    updateComplaintStatus,
    syncSeedToFirestore,
  } = useMarketplace();

  const [tab, setTab] = useState<
    'overview' | 'approvals' | 'products' | 'orders' | 'commissions' | 'config' | 'complaints'
  >('overview');

  const [prodSearch, setProdSearch] = useState('');
  const [prodPage, setProdPage] = useState(1);
  const PAGE_SIZE = 8;

  // New commission rule form
  const [ruleScope, setRuleScope] = useState<CommissionScope>('category');
  const [ruleTarget, setRuleTarget] = useState('Skincare');
  const [ruleLabel, setRuleLabel] = useState('');
  const [ruleRate, setRuleRate] = useState('11');

  // New coupon form
  const [newCpnCode, setNewCpnCode] = useState('');
  const [newCpnTitle, setNewCpnTitle] = useState('');
  const [newCpnPct, setNewCpnPct] = useState('15');
  const [newCpnMin, setNewCpnMin] = useState('700');

  const gmvEgp = useMemo(
    () =>
      suborders
        .filter((s) => s.status !== 'Cancelled' && s.status !== 'Refunded')
        .reduce((sum, s) => sum + s.subtotalEgp, 0),
    [suborders],
  );
  const commissionRevEgp = useMemo(
    () =>
      suborders
        .filter((s) => s.status !== 'Cancelled' && s.status !== 'Refunded')
        .reduce((sum, s) => sum + s.commissionEgp, 0),
    [suborders],
  );
  const pendingApps = useMemo(
    () => applications.filter((a) => a.status === 'pending'),
    [applications],
  );

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return products.filter((p) =>
      q ? `${p.nameEn} ${p.brand} ${p.storeName} ${p.sku}`.toLowerCase().includes(q) : true,
    );
  }, [prodSearch, products]);

  const totalProdPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const paginatedProducts = filteredProducts.slice(
    (prodPage - 1) * PAGE_SIZE,
    prodPage * PAGE_SIZE,
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="bg-[#23191C] text-white rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2C5CF] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            GLOWLY CENTRAL MARKETPLACE ADMINISTRATION
          </p>
          <h1 className="font-serif text-3xl mt-1">Platform Governance Console</h1>
          <p className="text-xs text-[#D9C4CA] mt-1">
            Approve stores &amp; pharmacy licenses, moderate multi-vendor listings, configure
            commission tiers, delivery zones, coupons, and settlements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {firebaseUser && currentUser.role === 'admin' && (
            <button
              type="button"
              onClick={() => void syncSeedToFirestore()}
              className="px-4 py-2.5 rounded-xl bg-[#B95B6E] text-white text-xs font-semibold hover:bg-[#9B4457] inline-flex items-center gap-1.5"
            >
              <CloudUpload className="w-4 h-4" />
              Sync Demo Data to Cloud Firestore
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#EADDE0] pb-3">
        {[
          { id: 'overview', label: 'Overview & KPIs', icon: BarChart3 },
          {
            id: 'approvals',
            label: `Stores & Approvals (${pendingApps.length} pending)`,
            icon: StoreIcon,
          },
          { id: 'products', label: `Products (${products.length})`, icon: Package },
          { id: 'orders', label: `Orders & Suborders (${suborders.length})`, icon: ShoppingBag },
          { id: 'commissions', label: 'Commissions & Settlements', icon: Percent },
          { id: 'config', label: 'Zones, Coupons & Banners', icon: MapPin },
          { id: 'complaints', label: `Complaints (${complaints.length})`, icon: MessageSquareWarning },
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
              { label: 'Marketplace GMV', value: formatEGP(gmvEgp, locale) },
              { label: 'Platform Commission Revenue', value: formatEGP(commissionRevEgp, locale) },
              {
                label: 'Approved Stores / Pharmacies',
                value: `${stores.filter((s) => s.approvalStatus === 'approved').length} (${stores.filter((s) => s.pharmacyVerificationStatus === 'verified').length} verified Rx-free pharmacies)`,
              },
              {
                label: 'Pending Vendor Applications',
                value: String(pendingApps.length),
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-3">
              <h2 className="font-serif text-xl text-[#23191C]">Vendor GMV Leaderboard</h2>
              {stores
                .filter((s) => s.approvalStatus === 'approved')
                .map((s) => {
                  const vendorGmv = suborders
                    .filter((sub) => sub.storeId === s.id && sub.status !== 'Cancelled')
                    .reduce((sum, sub) => sum + sub.subtotalEgp, 0);
                  const pct = gmvEgp > 0 ? Math.min(100, Math.round((vendorGmv / gmvEgp) * 100)) : 0;
                  return (
                    <div key={s.id} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-semibold text-[#23191C]">{s.nameEn}</span>
                        <span className="tabular-nums text-[#5B1D30] font-semibold">
                          {formatEGP(vendorGmv, locale)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F4EAEB] overflow-hidden">
                        <div className="h-full bg-[#5B1D30]" style={{ width: `${Math.max(4, pct)}%` }} />
                      </div>
                    </div>
                  );
                })}
            </div>

            <div className="bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-3">
              <h2 className="font-serif text-xl text-[#23191C]">Pending Governance Queue</h2>
              {pendingApps.length === 0 ? (
                <p className="text-sm text-[#2F6F5E]">All partner applications have been reviewed.</p>
              ) : (
                pendingApps.map((a) => (
                  <div
                    key={a.id}
                    className="p-3.5 rounded-xl bg-[#FCF9F7] border border-[#EADDE0] flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#23191C]">{a.storeName}</p>
                      <p className="text-[#6E6165]">
                        {a.businessType} · {a.governorate}
                        {a.pharmacyLicenseNumber ? ` · Lic: ${a.pharmacyLicenseNumber}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('approvals')}
                      className="px-3 py-1.5 rounded-lg bg-[#5B1D30] text-white font-semibold"
                    >
                      Review
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SELLER & PHARMACY APPROVALS */}
      {tab === 'approvals' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-2xl text-[#23191C]">
              Partner Onboarding Applications ({applications.length})
            </h2>
            <div className="space-y-4">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="border border-[#EADDE0] rounded-2xl p-5 bg-[#FCF9F7] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-lg font-semibold text-[#23191C]">
                        {app.storeName}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#EADDE0] font-semibold text-[#5B1D30]">
                        {app.businessType}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] ${
                          app.status === 'approved'
                            ? 'bg-[#EFF7F4] text-[#2F6F5E]'
                            : app.status === 'rejected'
                              ? 'bg-[#FDF2F4] text-[#A3293E]'
                              : 'bg-[#FEF6E7] text-[#9A5218]'
                        }`}
                      >
                        {app.status}
                      </span>
                    </div>
                    <p className="text-[#55474B]">
                      Owner: {app.ownerName} ({app.email} · {app.phone}) · {app.governorate}
                    </p>
                    <p className="text-[#6E6165]">
                      Commercial Reg: {app.commercialRegisterDoc || '—'} · Tax ID: {app.taxId || '—'}
                    </p>
                    {app.businessType === 'Pharmacy' && (
                      <p className="text-[#1F4F42] font-semibold">
                        Pharmacy License: {app.pharmacyLicenseNumber || 'Missing'} · Syndicate Doc:{' '}
                        {app.pharmacySyndicateDoc || '—'}
                      </p>
                    )}
                    <p className="text-[#55474B]">{app.description}</p>
                  </div>

                  {app.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void reviewSellerApplication(app.id, 'approved')}
                        className="px-4 py-2 rounded-xl bg-[#2F6F5E] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#225547]"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {app.businessType === 'Pharmacy' ? 'Verify & Approve Pharmacy' : 'Approve Store'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void reviewSellerApplication(app.id, 'rejected', 'Incomplete verification docs')
                        }
                        className="px-4 py-2 rounded-xl border border-[#EBC5CD] text-[#A3293E] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#FDF2F4]"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Active Stores Governance */}
          <div className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EADDE0]">
              <h2 className="font-serif text-xl text-[#23191C]">
                Registered Storefronts ({stores.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="bg-[#FCF5F6] text-[#7D6B70] uppercase">
                  <tr>
                    <th className="px-5 py-3 text-start">Storefront</th>
                    <th className="px-4 py-3 text-start">Type</th>
                    <th className="px-4 py-3 text-start">Status</th>
                    <th className="px-4 py-3 text-start">Pharmacy Verification</th>
                    <th className="px-4 py-3 text-start">Featured</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4EAEB]">
                  {stores.map((s) => (
                    <tr key={s.id}>
                      <td className="px-5 py-3 font-semibold text-[#23191C]">
                        {s.nameEn}
                        <span className="block text-[11px] text-[#7D6B70] font-normal">
                          /store/{s.slug}
                        </span>
                      </td>
                      <td className="px-4 py-3">{s.businessType}</td>
                      <td className="px-4 py-3">
                        <select
                          value={s.approvalStatus}
                          onChange={(e) =>
                            void updateStoreGovernance(s.id, {
                              approvalStatus: e.target.value as typeof s.approvalStatus,
                            })
                          }
                          className="px-2 py-1 border border-[#EADDE0] rounded-lg bg-[#FCF9F7]"
                        >
                          <option value="approved">approved</option>
                          <option value="pending">pending</option>
                          <option value="suspended">suspended</option>
                          <option value="rejected">rejected</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        {s.businessType === 'Pharmacy' ? (
                          <select
                            value={s.pharmacyVerificationStatus}
                            onChange={(e) =>
                              void updateStoreGovernance(s.id, {
                                pharmacyVerificationStatus:
                                  e.target.value as typeof s.pharmacyVerificationStatus,
                              })
                            }
                            className="px-2 py-1 border border-[#CBE5DB] rounded-lg bg-[#EFF7F4] text-[#1F4F42] font-semibold"
                          >
                            <option value="verified">verified</option>
                            <option value="pending">pending</option>
                            <option value="rejected">rejected</option>
                          </select>
                        ) : (
                          <span className="text-[#9A8A8E]">N/A</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={s.featured}
                          onChange={(e) =>
                            void updateStoreGovernance(s.id, { featured: e.target.checked })
                          }
                          aria-label={`Feature ${s.nameEn}`}
                          className="accent-[#5B1D30]"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PRODUCT MODERATION WITH SEARCH & PAGINATION */}
      {tab === 'products' && (
        <div className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EADDE0] flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl text-[#23191C]">
              Multi-Vendor Product Moderation ({filteredProducts.length})
            </h2>
            <input
              type="text"
              value={prodSearch}
              onChange={(e) => {
                setProdSearch(e.target.value);
                setProdPage(1);
              }}
              placeholder="Search SKU, product, or store..."
              className="px-3.5 py-2 text-xs bg-[#FCF9F7] border border-[#EADDE0] rounded-xl w-64"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-[#FCF5F6] text-[#7D6B70] uppercase">
                <tr>
                  <th className="px-5 py-3 text-start">Product</th>
                  <th className="px-4 py-3 text-start">Vendor</th>
                  <th className="px-4 py-3 text-start">Class</th>
                  <th className="px-4 py-3 text-start">Price</th>
                  <th className="px-4 py-3 text-start">Moderation</th>
                  <th className="px-4 py-3 text-start">Featured</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EAEB]">
                {paginatedProducts.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3 font-medium text-[#23191C]">
                      {p.nameEn}
                      <span className="block text-[10px] font-mono text-[#7D6B70]">{p.sku}</span>
                    </td>
                    <td className="px-4 py-3">{p.storeName}</td>
                    <td className="px-4 py-3">{p.regulatoryClass}</td>
                    <td className="px-4 py-3 tabular-nums font-semibold">
                      {formatEGP(p.priceEgp, locale)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={p.moderationStatus}
                        onChange={(e) =>
                          void moderateProduct(p.id, {
                            moderationStatus: e.target.value as typeof p.moderationStatus,
                          })
                        }
                        className="px-2 py-1 border border-[#EADDE0] rounded-lg bg-[#FCF9F7]"
                      >
                        <option value="approved">approved</option>
                        <option value="pending">pending</option>
                        <option value="rejected">rejected</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={p.featured}
                        onChange={(e) =>
                          void moderateProduct(p.id, { featured: e.target.checked })
                        }
                        aria-label={`Feature product ${p.nameEn}`}
                        className="accent-[#5B1D30]"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-6 py-3 border-t border-[#EADDE0] flex items-center justify-between text-xs text-[#6E6165]">
            <span>
              Page {prodPage} of {totalProdPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={prodPage <= 1}
                onClick={() => setProdPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg border border-[#EADDE0] disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={prodPage >= totalProdPages}
                onClick={() => setProdPage((p) => Math.min(totalProdPages, p + 1))}
                className="px-3 py-1 rounded-lg border border-[#EADDE0] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ALL ORDERS & VENDOR SUBORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.map((ord) => {
            const subs = suborders.filter((s) => s.parentOrderId === ord.id);
            return (
              <div key={ord.id} className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden">
                <div className="px-6 py-4 bg-[#FCF5F6] border-b border-[#EADDE0] flex flex-wrap justify-between gap-2 text-xs">
                  <div>
                    <strong className="font-mono text-[#5B1D30]">{ord.id}</strong> ·{' '}
                    {ord.customerName} ({ord.governorate}) · {ord.paymentMethod}
                  </div>
                  <div className="font-bold tabular-nums">
                    Grand Total: {formatEGP(ord.grandTotalEgp, locale)} ({subs.length} suborders)
                  </div>
                </div>
                <div className="divide-y divide-[#F4EAEB]">
                  {subs.map((sub) => (
                    <div
                      key={sub.id}
                      className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#23191C]">
                          {sub.id} — {sub.storeName}
                        </p>
                        <p className="text-[#6E6165]">
                          {sub.deliveryModel} · Commission ({sub.commissionRatePercent}%):{' '}
                          {formatEGP(sub.commissionEgp, locale)} · Net Seller:{' '}
                          {formatEGP(sub.netSellerAmountEgp, locale)}
                        </p>
                      </div>
                      <select
                        value={sub.status}
                        onChange={(e) =>
                          void advanceSuborderStatus(sub.id, e.target.value as SuborderStatus)
                        }
                        className="px-3 py-1.5 border border-[#EADDE0] rounded-xl bg-[#FCF9F7] font-semibold text-[#5B1D30]"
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
                            'Refunded',
                          ] as SuborderStatus[]
                        ).map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 5: COMMISSIONS & SETTLEMENTS */}
      {tab === 'commissions' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!ruleLabel.trim() || !ruleTarget.trim()) return;
                await saveCommissionRule({
                  scope: ruleScope,
                  targetKey: ruleTarget.trim(),
                  label: ruleLabel.trim(),
                  ratePercent: Math.min(60, Math.max(0, Number(ruleRate) || 0)),
                  active: true,
                });
                setRuleLabel('');
              }}
              className="lg:col-span-5 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-3"
            >
              <h2 className="font-serif text-xl text-[#23191C]">Add Commission Rule</h2>
              <p className="text-xs text-[#6E6165]">
                Priority order: Promotional → Seller-Specific → Category → Default.
              </p>
              <select
                value={ruleScope}
                onChange={(e) => setRuleScope(e.target.value as CommissionScope)}
                className="w-full px-3 py-2 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              >
                <option value="default">Default Marketplace</option>
                <option value="category">Category Rule</option>
                <option value="seller">Seller-Specific Override</option>
                <option value="promotional">Promotional Commission</option>
              </select>
              <input
                type="text"
                required
                placeholder="Target Key (e.g. Skincare, store-nour-beauty, all)"
                value={ruleTarget}
                onChange={(e) => setRuleTarget(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="text"
                required
                placeholder="Rule Label"
                value={ruleLabel}
                onChange={(e) => setRuleLabel(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <input
                type="number"
                required
                min={0}
                max={60}
                step={0.5}
                placeholder="Rate %"
                value={ruleRate}
                onChange={(e) => setRuleRate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#5B1D30] text-white text-xs font-semibold"
              >
                Save Commission Rule
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-3">
              <h2 className="font-serif text-xl text-[#23191C]">
                Active &amp; Configured Commission Tiers
              </h2>
              <div className="divide-y divide-[#F4EAEB]">
                {commissionRules.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#23191C]">
                        {r.label} — <span className="text-[#5B1D30]">{r.ratePercent}%</span>
                      </p>
                      <p className="text-[#7D6B70]">
                        Scope: {r.scope} · Target: <code>{r.targetKey}</code>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleCommissionRule(r.id, !r.active)}
                      className={`px-3 py-1 rounded-lg font-semibold ${
                        r.active ? 'bg-[#EFF7F4] text-[#2F6F5E]' : 'bg-[#F4EAEB] text-[#7D6B70]'
                      }`}
                    >
                      {r.active ? 'Active' : 'Paused'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Settlements Governance Table */}
          <div className="bg-white border border-[#EADDE0] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EADDE0]">
              <h2 className="font-serif text-xl text-[#23191C]">
                Marketplace Settlement Ledger ({settlements.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs tabular-nums">
                <thead className="bg-[#FCF5F6] text-[#7D6B70] uppercase">
                  <tr>
                    <th className="px-5 py-3 text-start">Settlement</th>
                    <th className="px-4 py-3 text-start">Vendor</th>
                    <th className="px-4 py-3 text-start">Gross</th>
                    <th className="px-4 py-3 text-start">Commission</th>
                    <th className="px-4 py-3 text-start">Net Seller</th>
                    <th className="px-4 py-3 text-start">Ledger Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4EAEB]">
                  {settlements.map((st) => (
                    <tr key={st.id}>
                      <td className="px-5 py-3 font-mono">{st.id}</td>
                      <td className="px-4 py-3 font-medium">{st.storeName}</td>
                      <td className="px-4 py-3">{formatEGP(st.grossAmountEgp, locale)}</td>
                      <td className="px-4 py-3 text-[#5B1D30]">
                        {formatEGP(st.commissionEgp, locale)}
                      </td>
                      <td className="px-4 py-3 font-bold text-[#2F6F5E]">
                        {formatEGP(st.netSellerAmountEgp, locale)}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={st.status}
                          onChange={(e) =>
                            void updateSettlementStatus(st.id, e.target.value as SettlementStatus)
                          }
                          className="px-2 py-1 border border-[#EADDE0] rounded-lg bg-[#FCF9F7]"
                        >
                          <option value="Pending Clearance">Pending Clearance</option>
                          <option value="Ready for Settlement">Ready for Settlement</option>
                          <option value="Settled (Ledger)">Settled (Ledger)</option>
                          <option value="Refunded">Refunded</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: DELIVERY ZONES, COUPONS & BANNERS */}
      {tab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-xl text-[#23191C]">Egyptian Delivery Zones</h2>
            <div className="space-y-3">
              {deliveryZones.map((z) => (
                <div
                  key={z.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FCF9F7] border border-[#EADDE0] text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#23191C]">
                      {z.governorateEn} / {z.governorateAr}
                    </p>
                    <p className="text-[#6E6165]">{z.estimatedWindow}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={z.baseFeeEgp}
                      onChange={(e) =>
                        void saveDeliveryZone({
                          ...z,
                          baseFeeEgp: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      aria-label={`Base fee for ${z.governorateEn}`}
                      className="w-20 px-2 py-1 border border-[#EADDE0] rounded-lg bg-white tabular-nums"
                    />
                    <span className="text-[#7D6B70]">EGP</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            {/* Platform Coupons */}
            <div className="bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-xl text-[#23191C]">Platform Coupons</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newCpnCode.trim() || !newCpnTitle.trim()) return;
                  await saveAdminCoupon({
                    code: newCpnCode,
                    title: newCpnTitle,
                    discountPercent: Number(newCpnPct) || 10,
                    minSpendEgp: Number(newCpnMin) || 0,
                    active: true,
                  });
                  setNewCpnCode('');
                  setNewCpnTitle('');
                }}
                className="grid grid-cols-2 gap-2 text-xs"
              >
                <input
                  type="text"
                  required
                  placeholder="Code (e.g. CAIRO20)"
                  value={newCpnCode}
                  onChange={(e) => setNewCpnCode(e.target.value)}
                  className="px-3 py-2 bg-[#FCF9F7] border border-[#EADDE0] rounded-xl uppercase"
                />
                <input
                  type="text"
                  required
                  placeholder="Title"
                  value={newCpnTitle}
                  onChange={(e) => setNewCpnTitle(e.target.value)}
                  className="px-3 py-2 bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
                />
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={newCpnPct}
                  onChange={(e) => setNewCpnPct(e.target.value)}
                  className="px-3 py-2 bg-[#FCF9F7] border border-[#EADDE0] rounded-xl"
                />
                <button
                  type="submit"
                  className="py-2 rounded-xl bg-[#5B1D30] text-white font-semibold"
                >
                  Create Coupon
                </button>
              </form>
              <div className="divide-y divide-[#F4EAEB] text-xs">
                {coupons.map((c) => (
                  <div key={c.id} className="py-2 flex justify-between">
                    <span>
                      <strong className="font-mono text-[#5B1D30]">{c.code}</strong> — {c.title}
                    </span>
                    <span className="font-semibold">{c.discountPercent}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Homepage Banners */}
            <div className="bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-3">
              <h2 className="font-serif text-xl text-[#23191C]">Homepage Campaign Banners</h2>
              {banners.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl bg-[#FCF9F7] border border-[#EADDE0] flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#23191C]">{b.titleEn}</p>
                    <p className="text-[#6E6165]">{b.titleAr}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void saveBanner({ ...b, active: !b.active })}
                    className={`px-3 py-1 rounded-lg font-semibold ${
                      b.active ? 'bg-[#EFF7F4] text-[#2F6F5E]' : 'bg-[#F4EAEB] text-[#7D6B70]'
                    }`}
                  >
                    {b.active ? 'Live' : 'Hidden'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: COMPLAINTS */}
      {tab === 'complaints' && (
        <div className="bg-white border border-[#EADDE0] rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-2xl text-[#23191C]">
            Customer Support &amp; Escalated Complaints ({complaints.length})
          </h2>
          {complaints.map((c) => (
            <div
              key={c.id}
              className="p-4 rounded-xl bg-[#FCF9F7] border border-[#EADDE0] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1">
                <p className="font-semibold text-sm text-[#23191C]">
                  {c.id}: {c.subject}
                </p>
                <p className="text-[#6E6165]">
                  Customer: {c.customerName} · Suborder: {c.suborderId || 'General'} ({c.storeName || 'Marketplace'})
                </p>
                <p className="text-[#43373A]">{c.message}</p>
              </div>
              <select
                value={c.status}
                onChange={(e) =>
                  void updateComplaintStatus(
                    c.id,
                    e.target.value as typeof c.status,
                    e.target.value === 'Resolved'
                      ? 'Resolved by Glowly Marketplace Operations.'
                      : 'Under review by support specialist.',
                  )
                }
                className="px-3 py-2 border border-[#EADDE0] rounded-xl bg-white font-semibold text-[#5B1D30]"
              >
                <option value="Open">Open</option>
                <option value="In Review">In Review</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
