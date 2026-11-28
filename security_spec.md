# Glowly Multi-Vendor Marketplace — Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Strict Seller Isolation**: A seller or pharmacy can ONLY create, read, update, or delete products, suborders, and settlements where `sellerUid == request.auth.uid` (and products must belong to a store whose `ownerUid == request.auth.uid`).
2. **No Self-Assigned Admin or Approval Privileges**: Non-admin users cannot create `/admins/{uid}`, cannot set `role: "admin"` on `/users/{uid}`, cannot self-approve their own `/stores/{storeId}` (`approvalStatus: "approved"`), and cannot self-verify `pharmacyVerificationStatus: "verified"`.
3. **Pharmacy Regulatory Hard-Block**: No product may be created or updated with `prescriptionRequired == true`. Unverified pharmacies (`pharmacyVerificationStatus != "verified"`) cannot publish pharmacy-department regulated items.
4. **PII Isolation**: Customer private profiles (`/users/{uid}/private/{docId}`), orders (`/orders/{orderId}`), and suborders (`/suborders/{suborderId}`) containing email, phone, and street address are readable ONLY by the owning customer, the assigned fulfilling seller (for their specific suborder), or a verified Admin.
5. **Immutable Audit Fields & Server Timestamps**: `createdAt`, `customerUid`, `sellerUid`, `ownerUid`, and `parentOrderId` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Terminal Suborder State Locking**: Once a suborder reaches `Delivered`, `Cancelled`, or `Refunded`, non-admin updates are strictly blocked.
7. **Zero Client Query Delegation**: Every `allow list` rule evaluates `resource.data` directly (zero `get()`/`exists()` inside `allow list` blocks).
8. **Verified Purchase Product Reviews**: Non-admin product reviews (`targetType == "product"`) must reference a real, non-cancelled, non-refunded `/suborders/{suborderId}` belonging to `request.auth.uid` with `verifiedPurchase == true` and a comment between 3 and 800 characters.
9. **Salon Booking Isolation & Terminal Locking**: `/salonBookings/{bookingId}` records contain customer PII (phone, notes) and are readable/listable ONLY by `existing().customerUid == request.auth.uid` or Admins; customers may only create `Confirmed` bookings for themselves and transition `Confirmed -> Cancelled` (never mutating `Completed` or `Cancelled` bookings).

## 2. The Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Assigned Admin Role**: Customer writes `/users/cust1` with `{ role: "admin" }`.
2. **Email Spoof Admin Escalation**: Unverified token (`email: "egymad4@gmail.com"`, `email_verified: false`) attempts to approve `/stores/store-1`.
3. **Cross-Seller Product Hijack**: Seller B tries to update `/products/prod-a` owned by Seller A.
4. **Cross-Seller Suborder Snooping**: Seller B tries to `get` or `list` `/suborders/sub-a` where `sellerUid == "seller-a"`.
5. **Cross-Seller Settlement Snooping**: Seller B tries to read `/settlements/set-a` owned by Seller A.
6. **Prescription-Only Medication Bypass**: Pharmacy tries to create `/products/rx-1` with `{ prescriptionRequired: true, department: "pharmacy" }`.
7. **Unverified Pharmacy Restricted Listing**: Pending/unverified pharmacy attempts to create a `department: "pharmacy"` product before Admin verifies its license.
8. **Shadow Field Injection on Store Update**: Store owner sends `{ approvalStatus: "approved", pharmacyVerificationStatus: "verified" }` in an update payload.
9. **PII Leak Attempt**: Signed-in user attempts to read `/users/otherUid/private/profile`.
10. **Terminal Suborder Mutation**: Seller attempts to change a `Delivered` suborder back to `Preparing`.
11. **ID Poisoning / Oversized Payload**: Attacker writes document ID `../bad$id` or a 5,000-char string into `nameEn`.
12. **Client Timestamp Forgery**: Client creates an order with `createdAt` forged to a past date instead of `request.time`.
13. **Unpurchased Product Review Spoofing**: Customer tries to create `/reviews/rev-fake` with `{ targetType: "product", verifiedPurchase: true, suborderId: "fake-sub" }` without owning a valid non-cancelled suborder.
14. **Cross-Customer Salon Booking Read/Cancel**: Customer B tries to read or cancel Customer A's `/salonBookings/bkg-1`.
