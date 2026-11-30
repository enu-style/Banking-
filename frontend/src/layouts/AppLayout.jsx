import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { titleForPath } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';

// The frame around every signed-in page: sidebar, top bar, breadcrumbs and content.
export default function AppLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the mobile menu after navigating.
  useEffect(() => setMenuOpen(false), [pathname]);

  // Browser tab title follows the page.
  useEffect(() => {
    const title = titleForPath(pathname, user.role);
    document.title = title ? `${title} · Injibara Bank` : 'Injibara Bank';
  }, [pathname, user.role]);

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-pop"
      >
        Skip to content
      </a>

      <Sidebar open={menuOpen} onOpenChange={setMenuOpen} />

      <div className="lg:pl-64">
        <TopBar onMenuClick={() => setMenuOpen(true)} />
        <main id="main" className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
          <Breadcrumbs />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
