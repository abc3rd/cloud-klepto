import { Toaster } from "@/components/ui/toaster"
import { Suspense, lazy, useEffect } from "react"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, useLocation, Navigate } from 'react-router-dom';
import { AnimatePresence } from "framer-motion";
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import PageTransition from './components/layout/PageTransition';

// Auth pages (small, load eagerly)
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Mfa from '@/pages/Mfa';

// Lazy-loaded app pages
const Dashboard   = lazy(() => import('./pages/Dashboard'));
const CreateLoan  = lazy(() => import('./pages/CreateLoan'));
const Trade       = lazy(() => import('./pages/Trade'));
const LoanDetail  = lazy(() => import('./pages/LoanDetail'));
const Activity    = lazy(() => import('./pages/Activity'));
const Profile     = lazy(() => import('./pages/Profile'));
const Scan        = lazy(() => import('./pages/Scan'));
const RequestItem = lazy(() => import('./pages/RequestItem'));
const TrackItem   = lazy(() => import('./pages/TrackItem'));
const PeerProfile = lazy(() => import('./pages/PeerProfile'));
const About       = lazy(() => import('./pages/About'));
const Contact     = lazy(() => import('./pages/Contact'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const Terms       = lazy(() => import('./pages/Terms'));

const PageSuspense = ({ children }) => (
  <Suspense fallback={
    <div className="fixed inset-0 flex items-center justify-center bg-background">
      <div className="w-8 h-8 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
    </div>
  }>
    {children}
  </Suspense>
);

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/mfa" element={<Mfa />} />
        <Route path="/privacy" element={<PageTransition><PageSuspense><PrivacyPolicy /></PageSuspense></PageTransition>} />
        <Route path="/terms" element={<PageTransition><PageSuspense><Terms /></PageSuspense></PageTransition>} />
        <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<PageTransition><PageSuspense><Dashboard /></PageSuspense></PageTransition>} />
            <Route path="/create" element={<PageTransition><PageSuspense><CreateLoan /></PageSuspense></PageTransition>} />
            <Route path="/trade" element={<PageTransition><PageSuspense><Trade /></PageSuspense></PageTransition>} />
            <Route path="/loan/:id" element={<PageTransition><PageSuspense><LoanDetail /></PageSuspense></PageTransition>} />
            <Route path="/activity" element={<PageTransition><PageSuspense><Activity /></PageSuspense></PageTransition>} />
            <Route path="/scan" element={<PageTransition><PageSuspense><Scan /></PageSuspense></PageTransition>} />
            <Route path="/request" element={<PageTransition><PageSuspense><RequestItem /></PageSuspense></PageTransition>} />
            <Route path="/track" element={<PageTransition><PageSuspense><TrackItem /></PageSuspense></PageTransition>} />
            <Route path="/profile" element={<PageTransition><PageSuspense><Profile /></PageSuspense></PageTransition>} />
            <Route path="/peer/:peerEmail" element={<PageTransition><PageSuspense><PeerProfile /></PageSuspense></PageTransition>} />
            <Route path="/about" element={<PageTransition><PageSuspense><About /></PageSuspense></PageTransition>} />
            <Route path="/contact" element={<PageTransition><PageSuspense><Contact /></PageSuspense></PageTransition>} />
          </Route>
        </Route>
        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </AnimatePresence>
  );
};

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-primary/20 border-t-primary rounded-full animate-spin"></div>
          <p className="text-sm text-muted-foreground font-medium">Cloud Klepto</p>
        </div>
      </div>
    );
  }

  if (authError?.type === 'user_not_registered') {
    return <UserNotRegisteredError />;
  }

  return <AnimatedRoutes />;
};

function App() {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = (e) => document.documentElement.classList.toggle("dark", e.matches);
    apply(mq);
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App