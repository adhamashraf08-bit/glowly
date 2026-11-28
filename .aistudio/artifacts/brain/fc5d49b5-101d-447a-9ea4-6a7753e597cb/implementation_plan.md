# Glowly — Multi-Vendor Beauty & Pharmacy Marketplace

Glowly is being transformed into a production-oriented, multi-vendor beauty, cosmetics, personal care, and pharmacy marketplace for Egypt (modeled on a curated local-shops marketplace rather than a single retailer). Independent beauty brands, cosmetics boutiques, personal care retailers, and licensed pharmacies onboard, operate dedicated storefronts and isolated dashboards, and fulfill vendor-specific suborders under central Glowly administration.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The four core architectural and product decisions below were confirmed during clarification. One final confirmation gate will occur right after you approve this plan: the **Firebase Setup UI** will appear so you can approve provisioning Firebase Authentication and Cloud Firestore for your project.

- **Confirmed Decision 1 — Firebase Authentication & Cloud Firestore**: Use Firebase Auth (Google Sign-In with verified sessions) and Cloud Firestore with strict role-based security rules enforcing four roles (`Customer`, `Seller`, `Pharmacy`, `Admin`). Your account (`egymad4@gmail.com`) will be bootstrapped as the initial Platform Admin, alongside realistic seeded demo stores, pharmacies, and catalogs clearly distinguished from live external integrations.
- **Confirmed Decision 2 — Focused Multi-Vendor Beauty & Pharmacy Scope**: Refocus the entire platform cleanly on the multi-vendor marketplace (Home, Stores & Pharmacies Directory, Product Catalog, Dedicated Storefronts, Multi-Vendor Cart & Suborders, Sell on Glowly Onboarding, Isolated Seller Dashboard, Pharmacy Compliance Portal, Customer Account, and Central Admin Console), retiring the earlier single-store beauty assistant, routine builder, community, and salon modules so navigation and architecture remain sharp.
- **Confirmed Decision 3 — Bilingual English (LTR) & Arabic (RTL)**: Default to English (`dir="ltr"`) with an instant, persistent Arabic (`dir="rtl"`) language switcher covering navigation, categories, Egyptian governorates, storefront labels, checkout, and dashboards, priced in EGP.
- **Confirmed Decision 4 — Unified Checkout with Per-Vendor Suborders & Delivery**: Customers shop across multiple brands and pharmacies in a single bag; checkout automatically groups line items by vendor, calculates each vendor's delivery fee/zone and commission split, creates one parent customer Order plus N isolated vendor Suborders, and routes each Suborder exclusively to its respective seller or pharmacy.

---

## 1. Overview & Core Concept

- **What It Does**: Connects Egyptian beauty consumers with independent beauty brands, cosmetics shops, personal care stores, and licensed pharmacies through one unified marketplace. Glowly never owns vendor inventory—each approved seller controls their own storefront, catalog, SKUs, stock, pricing, promotions, and suborder fulfillment while Glowly governs onboarding approvals, pharmacy license verification, commission rates, delivery zones, and marketplace-wide discovery.
- **Target Audience & Four User Roles**:
  1. **Customers**: Discover local & regional beauty brands and nearby licensed pharmacies across Cairo, Giza, Alexandria, and major Egyptian governorates; filter/compare multi-vendor products; check out across multiple stores in one flow; track per-vendor suborder statuses.
  2. **Beauty Brands & Sellers** (*Beauty Brand, Cosmetics Store, Personal Care Store, Beauty Retailer*): Register via "Sell on Glowly", await admin approval, manage a public storefront (`/store/:slug`), upload/edit products (including bulk CSV import), manage variants/stock/promotions, fulfill incoming suborders, and view commission deductions and settlement balances.
  3. **Licensed Pharmacies**: Register through a pharmacy-specific verification workflow (license number, syndicate/ministry documentation, regulatory attestation), manage permitted OTC, dermocosmetics, wellness/vitamins, and medical supplies, track batch expiration dates, and stay blocked from selling restricted or prescription-only medications.
  4. **Glowly Admins**: Centrally govern the marketplace—review/approve/reject/suspend sellers and pharmacies, inspect verification documents, approve/moderate products, configure global/category/seller/promotional commission rules, manage delivery zones, banners, coupons, featured stores, customer complaints, and full parent-order + suborder oversight.
- **Key Value**: Brings luxury beauty-editorial curation together with Talabat-style multi-store operational clarity—giving shoppers one trustworthy cart across brands and pharmacies while giving independent Egyptian merchants isolated, scalable storefront tooling.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Marketplace Discovery & Storefront Shopping**: Customer lands on the editorial Homepage → searches products, brands, stores, or pharmacies via live autocomplete → browses Beauty (Skincare, Makeup, Haircare, Body Care, Fragrance, Beauty Tools, Personal Care) or Pharmacy (Permitted OTC, Dermocosmetics, Vitamins & Wellness, Healthcare Supplies) → visits individual storefronts (`/store/brand-name` or `/store/pharmacy-name`) showing store logo, cover, delivery areas, ETA, hours, ratings, offers, and vendor-scoped catalog.
2. **Product Detail, Comparison & Multi-Vendor Cart**: Customer inspects a multi-vendor product (showing owning store/pharmacy, verified badge, SKU/barcode, variants, ingredients/specs, stock status, similar products, and side-by-side product compare drawer) → adds items from 2+ different vendors into one cart → cart drawer visibly groups items under each vendor header with per-vendor delivery fees and free-delivery thresholds → unified checkout validates Egyptian address/governorate and generates 1 parent Order + N vendor Suborders (`Pending → Confirmed → Preparing → Ready for Pickup → Out for Delivery → Delivered`, plus `Cancelled` / `Refunded`).
3. **"Sell on Glowly" Onboarding & Admin Approval Gate**: Prospective brand, store, or pharmacy fills the multi-step registration form (business type, store details, governorate, delivery model, tax & business documents, plus mandatory pharmacy license credentials when business type is Pharmacy) → creates a `Pending` application invisible to shoppers → Admin reviews documents in the Admin Console and clicks Approve → storefront and approved products immediately become live on the marketplace.
4. **Isolated Seller & Pharmacy Portals**: Approved seller signs in → accesses only their own KPIs, product catalog (single add/edit/delete + CSV bulk upload), SKU/variant/stock controls, incoming vendor suborders (accept/reject, confirm stock, advance prep status, printable packing slip), promotions/bundles, store profile, and finance/commission settlement ledger. Pharmacies see additional License Verification status, Compliance Guardrails (blocking prescription-only listings), and Expiration Date / Batch alerts.
5. **Central Glowly Admin Console**: Admin switches across searchable, filterable, paginated management views for Marketplace Analytics, Seller & Pharmacy Approvals (with document review), Product Moderation & Regulatory Compliance, All Orders & Suborders Drill-Down, Commission Rules & Settlement Ledger (explicitly marked as ledger-only without live payout gateway), Delivery Zones & Couriers, Homepage Banners / Featured Stores / Coupons, and Customer Complaints.

### Visual Identity & Theme
- **Aesthetic Direction**: Modern luxury beauty-tech editorial paired with clean operational precision—warm, calm, magazine-inspired storefront browsing and crisp, spacious data tables inside merchant/admin workspaces. Zero generic ecommerce flash-sale clutter, zero static pill-badge spam, and strict single-level card elevation.
- **Color Palette & Mood (60-30-10 Discipline)**:
  - *Dominant Canvas (60%)*: Warm Cream (`#FCF9F7`) and pure crisp White (`#FFFFFF`) for product imagery and editorial cards.
  - *Structural Surfaces (30%)*: Blush Pink (`#F8EFEF`), Soft Rose Hairlines (`#EADDE0`), and Neutral Slate-Plum Body Copy (`#54464A` / `#6E6165`) with Ink Charcoal (`#23191C`) headings.
  - *Accent Budget (10%)*: Dusty Rose (`#B95B6E` / hover `#9B4457`) for primary marketplace CTAs and active states; Deep Burgundy (`#5B1D30`) for brand wordmark, high-priority controls, and Pharmacy/Admin authority anchors; Semantic Sage (`#2D6A4F`) and Amber (`#9A6700`) paired with explicit text labels for stock, compliance, and verification states.
- **Typography & Bilingual Hierarchy**:
  - *English Display*: `Playfair Display` (editorial serif for brand wordmark, hero headline, storefront titles).
  - *English UI & Body*: `Plus Jakarta Sans` (clean geometric sans with `tabular-nums` for EGP prices, SKUs, stock counts, and financial ledgers).
  - *Arabic Display & UI (RTL)*: `Cairo` (modern architectural Arabic typeface loaded cleanly alongside Latin fonts so Arabic RTL renders with crisp proportions and balanced line height).
- **Layout, Top Bar Contract & Imagery**:
  - Clean single-row top navigation (`glowly` wordmark | concise single-line links: Home, Stores, Shop, Pharmacy, Sell on Glowly | compact search, EN/AR toggle, bag, account menu) strictly respecting the 15% mobile sticky height cap and full 1440px desktop presence.
  - Reuse our curated luxury beauty photography and generate dedicated pharmacy, dermocosmetics, wellness/vitamins, and boutique storefront editorial imagery during execution so every store and category card is visually authentic with resilient fallback containers.
- **Interactive Feedback & Motion**: Subtle 150–200ms hover elevation (`transform`, `opacity`), instant autocomplete dropdowns, clear loading skeletons, empty states, validation errors, printable order sheets, and non-blocking confirmation toasts.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Parent Order + Vendor Suborder Split Model**:
  - *Chosen Approach*: Checkout atomically writes one customer-facing `Order` document plus separate `Suborder` documents (one per vendor in the cart), each carrying its own `storeId`, `sellerId`, vendor items, delivery configuration (`Marketplace Delivery`, `Seller Delivery`, or `Third-Party Courier`), delivery fee, commission snapshot, and independent fulfillment status lifecycle.
  - *Why*: Enables one frictionless customer checkout while preserving strict vendor data isolation—Seller A can never query or mutate Seller B's suborder, and partial fulfillment or cancellation of one store's items does not corrupt another store's shipment.
  - *Alternatives Considered*: Storing all vendors inside one flat order document (rejected because Firestore rules cannot safely grant per-item read/write isolation to individual sellers without leaking peer vendor data and customer totals).
- **Decision 2 — Pharmacy Compliance & Prescription-Only Enforcement**:
  - *Chosen Approach*: Categorize pharmacy listings with an explicit regulatory classification (`OTC Permitted`, `Dermocosmetic`, `Vitamins & Wellness`, `Medical Supply`, or `Prescription-Only / Restricted`). Prescription-only products are hard-blocked at both UI validation and Firestore security rule boundaries from being listed or purchased; pharmacies remain unable to publish any regulated OTC/healthcare catalog items until an Admin verifies their pharmacy license document and marks `verificationStatus: "verified"`.
  - *Why*: Protects regulatory compliance by design and prevents unverified or general beauty sellers from listing restricted pharmaceutical items.
- **Decision 3 — Transparent Demo vs. Live Integrations Boundary**:
  - *Chosen Approach*: Real Firebase Auth, real Firestore CRUD/RBAC persistence, real multi-vendor cart/suborder splitting, real CSV bulk product upload parsing, and real commission/settlement ledger calculations—while explicitly labeling payment settlement records, payout transfers, and third-party courier tracking feeds as architectural ledger/tracking interfaces ready for live gateway/courier API connection (never pretending live money movement or live GPS courier pings are active).
  - *Why*: Delivers a genuinely functional multi-vendor system while maintaining full operational honesty.
- **Decision 4 — Bilingual Architecture (EN/AR + LTR/RTL)**:
  - *Chosen Approach*: Centralized typed dictionary and `useLocale()` hook controlling `document.documentElement.dir` (`ltr` / `rtl`), `lang` (`en` / `ar`), logical Tailwind spacing (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`), and bilingual names/descriptions on categories, governorates, stores, and products.
  - *Why*: Ensures true RTL layout mirroring (navigation, sidebars, drawers, tables, form inputs) rather than superficial text-only translation.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### System Architecture & Component Hierarchy

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                        GLOWLY MULTI-VENDOR PLATFORM                          │
│         React 19 + TypeScript + Tailwind CSS v4 (EN LTR / AR RTL)            │
└───────────────────┬──────────────────────────────────────┬───────────────────┘
                    │                                      │
      ┌─────────────▼─────────────┐          ┌─────────────▼─────────────┐
      │   CUSTOMER MARKETPLACE    │          │  MERCHANT & ADMIN PORTALS │
      │                           │          │                           │
      │ • Editorial Home & Search │          │ • "Sell on Glowly" Wizard │
      │ • Stores & Pharmacies Dir │          │ • Isolated Seller Studio  │
      │ • Dedicated Storefronts   │          │   (Products, CSV, Stock,  │
      │   (/store/:slug)          │          │    Suborders, Finance)    │
      │ • Multi-Vendor Catalog &  │          │ • Pharmacy Compliance Hub │
      │   Product Compare         │          │   (License, Expiry, OTC)  │
      │ • Multi-Vendor Bag &      │          │ • Central Admin Console   │
      │   Unified Split Checkout  │          │   (Approvals, Moderation, │
      │ • Customer Account &      │          │    Commissions, Zones,    │
      │   Suborder Tracking       │          │    Complaints, Banners)   │
      └─────────────┬─────────────┘          └─────────────┬─────────────┘
                    │                                      │
                    └──────────────────┬───────────────────┘
                                       │
          ┌────────────────────────────▼────────────────────────────┐
          │        Client State, Locale, Pricing & Commission       │
          │          Engine (Pure Unit-Tested Domain Logic)         │
          └────────────────────────────┬────────────────────────────┘
                                       │
          ┌────────────────────────────▼────────────────────────────┐
          │              FIREBASE CLOUD PLATFORM                    │
          │  ┌──────────────────────┐  ┌─────────────────────────┐  │
          │  │ Firebase Auth        │  │ Cloud Firestore         │  │
          │  │ • Google Sign-In     │  │ • Hardened Security     │  │
          │  │ • Verified Sessions  │  │   Rules (8 Pillars)     │  │
          │  │ • Role Resolution    │  │ • Atomic Batch Writes   │  │
          │  └──────────────────────┘  │ • Isolated Vendor Data  │  │
          │                            └─────────────────────────┘  │
          └─────────────────────────────────────────────────────────┘
```

### Core Firestore Data Model & Collection Relationships
- **`users/{uid}` (public summary) & `users/{uid}/private/profile` (PII-isolated)**: Customer/merchant identity, saved Egyptian delivery addresses, wishlist IDs, saved store IDs, preferred language, and server/admin-governed role (`customer` | `seller` | `pharmacy` | `admin`).
- **`admins/{uid}`**: Trusted admin lookup documents controlling `isAdmin()` across all security rules (preventing any client self-assignment of admin privileges).
- **`stores/{storeId}` & `sellerApplications/{appId}`**: Storefront profile (`slug`, `ownerUid`, `businessType`, `nameEn/Ar`, logo, cover, governorate, delivery areas, delivery model, ETA, business hours, rating, `approvalStatus: pending | approved | rejected | suspended`, and `pharmacyVerification` metadata including license number, issuing authority, document reference, and verification state).
- **`products/{productId}`**: Always bound to `storeId` and `sellerUid` (`nameEn/Ar`, `brand`, `category`, `department: beauty | pharmacy`, `regulatoryClass`, `prescriptionRequired: false` enforced, `priceEgp`, `discountPriceEgp`, `sku`, `barcode`, `stock`, `variants`, `expiryDate` for pharmacy batches, `ingredients`, `specifications`, `moderationStatus: pending | approved | rejected`, rating).
- **`orders/{orderId}` & `suborders/{suborderId}`**: Parent customer order summarizing combined totals, payment method (Cash on Delivery / Card on Delivery / Wallet), shipping destination, and linked `suborderIds`; each `Suborder` is owned by `sellerUid` + `storeId` + `customerUid`, storing vendor line items, vendor delivery model/fee, computed commission rate & net seller amount, fulfillment status timeline, and delivery assignment metadata.
- **`commissions/{ruleId}` & `settlements/{settlementId}`**: Configurable commission rules (default marketplace %, category %, seller-specific %, promotional %) and per-suborder financial ledger records tracking gross sales, discounts, commission deductions, delivery fees, refunds, net seller balance, and settlement status.
- **`deliveryZones/{zoneId}`, `coupons/{couponId}`, `banners/{bannerId}`, `reviews/{reviewId}`, `complaints/{complaintId}`, `notifications/{notifId}`**: Supporting operational collections enabling complete admin governance, customer reviews, complaint resolution, and live user notifications.

### Interactive State & Security Safeguards
- **Verified Multi-Role Isolation**: Firestore security rules strictly validate every `get`, `list`, `create`, `update`, and `delete` against authenticated user ownership (`sellerUid == request.auth.uid`), store approval status, or `isAdmin()`—ensuring no seller can read or mutate another seller's inventory, suborders, or settlement records even if the UI were bypassed.
- **PII & Input Protection**: Customer contact details and street addresses stay restricted to the owning customer, the fulfilling suborder's assigned seller, and admins; CSV bulk product imports and all user forms are validated for schema bounds, numeric sanity, and safe text rendering before writing to Firestore.
- **Compliance & Atomic Order Integrity**: Order checkout executes atomically so parent orders, vendor suborders, commission settlement entries, and stock adjustments stay consistent, while pharmacy compliance rules reject any prescription-only product creation and block unverified pharmacies from publishing restricted catalog items.
- **Seamless Demo Experience Before Sign-In**: Public browsing of approved stores, pharmacies, categories, search, product comparison, and cart building works immediately with realistic Egyptian seed data; signing in with Google unlocks persistent Firestore account actions, submitting a "Sell on Glowly" storefront application, placing live orders, and (for admins) reviewing applications and managing marketplace configuration.
