import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { t } from '../shared/i18n';

export function Footer() {
  const { locale, navigate, switchPreviewPortal } = useMarketplace();

  return (
    <footer className="bg-[#23191C] text-[#E9DDE0] mt-20 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="space-y-3 md:col-span-2">
            <p className="font-serif text-3xl text-white tracking-tight">
              {t(locale, 'brandName')}
            </p>
            <p className="text-sm text-[#D9C4CA]">{t(locale, 'tagline')}</p>
            <p className="text-xs text-[#B5A0A6] max-w-md leading-relaxed">
              {t(locale, 'positioning')}
            </p>
            <div className="pt-2 flex items-start gap-2 text-xs text-[#CFE5DC] max-w-md">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#7AC4A8]" />
              <span>{t(locale, 'rxBlockedNotice')}</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F2C5CF]">
              {locale === 'ar' ? 'اكتشف السوق' : 'Marketplace'}
            </p>
            <ul className="space-y-2 text-sm text-[#D9C4CA]">
              <li>
                <button type="button" onClick={() => navigate({ page: 'stores' })} className="hover:text-white">
                  {t(locale, 'navStores')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'shop', department: 'beauty' })} className="hover:text-white">
                  {t(locale, 'beautyDepartment')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'pharmacy' })} className="hover:text-white">
                  {t(locale, 'pharmacyDepartment')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'salons' })} className="hover:text-white">
                  {t(locale, 'ctaBookSalon')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'account' })} className="hover:text-white">
                  {t(locale, 'myAccount')}
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F2C5CF]">
              {locale === 'ar' ? 'شركاء البيع والصيدليات' : 'Partners & Governance'}
            </p>
            <ul className="space-y-2 text-sm text-[#D9C4CA]">
              <li>
                <button type="button" onClick={() => navigate({ page: 'sell' })} className="hover:text-white">
                  {t(locale, 'navSell')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => switchPreviewPortal('seller', 'store-nour-beauty')}
                  className="hover:text-white"
                >
                  {t(locale, 'sellerPortal')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => switchPreviewPortal('pharmacy', 'store-al-shifa-pharmacy')}
                  className="hover:text-white"
                >
                  {t(locale, 'pharmacyPortal')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => switchPreviewPortal('admin')} className="hover:text-white">
                  {t(locale, 'adminConsole')}
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] text-[#A89399]">
          <p className="max-w-2xl leading-relaxed">{t(locale, 'demoDisclaimer')}</p>
          <p className="shrink-0">© {new Date().getFullYear()} Glowly Egypt Marketplace.</p>
        </div>
      </div>
    </footer>
  );
}
