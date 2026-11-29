import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Mail, Lock } from "lucide-react";
import { AuthShell } from "./AuthShell";
import { Button, Field, Input } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitting, setSubmitting] = useState(false);

  const {
    reset,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { email: location.search.includes("demo=1") ? "abcd@gmail.com" : "", password: location.search.includes("demo=1") ? "umair@basha" : "" } });

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      const user = await login(data);
      toast.success(`Welcome back, ${user.name.split(" ")[0]} 👋`);
      navigate(location.state?.from?.pathname || "/workspace", { replace: true });
    } catch (err) {
      toast.error(err.message || "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <h1 className="text-2xl font-bold text-ink">Welcome back</h1>
      <p className="mt-1.5 text-sm text-ink-soft">
        Your relationships, with a little more clarity.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4">
        <Field label="Email" error={errors.email?.message}>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <Input
              type="email"
              placeholder="you@company.com"
              className="pl-9"
              {...register("email", { required: "Email is required" })}
            />
          </div>
        </Field>

        <Field label="Password" error={errors.password?.message}>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <Input
              type="password"
              placeholder="••••••••"
              className="pl-9"
              {...register("password", { required: "Password is required" })}
            />
          </div>
        </Field>

        <Button type="submit" className="w-full" size="lg" loading={submitting}>
          Sign in
        </Button>
      </form>

      <div className="mt-5 rounded-2xl border border-brand-100 bg-brand-50/50 p-4">
        <div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold text-brand-800">Take a look around</span><button type="button" disabled={submitting} onClick={() => reset({ email: "abcd@gmail.com", password: "umair@basha" })} className="text-xs font-semibold text-brand-700 hover:underline disabled:opacity-50">Use demo details ↗</button></div>
        <p className="mt-2 text-xs leading-relaxed text-ink-soft">Email: <span className="text-ink">abcd@gmail.com</span><br/>Password: <span className="text-ink">umair@basha</span></p>
        <p className="mt-2 text-xs text-ink-soft">Shared demo with fictional data. Create an account for a fresh start.</p>
      </div>
      <p className="mt-6 text-center text-sm text-ink-soft">
        Don't have an account?{" "}
        <Link to="/register" className="font-semibold text-brand-700 hover:underline">
          Create one
        </Link>
      </p>
    </AuthShell>
  );
}