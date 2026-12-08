import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { homeFor } from "../routes/ProtectedRoute";
import { errorMessage } from "../services/api";
import { loginSchema, type LoginForm } from "../validations/auth";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const onSubmit = async (v: LoginForm) => {
    setServerError(null);
    try {
      const u = await login(v.email, v.password);
      navigate(homeFor(u.role), { replace: true });
    } catch (e) { setServerError(errorMessage(e)); }
  };

  const field = "mt-1 w-full rounded border border-rule bg-white px-3 py-2.5 focus:border-leaf";

  return (
    <div className="min-h-screen md:grid md:grid-cols-[2fr_3fr]">
      <section className="bg-ink text-white px-8 py-10 md:py-16 flex flex-col justify-between">
        <div>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight">KPORGAS<br />Enterprise</h1>
          <p className="mt-4 text-white/70 max-w-xs">One system for sales, stock and transfers across every branch.</p>
        </div>
        <p className="hidden md:block text-sm text-white/50">Sign in with the account the Manager created for you.</p>
      </section>
      <section className="flex items-center justify-center px-6 py-10">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold">Sign in</h2>
          {serverError && <p role="alert" className="mt-4 rounded border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">{serverError}</p>}
          <label className="mt-5 block text-sm font-medium">Email
            <input type="email" autoComplete="username" className={field} aria-invalid={!!errors.email} {...register("email")} />
          </label>
          {errors.email && <p className="mt-1 text-sm text-danger">{errors.email.message}</p>}
          <label className="mt-4 block text-sm font-medium">Password
            <input type="password" autoComplete="current-password" className={field} aria-invalid={!!errors.password} {...register("password")} />
          </label>
          {errors.password && <p className="mt-1 text-sm text-danger">{errors.password.message}</p>}
          <button type="submit" disabled={isSubmitting}
            className="mt-6 w-full rounded bg-marigold px-4 py-2.5 font-semibold text-ink hover:bg-marigold-dark disabled:opacity-60">
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    </div>
  );
}
