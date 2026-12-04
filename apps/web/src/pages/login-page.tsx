import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { loginSchema, type LoginInput } from "@business-hub/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      await login(values);
      const from = (location.state as { from?: string } | null)?.from ?? "/";
      navigate(from, { replace: true });
    } catch (error) {
      setServerError(
        error instanceof ApiError ? error.message : "No se pudo iniciar sesión. Intenta de nuevo.",
      );
    }
  };

  const fillDemo = () => {
    setValue("email", "admin@businesshub.demo");
    setValue("password", "Demo2026!");
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-brand-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-brand-700/60 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 size-96 rounded-full bg-brand-900/70 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-white/10 text-lg font-bold ring-1 ring-white/20">
            BH
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight">Business Hub</p>
            <p className="text-xs text-white/60">CRM comercial</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/80 ring-1 ring-white/15">
            <Sparkles className="size-3.5" /> Una vista completa del negocio
          </p>
          <h1 className="text-4xl font-semibold leading-[1.15] tracking-tight">
            Clientes, ventas y resultados en un solo lugar.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            Gestiona tu cartera, da seguimiento a oportunidades, cotiza en minutos y entiende qué
            está impulsando tus ingresos.
          </p>
          <div className="mt-8 grid gap-3 text-sm text-white/80">
            {[
              "Pipeline comercial con seguimiento de actividades",
              "Catálogo con control de stock y alertas",
              "Cotizaciones con impuestos, descuentos y PDF",
              "Indicadores y reportes exportables",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <span className="flex size-5 items-center justify-center rounded-full bg-white/10">
                  <ShieldCheck className="size-3.5 text-brand-100" />
                </span>
                {item}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-white/40">
          Proyecto de demostración · Datos ficticios · 2026
        </p>
      </div>

      <div className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex size-10 items-center justify-center rounded-xl bg-brand-700 text-sm font-bold text-white">
              BH
            </div>
            <div>
              <p className="font-semibold text-ink-900">Business Hub</p>
              <p className="text-xs text-ink-600">CRM comercial</p>
            </div>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-ink-900">Bienvenido de nuevo</h2>
          <p className="mt-1 text-sm text-ink-600">Ingresa tus credenciales para acceder al panel.</p>

          <form className="mt-8 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Correo corporativo</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="tu@empresa.com"
                  className="pl-9"
                  {...register("email")}
                />
              </div>
              {errors.email ? <p className="text-xs text-danger">{errors.email.message}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Contraseña</Label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="pl-9 pr-10"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-400 hover:bg-cream-100 hover:text-ink-700"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {errors.password ? <p className="text-xs text-danger">{errors.password.message}</p> : null}
            </div>

            {serverError ? (
              <div className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-sm text-danger">
                {serverError}
              </div>
            ) : null}

            <Button type="submit" className="h-11 w-full" disabled={isSubmitting}>
              {isSubmitting ? "Ingresando..." : "Iniciar sesión"}
              {!isSubmitting ? <ArrowRight className="size-4" /> : null}
            </Button>
          </form>

          <div className="mt-6 rounded-xl border border-dashed border-brand-200 bg-brand-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-800">
              Acceso de demostración
            </p>
            <p className="mt-1 text-sm text-ink-600">
              admin@businesshub.demo · Demo2026!
            </p>
            <Button type="button" variant="link" className="mt-1 h-auto p-0 text-sm" onClick={fillDemo}>
              Usar credenciales demo
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
