import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Bell,
  CalendarCheck,
  ChevronDown,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  Target,
  Users,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/lib/api";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const navigation = [
  { label: "Dashboard", to: "/", icon: LayoutDashboard, end: true },
  { label: "Clientes", to: "/crm", icon: Users, end: true },
  { label: "Oportunidades", to: "/crm/oportunidades", icon: Target },
  { label: "Actividades", to: "/crm/actividades", icon: CalendarCheck },
  { label: "Productos", to: "/productos", icon: Package },
  { label: "Cotizaciones", to: "/cotizaciones", icon: FileText },
  { label: "Inteligencia comercial", to: "/inteligencia", icon: BarChart3 },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col bg-brand-800 text-white">
      <div className="flex items-center gap-3 px-5 py-6">
        <div className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-sm font-bold ring-1 ring-white/20">
          BH
        </div>
        <div>
          <p className="text-[15px] font-semibold tracking-tight">Business Hub</p>
          <p className="text-[11px] text-white/50">CRM comercial</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2 scrollbar-thin">
        {navigation.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-white text-brand-800 shadow-sm"
                  : "text-white/70 hover:bg-white/10 hover:text-white",
              )
            }
          >
            <item.icon className="size-[18px]" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="px-3 pb-5">
        <div className="rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10">
          <p className="text-xs font-semibold text-white">Datos de demostración</p>
          <p className="mt-1 text-[11px] leading-relaxed text-white/60">
            La información es ficticia y sirve para mostrar el flujo completo del CRM.
          </p>
        </div>
      </div>
    </div>
  );
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");

  const { data: activitySummary } = useQuery({
    queryKey: ["activities", "summary"],
    queryFn: () => api.get<{ pending: number; overdue: number }>("/activities/summary"),
  });

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    navigate(`/crm?q=${encodeURIComponent(search)}`);
  };

  return (
    <div className="min-h-screen bg-cream-50">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <SidebarContent />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-900/40" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-10 rounded-lg p-2 text-white/70 hover:bg-white/10"
              aria-label="Cerrar menú"
            >
              <X className="size-5" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-black/5 bg-cream-50/85 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menú"
            >
              <Menu className="size-5" />
            </Button>

            <form onSubmit={submitSearch} className="relative hidden max-w-sm flex-1 sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar clientes, oportunidades..."
                className="h-9 border-black/5 bg-white pl-9"
              />
            </form>

            <div className="ml-auto flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="icon"
                className="relative"
                onClick={() => navigate("/crm/actividades")}
                aria-label="Actividades pendientes"
              >
                <Bell className="size-[18px]" />
                {activitySummary && activitySummary.pending > 0 ? (
                  <span className="absolute right-1.5 top-1.5 flex size-2 rounded-full bg-danger ring-2 ring-cream-50" />
                ) : null}
              </Button>

              <div className="mx-1 hidden h-6 w-px bg-black/10 sm:block" />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 rounded-xl px-1.5 py-1.5 transition-colors hover:bg-cream-100">
                    <Avatar className="size-8">
                      <AvatarFallback>{initials(user?.name)}</AvatarFallback>
                    </Avatar>
                    <div className="hidden text-left sm:block">
                      <p className="text-sm font-medium leading-tight text-ink-900">{user?.name}</p>
                      <p className="text-[11px] text-ink-600">{user?.email}</p>
                    </div>
                    <ChevronDown className="hidden size-4 text-ink-400 sm:block" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>Sesión iniciada</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => navigate("/crm/actividades")}>
                    <CalendarCheck className="size-4" /> Actividades
                    {activitySummary && activitySummary.overdue > 0 ? (
                      <span className="ml-auto text-xs text-danger">
                        {activitySummary.overdue} vencidas
                      </span>
                    ) : null}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-danger focus:bg-danger-soft">
                    <LogOut className="size-4" /> Cerrar sesión
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
