import Tour from './pages/Tour';
import { lazy, Suspense } from 'react';
import Information from './pages/Information';
import { Toaster } from "@/components/ui/toaster";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthProvider";
import { useAuth } from "./contexts/AuthContext";
import { CampaignProvider } from "./contexts/CampaignProvider";
import Navbar from "./components/Navbar";
import Install from './components/Install';
import Footer from "./components/Footer";
import Landing from "./pages/Landing";
import Explore from "./pages/Explore";
const DonorDashboard = lazy(() => import("./pages/DonorDashboard"));
import CreatorDashboard from "./pages/CreatorDashboard";
import AdminLogin from './pages/AdminLogin';
const AdminDashboard=lazy(()=>import("./pages/AdminDashboard"));
import Analytics from "./pages/Analytics";
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
import CreateCampaign from "./pages/CreateCampaign";
import CampaignDetails from "./pages/CampaignDetails";
import {usePlatform} from './services/operations';
const Support=lazy(()=>import('./pages/Support'));
const Security = lazy(() => import("./pages/Security"));
const Recovery = lazy(() => import("./pages/Recovery"));
const PublicCreator = lazy(() => import("./pages/PublicCreator"));
const Profile = lazy(() => import("./pages/Profile"));
import NotFound from "./pages/NotFound";

import Inbox from './components/Notifications';
const PublicHub=lazy(()=>import('./pages/PublicHub'));
const queryClient = new QueryClient();

// Protected Route Component
const ProtectedRoute = ({ children, roles }: { children: React.ReactNode; roles?: string[] }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={roles?.length===1 && roles[0]==="admin" ? "/admin" : "/login"} replace />;
  }

  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
};

// Dashboard Router Component
const DashboardRouter = () => {
  const location = useLocation();
  const returnPath = location.state?.campaign;
  const { user } = useAuth();

  if (!user) return <Navigate to="/login" replace />;

  // Route user to appropriate dashboard based on their role
  if (typeof returnPath === 'string' && /^\/campaign\/[0-9a-f]{24}$/i.test(returnPath)) {
    return <Navigate to={returnPath} replace />;
  }
  switch (user.role) {
    case 'admin':
      return <Navigate to="/admin-dashboard" replace />;
    case 'creator':
      return <Navigate to="/creator-dashboard" replace />;
    case 'donor':
    default:
      return <Navigate to="/donor-dashboard" replace />;
  }
};

// Main App Content Component
const AppContent = () => {
  const site=usePlatform();
  const { user } = useAuth();

  return (
    <BrowserRouter useTransitions={false}>
      <div className="min-h-screen flex flex-col">
        <a className="skip-link" href="#main-content">Skip to content</a>
        <Navbar />
        {(site?.announcement || site?.maintenance) && import.meta.env.MODE==='demo' && <div aria-hidden="true" className="h-12"/>}
        {site?.announcement && <div className="bg-primary text-primary-foreground px-5 py-3 text-sm text-center break-words">{site.announcement}</div>}
        {site?.maintenance && <p className="text-center p-3 bg-muted">Maintenance in progress. New accounts, campaign submissions and donations are paused.</p>}
        <main id="main-content" tabIndex={-1} className="flex-1">
          <Suspense fallback={<div className="wrap pending-state" role="status">Loading…<i/><i/><i/></div>}>
          <Routes>
            {(['about','help','status','start'] as const).map(page=><Route key={page} path={'/'+page} element={<PublicHub key={page} page={page}/>}/>)}
            <Route path="/product-tour"  element={<Tour/>}/>
            <Route path="/admin" element={import.meta.env.MODE==='showcase'?<Navigate to="/product-tour?view=admin" replace/>:<AdminLogin />} />
            <Route path="/support" element={<ProtectedRoute><Support/></ProtectedRoute>}/>
            <Route path="/inbox" element={<ProtectedRoute><div className="wrap py-10"><Inbox/></div></ProtectedRoute>}/>
            <Route path="/security"  element={<ProtectedRoute><Security/></ProtectedRoute>}/>
            <Route path="/forgot-password" element={import.meta.env.MODE==='showcase'?<Navigate to="/product-tour" replace/>:<Recovery/>}/>
            <Route path="/privacy" element={<Information privacy />} />
            <Route path="/terms" element={<Information />} />
            <Route
              path="/"
              element={user ? <DashboardRouter /> : <Landing />}
            />
            <Route
              path="/login"
              element={import.meta.env.MODE==="showcase"?<Navigate to="/product-tour" replace/>:user ? <DashboardRouter /> : <Login />}
            />
            <Route
              path="/signup"
              element={import.meta.env.MODE==="showcase"?<Navigate to="/product-tour" replace/>:user ? <DashboardRouter /> : site && (!site.registration || site.maintenance)?<p className="text-center p-12">New registrations are paused.</p>:<Signup />}
            />
            <Route
              path="/explore"
              element={
                <Explore />
              }
            />
            <Route
              path="/donor-dashboard"
              element={
                <ProtectedRoute roles={["donor","creator"]}>
                  <DonorDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/creator-dashboard"
              element={
                <ProtectedRoute roles={["creator"]}>
                  <CreatorDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin-dashboard"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <Analytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="/create-campaign"
              element={
                <ProtectedRoute roles={["creator"]}>
                  <CreateCampaign />
                </ProtectedRoute>
              }
            />
            <Route
              path="/landing"
              element={
                <ProtectedRoute>
                  <Landing />
                </ProtectedRoute>
              }
            />
            <Route
              path="/campaign/:id"
              element={
                <CampaignDetails />
              }
            />
            <Route path="/creator/:id" element={<PublicCreator/>}/>
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </main>
        {import.meta.env.PROD&&<Install/>}
        <Footer />
      </div>
    </BrowserRouter>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <Toaster />
      <AuthProvider>
        <CampaignProvider>
          <AppContent />
        </CampaignProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
