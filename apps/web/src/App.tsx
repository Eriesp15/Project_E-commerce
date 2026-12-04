import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { AppLayout } from "@/components/layout/app-layout";
import { useAuth } from "@/hooks/use-auth";
import { LoginPage } from "@/pages/login-page";
import { DashboardPage } from "@/pages/dashboard-page";
import { CustomersPage } from "@/pages/customers-page";
import { CustomerDetailPage } from "@/pages/customer-detail-page";
import { OpportunitiesPage } from "@/pages/opportunities-page";
import { ActivitiesPage } from "@/pages/activities-page";
import { ProductsPage } from "@/pages/products-page";
import { QuotesPage } from "@/pages/quotes-page";
import { QuoteFormPage } from "@/pages/quote-form-page";
import { QuoteDetailPage } from "@/pages/quote-detail-page";
import { QuotePrintPage } from "@/pages/quote-print-page";
import { IntelligencePage } from "@/pages/intelligence-page";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

function FullPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream-50">
      <div className="flex flex-col items-center gap-3">
        <div className="flex size-11 animate-pulse items-center justify-center rounded-xl bg-brand-700 text-sm font-bold text-white">
          BH
        </div>
        <p className="text-sm text-ink-600">Cargando Business Hub...</p>
      </div>
    </div>
  );
}

function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
}

function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-5xl font-semibold text-brand-700">404</p>
      <h1 className="mt-3 text-xl font-semibold text-ink-900">Página no encontrada</h1>
      <p className="mt-1 text-sm text-ink-600">La sección que buscas no existe o fue movida.</p>
      <Button className="mt-5" asChild>
        <Link to="/">Volver al dashboard</Link>
      </Button>
    </div>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="crm" element={<CustomersPage />} />
          <Route path="crm/clientes/:id" element={<CustomerDetailPage />} />
          <Route path="crm/oportunidades" element={<OpportunitiesPage />} />
          <Route path="crm/actividades" element={<ActivitiesPage />} />
          <Route path="productos" element={<ProductsPage />} />
          <Route path="cotizaciones" element={<QuotesPage />} />
          <Route path="cotizaciones/nueva" element={<QuoteFormPage />} />
          <Route path="cotizaciones/:id" element={<QuoteDetailPage />} />
          <Route path="cotizaciones/:id/editar" element={<QuoteFormPage />} />
          <Route path="inteligencia" element={<IntelligencePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="cotizaciones/:id/imprimir" element={<QuotePrintPage />} />
      </Route>
    </Routes>
  );
}
