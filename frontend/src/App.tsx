import { type ComponentType, lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { useAuth } from './auth/AuthProvider';
import { GuestOnly, homeFor, RequireRole } from './auth/guards';
import { AppLayout, AuthLayout } from './components/Layout';
import { EmptyState, PageSpinner } from './components/ui';
import { InvitePage } from './pages/auth/Invite';
import { LoginPage } from './pages/auth/Login';
import { ForgotPasswordPage, ResetDonePage, ResetPasswordPage } from './pages/auth/Password';
import { RegisterPage } from './pages/auth/Register';
import { VerifyPage } from './pages/auth/Verify';

const RELOAD_FLAG = 'hl-chunk-reload';

function lazyPage<M extends Record<string, unknown>>(load: () => Promise<M>, name: keyof M & string) {
  return lazy(async () => {
    try {
      const mod = await load();
      sessionStorage.removeItem(RELOAD_FLAG);
      return { default: mod[name] as ComponentType };
    } catch (err) {
      if (!sessionStorage.getItem(RELOAD_FLAG)) {
        sessionStorage.setItem(RELOAD_FLAG, '1');
        window.location.reload();
        return new Promise<never>(() => undefined);
      }
      throw err;
    }
  });
}

const AccountPage = lazyPage(() => import('./pages/account/Account'), 'AccountPage');
const BatchDetailPage = lazyPage(() => import('./pages/buyer/BatchDetail'), 'BatchDetailPage');
const MarketplacePage = lazyPage(() => import('./pages/buyer/Marketplace'), 'MarketplacePage');
const OrderDetailPage = lazyPage(() => import('./pages/buyer/OrderDetail'), 'OrderDetailPage');
const OrdersPage = lazyPage(() => import('./pages/buyer/Orders'), 'OrdersPage');
const ReportIssuePage = lazyPage(() => import('./pages/buyer/ReportIssue'), 'ReportIssuePage');
const CoordinatorBatchPage = lazyPage(() => import('./pages/coordinator/CoordinatorBatch'), 'CoordinatorBatchPage');
const CoordinatorBatchesPage = lazyPage(() => import('./pages/coordinator/Batches'), 'CoordinatorBatchesPage');
const DashboardPage = lazyPage(() => import('./pages/coordinator/Dashboard'), 'DashboardPage');
const InvitesPage = lazyPage(() => import('./pages/coordinator/Invites'), 'InvitesPage');
const IssueDetailPage = lazyPage(() => import('./pages/coordinator/Issues'), 'IssueDetailPage');
const IssuesPage = lazyPage(() => import('./pages/coordinator/Issues'), 'IssuesPage');
const UserDetailPage = lazyPage(() => import('./pages/coordinator/Users'), 'UserDetailPage');
const UsersPage = lazyPage(() => import('./pages/coordinator/Users'), 'UsersPage');
const PostProducePage = lazyPage(() => import('./pages/supplier/PostProduce'), 'PostProducePage');
const SupplierBatchPage = lazyPage(() => import('./pages/supplier/SupplierBatch'), 'SupplierBatchPage');
const SupplierHomePage = lazyPage(() => import('./pages/supplier/SupplierHome'), 'SupplierHomePage');

function Home() {
  const { status, user } = useAuth();
  if (status === 'loading') return <PageSpinner />;
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

export function App() {
  return (
    <Suspense fallback={<PageSpinner />}>
    <Routes>
      <Route path="/" element={<Home />} />

      <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />

      <Route element={<AuthLayout />}>
        <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
        <Route path="/verify" element={<GuestOnly><VerifyPage /></GuestOnly>} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/reset-password/done" element={<ResetDonePage />} />
        <Route path="/invite" element={<GuestOnly><InvitePage /></GuestOnly>} />
      </Route>

      <Route element={<RequireRole roles={['BUYER', 'SUPPLIER', 'COORDINATOR']}><AppLayout /></RequireRole>}>
        <Route path="/account" element={<AccountPage />} />
      </Route>

      <Route element={<RequireRole roles={['BUYER']}><AppLayout /></RequireRole>}>
        <Route path="/market" element={<MarketplacePage />} />
        <Route path="/market/:id" element={<BatchDetailPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/orders/:id" element={<OrderDetailPage />} />
        <Route path="/orders/:id/report" element={<ReportIssuePage />} />
      </Route>

      <Route element={<RequireRole roles={['SUPPLIER']}><AppLayout /></RequireRole>}>
        <Route path="/supplier" element={<SupplierHomePage />} />
        <Route path="/supplier/post" element={<PostProducePage />} />
        <Route path="/supplier/batches/:id" element={<SupplierBatchPage />} />
      </Route>

      <Route element={<RequireRole roles={['COORDINATOR']}><AppLayout /></RequireRole>}>
        <Route path="/coordinator" element={<DashboardPage />} />
        <Route path="/coordinator/batches" element={<CoordinatorBatchesPage />} />
        <Route path="/coordinator/batches/:id" element={<CoordinatorBatchPage />} />
        <Route path="/coordinator/issues" element={<IssuesPage />} />
        <Route path="/coordinator/issues/:id" element={<IssueDetailPage />} />
        <Route path="/coordinator/users" element={<UsersPage />} />
        <Route path="/coordinator/users/:id" element={<UserDetailPage />} />
        <Route path="/coordinator/invites" element={<InvitesPage />} />
      </Route>

      <Route
        path="*"
        element={
          <div className="main narrow">
            <EmptyState title="Page not found" action={<a className="button button-primary" href="/">Go home</a>}>
              That link doesn't lead anywhere.
            </EmptyState>
          </div>
        }
      />
    </Routes>
    </Suspense>
  );
}
