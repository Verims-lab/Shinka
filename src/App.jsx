import RouteMotion from "@/features/mobile/RouteMotion";
import { NavigationGeometryProvider } from '@/features/mobile/NavigationGeometryContext';
import { lazy, Suspense, useEffect, useState } from "react";
import RouteBoundary from "@/components/RouteBoundary";
import { Toaster } from "@/components/ui/toaster";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClientInstance } from "@/lib/query-client";
import {
  BrowserRouter as Router,
  matchPath,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import PageNotFound from "./lib/PageNotFound";
import { AuthProvider, useAuth } from "@/lib/AuthContext";
import UserNotRegisteredError from "@/components/UserNotRegisteredError";
import ScrollToTop from "./components/ScrollToTop";
import ProtectedRoute from "@/components/ProtectedRoute";
// Add page imports here
import ProductRoute from "@/components/ProductRoute";
import AdminGate from "@/components/internal/AdminGate";
import AppBackdrop from "@/components/shinka/AppBackdrop";
import { INTERNAL_ROUTES } from "@/foundation/internalNavigation";
const TestTools = lazy(() => import("@/pages/internal/TestTools"));
const OnboardingTest = lazy(() => import("@/pages/internal/OnboardingTest"));
const AccountPrivacy = lazy(() => import("@/pages/AccountPrivacy"));
const AdminPanel = lazy(() => import("@/pages/internal/AdminPanel"));
const BuildEnvironment = lazy(
  () => import("@/pages/internal/BuildEnvironment"),
);
const HealthCenter = lazy(() => import("@/pages/internal/HealthCenter"));
const AuthShellProbe = lazy(() => import("@/foundation/probes/AuthShellProbe"));
import { isAuthProbePath } from "@/foundation/probes/authProbeRoute";
import LoginRedirect from "@/components/LoginRedirect";
import { currentTerms } from '@/foundation/termsPolicy';
import { bindTermsIntent, finishTermsIntent, termsCallbackDestination } from '@/services/termsIntent';
const TermsGate = lazy(() => import('@/features/onboarding/TermsGate'));
const NavigationDiagnostics = lazy(() => import('@/foundation/probes/NavigationDiagnostics'));

function NavigationDiagnosticOptIn() {
  const [enabled] = useState(() => new URLSearchParams(window.location.search).get('navDiagnostics') === '1');
  return enabled ? <Suspense fallback={null}><NavigationDiagnostics /></Suspense> : null;
}

function ProductBackdrop() {
  const { pathname } = useLocation();
  return INTERNAL_ROUTES.some(path => matchPath(path, pathname)) ? null : <AppBackdrop />;
}

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, isAuthenticated, user } = useAuth();
  const { pathname, search } = useLocation();
  const callbackDestination = termsCallbackDestination(pathname, search);
  useEffect(() => {
    if (callbackDestination || isLoadingAuth || isLoadingPublicSettings || authError || !isAuthenticated || !user?.id) return;
    if (currentTerms(user.terms)) finishTermsIntent(user.id);
    else if (['/account-privacy', '/delete-account'].includes(pathname)) bindTermsIntent(user.id);
  }, [callbackDestination, isLoadingAuth, isLoadingPublicSettings, authError, isAuthenticated, user, pathname, search]);

  if (callbackDestination) return <Navigate to={callbackDestination} replace />;

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="shinka-viewport flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === "user_not_registered" && !['/account-privacy','/delete-account'].includes(window.location.pathname)) {
      return <UserNotRegisteredError />;
    }
  }

  // Owner privacy/erasure remains reachable independently of legal admission.
  if (isAuthenticated && !currentTerms(user?.terms) && !['/account-privacy','/delete-account'].includes(window.location.pathname)) {
    return <RouteBoundary><TermsGate key={`${user.id}:${user.terms?.version}:${user.terms?.state}`} /></RouteBoundary>;
  }

  return (
    <Routes>
      <Route path="/account-privacy" element={<RouteBoundary><AccountPrivacy /></RouteBoundary>} />
      <Route path="/delete-account" element={<RouteBoundary><AccountPrivacy /></RouteBoundary>} />
      <Route
        path="/login"
        element={<ProductRoute publicEntry initialEntry="UNAUTHENTICATED_SIGN_IN" />}
      />
      <Route path="/" element={<ProductRoute publicEntry />} />
      <Route path="/onboarding" element={<ProductRoute publicEntry />} />
      <Route path="/you" element={<ProductRoute destination="you" />} />
      <Route path="/pattern" element={<ProductRoute destination="pattern" />} />
      <Route path="/calendar" element={<ProductRoute destination="calendar" />} />
      <Route
        element={
          <ProtectedRoute
            unauthenticatedElement={<LoginRedirect />}
          />
        }
      >
        <Route element={<AdminGate />}>
          <Route path="/internal/test-tools" element={<RouteBoundary><TestTools /></RouteBoundary>} />
          <Route path="/internal/test-tools/onboarding" element={<RouteBoundary><OnboardingTest /></RouteBoundary>} />
          <Route path="/internal" element={<RouteBoundary><AdminPanel /></RouteBoundary>} />
          <Route
            path="/internal/build"
            element={
              <RouteBoundary>
                <BuildEnvironment />
              </RouteBoundary>
            }
          />
          <Route
            path="/internal/health"
            element={
              <RouteBoundary>
                <HealthCenter />
              </RouteBoundary>
            }
          />
        </Route>
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  if (isAuthProbePath(window.location.pathname))
    return (
      <RouteBoundary>
        <AuthShellProbe />
      </RouteBoundary>
    );
  return (
    <>
    <NavigationGeometryProvider><AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <ProductBackdrop />
          <RouteMotion><AuthenticatedApp /></RouteMotion>
          <NavigationDiagnosticOptIn />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider></NavigationGeometryProvider>
    </>
  );
}

export default App;