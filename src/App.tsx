import React from 'react';
import { CompareDrawer } from './components/CompareDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { MultiVendorCartDrawer } from './components/MultiVendorCartDrawer';
import { Navbar } from './components/Navbar';
import { SearchModal } from './components/SearchModal';
import { MarketplaceProvider, useMarketplace } from './context/MarketplaceContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { BeautyBoxPage } from './pages/BeautyBoxPage';
import { BeautyQuizPage } from './pages/BeautyQuizPage';
import { CustomerAccountPage } from './pages/CustomerAccountPage';
import { HomePage } from './pages/HomePage';
import { MarketplaceShopPage } from './pages/MarketplaceShopPage';
import { PharmacyPortalPage } from './pages/PharmacyPortalPage';
import { SalonsPage } from './pages/SalonsPage';
import { SellerDashboardPage } from './pages/SellerDashboardPage';
import { SellOnGlowlyPage } from './pages/SellOnGlowlyPage';
import { StorefrontPage } from './pages/StorefrontPage';
import { StoresDirectoryPage } from './pages/StoresDirectoryPage';

function GlowlyShell() {
  const { route, toast } = useMarketplace();

  const renderPage = () => {
    switch (route.page) {
      case 'home':
        return <HomePage />;
      case 'stores':
        return <StoresDirectoryPage key={route.filterType ?? 'All'} initialType={route.filterType} />;
      case 'storefront':
        return <StorefrontPage key={route.slug} slug={route.slug} />;
      case 'shop':
        return (
          <MarketplaceShopPage
            key={`${route.department ?? 'all'}-${route.category ?? 'All'}-${route.productId ?? ''}`}
            initialDepartment={route.department ?? 'all'}
            initialCategory={route.category}
            initialProductId={route.productId}
          />
        );
      case 'pharmacy':
        return <MarketplaceShopPage key="pharmacy-dept" forcedDepartment="pharmacy" />;
      case 'salons':
        return <SalonsPage key={route.salonId ?? 'all'} initialSalonId={route.salonId} />;
      case 'quiz':
        return <BeautyQuizPage />;
      case 'beauty-box':
        return <BeautyBoxPage />;
      case 'sell':
        return <SellOnGlowlyPage />;
      case 'account':
        return <CustomerAccountPage key={route.tab ?? 'orders'} initialTab={route.tab} />;
      case 'seller-dashboard':
        return <SellerDashboardPage />;
      case 'pharmacy-portal':
        return <PharmacyPortalPage />;
      case 'admin':
        return <AdminDashboardPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FCF9F7] text-[#23191C]">
      <Navbar />
      <main className="flex-1">{renderPage()}</main>
      <Footer />

      <MultiVendorCartDrawer />
      <SearchModal />
      <CompareDrawer />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 start-5 z-50 max-w-md px-4 py-3 rounded-xl shadow-lg text-xs font-semibold border no-print ${
            toast.tone === 'error'
              ? 'bg-[#FDF2F4] text-[#A3293E] border-[#EBC5CD]'
              : toast.tone === 'info'
                ? 'bg-white text-[#5B1D30] border-[#EADDE0]'
                : 'bg-[#23191C] text-white border-[#3A2B30]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = React.useState(false);

  React.useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  return (
    <ErrorBoundary>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <MarketplaceProvider>
        <GlowlyShell />
      </MarketplaceProvider>
    </ErrorBoundary>
  );
}
