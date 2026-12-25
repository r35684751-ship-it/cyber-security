import { useCallback, useEffect, useState } from 'react';
import { AuthProvider } from './context/AuthContext.tsx';
import { Layout } from './components/Layout.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LinkCheckerPage } from './pages/LinkCheckerPage.tsx';
import { MessageDetectorPage } from './pages/MessageDetectorPage.tsx';
import { UpiSafetyPage } from './pages/UpiSafetyPage.tsx';
import { AssistantPage } from './pages/AssistantPage.tsx';
import { ReportPage } from './pages/ReportPage.tsx';
import { EmergencyPage } from './pages/EmergencyPage.tsx';
import { AwarenessPage } from './pages/AwarenessPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import type { AppRoute } from './types/index.ts';

const VALID_ROUTES = new Set<AppRoute>([
  'home',
  'link-checker',
  'message-detector',
  'upi-safety',
  'assistant',
  'report',
  'emergency',
  'awareness',
  'dashboard',
  'admin',
  'auth',
  'profile',
]);

function readRouteFromHash(): AppRoute {
  const cleaned = window.location.hash.replace(/^#\/?/, '').trim() as AppRoute;
  if ((cleaned as string) === 'upi-quiz') return 'upi-safety';
  return VALID_ROUTES.has(cleaned) ? cleaned : 'home';
}

function CyberRakshakApp() {
  const [route, setRoute] = useState<AppRoute>(() => readRouteFromHash());

  useEffect(() => {
    const scrollToQuizIfTargeted = () => {
      if (window.location.hash === '#upi-quiz') {
        requestAnimationFrame(() => {
          document.getElementById('upi-quiz')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    };
    scrollToQuizIfTargeted();
    const onHashChange = () => {
      setRoute(readRouteFromHash());
      scrollToQuizIfTargeted();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((target: AppRoute) => {
    const nextHash = target === 'home' ? '#/' : `#/${target}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const renderPage = () => {
    switch (route) {
      case 'link-checker':
        return <LinkCheckerPage onNavigate={navigate} />;
      case 'message-detector':
        return <MessageDetectorPage onNavigate={navigate} />;
      case 'upi-safety':
        return <UpiSafetyPage onNavigate={navigate} />;
      case 'assistant':
        return <AssistantPage />;
      case 'report':
        return <ReportPage />;
      case 'emergency':
        return <EmergencyPage onNavigate={navigate} />;
      case 'awareness':
        return <AwarenessPage />;
      case 'dashboard':
        return <DashboardPage onNavigate={navigate} />;
      case 'admin':
        return <AdminPage onNavigate={navigate} />;
      case 'auth':
        return <AuthPage onNavigate={navigate} />;
      case 'profile':
        return <ProfilePage onNavigate={navigate} />;
      case 'home':
      default:
        return <HomePage onNavigate={navigate} />;
    }
  };

  return (
    <Layout route={route} onNavigate={navigate}>
      {renderPage()}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CyberRakshakApp />
    </AuthProvider>
  );
}
