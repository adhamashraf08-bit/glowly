import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  ChevronDown,
  Globe,
  LogIn,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  Store as StoreIcon,
  User,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { t } from '../shared/i18n';

export function Navbar() {
  const {
    route,
    navigate,
    locale,
    toggleLocale,
    firebaseUser,
    currentUser,
    signInWithGoogle,
    signOut,
    switchPreviewPortal,
    cartSummary,
    setCartOpen,
    setSearchOpen,
    notifications,
  } = useMarketplace();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const navItems = [
    {
      label: t(locale, 'navStores'),
      active: route.page === 'stores' || route.page === 'storefront',
      action: () => navigate({ page: 'stores' }),
    },
    { label: t(locale, 'navShop'), active: route.page === 'shop', action: () => navigate({ page: 'shop' }) },
    {
      label: t(locale, 'navPharmacy'),
      active: route.page === 'pharmacy',
      action: () => navigate({ page: 'pharmacy' }),
    },
    {
      label: t(locale, 'navSalons'),
      active: route.page === 'salons',
      action: () => navigate({ page: 'salons' }),
    },
    {
      label: t(locale, 'navQuiz'),
      active: route.page === 'quiz',
      action: () => navigate({ page: 'quiz' }),
    },
    {
      label: t(locale, 'navBeautyBox'),
      active: route.page === 'beauty-box',
      action: () => navigate({ page: 'beauty-box' }),
    },
    { label: t(locale, 'navSell'), active: route.page === 'sell', action: () => navigate({ page: 'sell' }) },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#FCF9F7]/95 backdrop-blur-md border-b border-[#EADDE0] no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ms-2 text-[#5B1D30] hover:bg-[#F8EFEF] rounded-lg transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="flex flex-col items-start text-start group"
          >
            <span className="font-serif text-2xl font-semibold tracking-tight text-[#5B1D30] leading-none">
              {t(locale, 'brandName')}
            </span>
            <span className="text-[10px] tracking-[0.14em] uppercase text-[#8C6D76] mt-0.5 hidden sm:block">
              {locale === 'ar' ? 'سوق التجميل والصيدليات' : 'BEAUTY & PHARMACY'}
            </span>
          </button>
        </div>

        {/* Zone 2: Primary Navigation (Desktop) */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-5 xl:gap-7">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className={`text-sm whitespace-nowrap transition-colors py-1 border-b-2 ${
                item.active
                  ? 'text-[#5B1D30] font-semibold border-[#B95B6E]'
                  : 'text-[#55474B] hover:text-[#5B1D30] border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Compact Utility Cluster */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search marketplace"
            className="p-2 text-[#55474B] hover:text-[#5B1D30] hover:bg-[#F8EFEF] rounded-lg transition-colors"
          >
            <Search className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            aria-label="Toggle language between English and Arabic"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#5B1D30] border border-[#E5D3D8] rounded-lg hover:bg-[#F8EFEF] transition-colors whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-[#B95B6E]" />
            <span>{locale === 'en' ? 'العربية' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`Open shopping bag (${cartSummary.itemCount} items)`}
            className="relative p-2 text-[#55474B] hover:text-[#5B1D30] hover:bg-[#F8EFEF] rounded-lg transition-colors"
          >
            <ShoppingBag className="w-5 h-5" />
            {cartSummary.itemCount > 0 && (
              <span className="absolute -top-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#5B1D30] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {cartSummary.itemCount}
              </span>
            )}
          </button>

          {/* Account & Portals Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setAccountMenuOpen((o) => !o)}
              aria-expanded={accountMenuOpen}
              aria-label="Account and marketplace portals menu"
              className="inline-flex items-center gap-1.5 ps-2.5 pe-2 py-1.5 rounded-lg bg-[#5B1D30] text-white text-xs font-medium hover:bg-[#3F1120] transition-colors whitespace-nowrap"
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden sm:inline max-w-[100px] truncate">
                {firebaseUser ? currentUser.displayName.split(' ')[0] : t(locale, 'rolePreview')}
              </span>
              {unreadCount > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#F5B7C4]" aria-hidden="true" />
              )}
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>

            {accountMenuOpen && (
              <div className="absolute end-0 mt-2 w-72 bg-white border border-[#EADDE0] rounded-xl shadow-lg py-2 z-50">
                <div className="px-4 py-2.5 border-b border-[#F2E6E9]">
                  <p className="text-xs font-semibold text-[#23191C] truncate">
                    {currentUser.displayName}
                  </p>
                  <p className="text-[11px] text-[#6E6165] truncate">{currentUser.email}</p>
                  <p className="text-[10px] uppercase tracking-wider text-[#B95B6E] mt-1 font-semibold">
                    {firebaseUser
                      ? `Firebase Auth · ${currentUser.role}`
                      : locale === 'ar'
                        ? 'وضع المعاينة التفاعلي'
                        : 'Interactive Preview Mode'}
                  </p>
                </div>

                <div className="py-1.5 border-b border-[#F2E6E9]">
                  <p className="px-4 py-1 text-[10px] uppercase tracking-wider text-[#8C6D76] font-semibold">
                    {locale === 'ar' ? 'البوابات المخصصة' : 'Role Portals'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      switchPreviewPortal('customer');
                    }}
                    className="w-full px-4 py-2 text-start text-sm text-[#23191C] hover:bg-[#FCF5F6] flex items-center gap-2.5"
                  >
                    <User className="w-4 h-4 text-[#B95B6E]" />
                    <span>{t(locale, 'myAccount')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      switchPreviewPortal('seller', 'store-nour-beauty');
                    }}
                    className="w-full px-4 py-2 text-start text-sm text-[#23191C] hover:bg-[#FCF5F6] flex items-center gap-2.5"
                  >
                    <StoreIcon className="w-4 h-4 text-[#B95B6E]" />
                    <span>{t(locale, 'sellerPortal')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      switchPreviewPortal('pharmacy', 'store-al-shifa-pharmacy');
                    }}
                    className="w-full px-4 py-2 text-start text-sm text-[#23191C] hover:bg-[#FCF5F6] flex items-center gap-2.5"
                  >
                    <Stethoscope className="w-4 h-4 text-[#2F6F5E]" />
                    <span>{t(locale, 'pharmacyPortal')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      switchPreviewPortal('admin');
                    }}
                    className="w-full px-4 py-2 text-start text-sm text-[#23191C] hover:bg-[#FCF5F6] flex items-center gap-2.5"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#5B1D30]" />
                    <span>{t(locale, 'adminConsole')}</span>
                  </button>
                </div>

                <div className="pt-1.5 px-3">
                  {firebaseUser ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void signOut();
                      }}
                      className="w-full py-2 px-3 rounded-lg text-sm text-[#8F2438] hover:bg-[#FDF2F4] flex items-center justify-center gap-2 font-medium"
                    >
                      <LogOut className="w-4 h-4" />
                      {t(locale, 'signOut')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void signInWithGoogle();
                      }}
                      className="w-full py-2 px-3 rounded-lg bg-[#F8EFEF] hover:bg-[#F2E2E5] text-[#5B1D30] text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      <LogIn className="w-4 h-4" />
                      {t(locale, 'signInGoogle')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#23191C]/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-80 max-w-[85vw] bg-[#FCF9F7] h-full shadow-2xl flex flex-col justify-between p-6 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#EADDE0]">
                <span className="font-serif text-2xl font-semibold text-[#5B1D30]">
                  {t(locale, 'brandName')}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 text-[#5B1D30] hover:bg-[#F8EFEF] rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="py-4 flex flex-col gap-1">
                {navItems.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      item.action();
                    }}
                    className={`w-full text-start px-3 py-2.5 rounded-lg text-sm font-medium ${
                      item.active ? 'bg-[#F8EFEF] text-[#5B1D30] font-semibold' : 'text-[#23191C]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="pt-4 border-t border-[#EADDE0] space-y-1">
                <p className="px-3 text-[11px] uppercase tracking-wider text-[#8C6D76] font-semibold mb-1">
                  {locale === 'ar' ? 'بوابات المنصة' : 'Marketplace Portals'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    switchPreviewPortal('customer');
                  }}
                  className="w-full text-start px-3 py-2 rounded-lg text-sm text-[#23191C] hover:bg-[#F8EFEF] flex items-center gap-2"
                >
                  <User className="w-4 h-4 text-[#B95B6E]" /> {t(locale, 'myAccount')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    switchPreviewPortal('seller', 'store-nour-beauty');
                  }}
                  className="w-full text-start px-3 py-2 rounded-lg text-sm text-[#23191C] hover:bg-[#F8EFEF] flex items-center gap-2"
                >
                  <Building2 className="w-4 h-4 text-[#B95B6E]" /> {t(locale, 'sellerPortal')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    switchPreviewPortal('pharmacy', 'store-al-shifa-pharmacy');
                  }}
                  className="w-full text-start px-3 py-2 rounded-lg text-sm text-[#23191C] hover:bg-[#F8EFEF] flex items-center gap-2"
                >
                  <Stethoscope className="w-4 h-4 text-[#2F6F5E]" /> {t(locale, 'pharmacyPortal')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    switchPreviewPortal('admin');
                  }}
                  className="w-full text-start px-3 py-2 rounded-lg text-sm text-[#23191C] hover:bg-[#F8EFEF] flex items-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 text-[#5B1D30]" /> {t(locale, 'adminConsole')}
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-[#EADDE0]">
              {firebaseUser ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void signOut();
                  }}
                  className="w-full py-2.5 rounded-lg border border-[#EADDE0] text-sm font-medium text-[#8F2438]"
                >
                  {t(locale, 'signOut')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void signInWithGoogle();
                  }}
                  className="w-full py-2.5 rounded-lg bg-[#5B1D30] text-white text-sm font-semibold"
                >
                  {t(locale, 'signInGoogle')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
