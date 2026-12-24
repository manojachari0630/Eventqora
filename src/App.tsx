/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { RouterProvider, useRouter } from './contexts/RouterContext';
import { AdminRoute, CustomerRoute } from './components/ProtectedRoutes';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { ServicesPage } from './pages/ServicesPage';
import { PackagesPage } from './pages/PackagesPage';
import { GalleryPage } from './pages/GalleryPage';
import { BookingPage } from './pages/BookingPage';
import { ContactPage } from './pages/ContactPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboard } from './pages/AdminDashboard';

function AdminRedirect() {
  const { user, isAdmin, loading, profileLoading, profileStatus, authError } = useAuth();
  const { navigate } = useRouter();

  useEffect(() => {
    if (
      !authError &&
      (loading || (user && (profileLoading || profileStatus === 'idle' || profileStatus === 'loading')))
    ) {
      return;
    }
    navigate(!authError && user && isAdmin ? '/admin/dashboard' : '/admin/login');
  }, [authError, loading, profileLoading, profileStatus, user, isAdmin, navigate]);

  return (
    <div className="min-h-screen bg-obsidian text-ivory flex items-center justify-center">
      <p className="text-sm text-ivory-muted">Redirecting to administration portal…</p>
    </div>
  );
}

function AppShell() {
  const { path } = useRouter();

  // Completely independent Admin application routes (no customer navbar or footer)
  if (path === '/admin/login') {
    return <AdminLoginPage />;
  }
  if (path === '/admin/dashboard') {
    return (
      <AdminRoute>
        <AdminDashboard />
      </AdminRoute>
    );
  }
  if (path === '/admin') {
    return <AdminRedirect />;
  }

  const renderCustomerPage = () => {
    switch (path) {
      case '/about':
        return <AboutPage />;
      case '/services':
        return <ServicesPage />;
      case '/packages':
        return <PackagesPage />;
      case '/gallery':
        return <GalleryPage />;
      case '/book':
        return <BookingPage />;
      case '/contact':
        return <ContactPage />;
      case '/login':
        return <LoginPage />;
      case '/register':
        return <RegisterPage />;
      case '/forgot-password':
        return <ForgotPasswordPage />;
      case '/dashboard':
        return (
          <CustomerRoute>
            <CustomerDashboard />
          </CustomerRoute>
        );
      case '/':
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream text-ink">
      <Navbar />
      <main className="flex-1">{renderCustomerPage()}</main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider>
        <AppShell />
      </RouterProvider>
    </AuthProvider>
  );
}
