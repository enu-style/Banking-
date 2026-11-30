import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Logo } from '@/components/common/Logo';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { HOME_PATH } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';
import { applyServerErrors, getErrorMessage } from '@/utils/errors';

const schema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean(),
});

// Quick-fill buttons for the demo accounts. Only included in development builds.
const DEMO_ACCOUNTS = import.meta.env.DEV
  ? [
      { label: 'Administrator', email: 'admin@bank.local', password: 'Admin@12345' },
      { label: 'Teller', email: 'teller@bank.local', password: 'Teller@12345' },
      { label: 'Customer', email: 'abebe@example.com', password: 'Customer@12345' },
    ]
  : [];

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}

// The program shown on the brand panel: the sample from the BankLang specification.
function BankLangPreview() {
  const kw = 'text-teal';
  const num = 'text-sky-300';
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <div className="mb-3 flex items-center justify-between text-xs text-white/50">
        <span>BankLang example</span>
        <span>lexer · parser · semantic · TAC · optimizer · target code</span>
      </div>
      <pre aria-label="Example BankLang program" className="overflow-x-auto font-mono text-[13px] leading-6 text-white/90">
        <span className={kw}>account</span> ACC101 = <span className={num}>5000</span>;{'\n'}
        <span className={kw}>deposit</span> ACC101, <span className={num}>2000</span>;{'\n'}
        <span className={kw}>withdraw</span> ACC101, <span className={num}>500</span>;{'\n'}
        <span className={kw}>balance</span> ACC101;
      </pre>
      <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-sm">
        <span className="text-white/60">Final balance</span>
        <span className="font-semibold text-teal">6,500.00 ETB</span>
      </div>
    </div>
  );
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState(null);

  const from = location.state?.from ? `${location.state.from.pathname}${location.state.from.search || ''}` : HOME_PATH;

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', rememberMe: false },
  });

  async function onSubmit(values) {
    setServerError(null);
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.fullName.split(' ')[0]}`);
      navigate(from, { replace: true });
    } catch (error) {
      const shownOnFields = applyServerErrors(error, setError, ['email', 'password']);
      if (!shownOnFields) setServerError(getErrorMessage(error, 'Could not sign in. Please try again.'));
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel (large screens) */}
      <aside className="bg-ledger relative hidden flex-col justify-between overflow-hidden bg-primary p-12 text-white lg:flex">
        <Logo tone="light" />

        <div className="max-w-lg space-y-8">
          <div className="space-y-4">
            <h1 className="text-balance text-4xl font-semibold leading-tight">Every transaction, accounted for.</h1>
            <p className="text-lg text-white/70">
              Manage customers, accounts and transactions, and write BankLang programs that run under the very same rules.
            </p>
          </div>
          <BankLangPreview />
        </div>

        <p className="flex items-center gap-2 text-sm text-white/55">
          <ShieldCheck className="h-4 w-4 text-teal" aria-hidden="true" />
          Simulated banking environment. No real money is handled.
        </p>
      </aside>

      {/* Sign-in form */}
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />

          <div className="mb-8 space-y-1.5">
            <h2 className="text-2xl font-semibold text-foreground">Welcome back</h2>
            <p className="text-sm text-muted-foreground">Sign in to continue to your dashboard.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            {serverError && <Alert variant="destructive">{serverError}</Alert>}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoFocus
                placeholder="you@example.com"
                aria-invalid={errors.email ? 'true' : 'false'}
                aria-describedby={errors.email ? 'email-error' : undefined}
                {...register('email')}
              />
              <FieldError id="email-error" message={errors.email?.message} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="pr-11"
                  aria-invalid={errors.password ? 'true' : 'false'}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
              <FieldError id="password-error" message={errors.password?.message} />
            </div>

            <div className="flex items-center gap-2.5">
              <Controller
                name="rememberMe"
                control={control}
                render={({ field }) => (
                  <Checkbox id="rememberMe" checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
                )}
              />
              <Label htmlFor="rememberMe" className="cursor-pointer font-normal text-muted-foreground">
                Remember me for 7 days
              </Label>
            </div>

            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          {DEMO_ACCOUNTS.length > 0 && (
            <div className="mt-8 rounded-xl border border-dashed p-4">
              <p className="mb-3 text-xs text-muted-foreground">Development only: fill in a demo account</p>
              <div className="flex flex-wrap gap-2">
                {DEMO_ACCOUNTS.map((demo) => (
                  <Button
                    key={demo.label}
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setValue('email', demo.email, { shouldValidate: true });
                      setValue('password', demo.password, { shouldValidate: true });
                    }}
                  >
                    {demo.label}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
