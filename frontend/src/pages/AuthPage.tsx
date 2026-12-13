import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { PosterArt } from '../components/kit/PosterArt.tsx';
import { TicketStub } from '../components/kit/TicketStub.tsx';
import { ApiError } from '../lib/api.ts';
import { useAuth } from '../lib/auth.tsx';

const loginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { user, login, register: registerAccount } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const returnTo = searchParams.get('returnTo') ?? '/events';
  const safeReturnTo = returnTo.startsWith('/') ? returnTo : '/events';

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  if (user) {
    return <Navigate to={safeReturnTo} replace />;
  }

  const handleLogin = loginForm.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      void navigate(safeReturnTo, { replace: true });
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in right now.');
    }
  });

  const handleRegister = registerForm.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await registerAccount(values.name, values.email, values.password);
      void navigate(safeReturnTo, { replace: true });
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to register right now.');
    }
  });

  return (
    <main className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.05fr_0.95fr]">
      <section className="flex flex-col justify-between border-b border-[#171614] bg-[#EFE9DC] p-6 sm:p-10 lg:border-r lg:border-b-0">
        <div>
          <div className="flex items-center justify-between border-b border-[#171614] pb-4">
            <span className="font-display text-2xl font-extrabold tracking-tight">STUB</span>
            <span className="font-mono text-xs tracking-widest text-[#57524A] uppercase">
              Issue 04 &middot; Box Office
            </span>
          </div>
          <h1 className="mt-8 max-w-md font-display text-4xl font-extrabold leading-[1.05] sm:text-5xl">
            Live rooms, printed tickets, real seats.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#57524A]">
            An editorial guide to upcoming concerts, theatre stagings, conferences, and derby nights
            — with locked-in pricing and atomic seat reservations.
          </p>
        </div>

        <div className="mt-8 space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <PosterArt code="STUB-101" category="concert" />
            <PosterArt code="STUB-102" category="theatre" />
            <PosterArt code="STUB-103" category="conference" />
          </div>
          <TicketStub
            code="STUB-101"
            eventName="Midnight Raga & Modular Synths"
            venue="AntiSOCIAL Lower Parel, Mumbai"
            category="concert"
            startsAt="2027-04-10T14:30:00.000Z"
            tickets={2}
            totalPricePaise={240000}
            status="confirmed"
          />
        </div>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <p className="font-mono text-xs tracking-widest text-[#D9381E] uppercase">
            {mode === 'login' ? 'Attendee & Operator Pass' : 'New Attendee Pass'}
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold">
            {mode === 'login' ? 'Sign in to Stub' : 'Create your Stub pass'}
          </h2>

          {serverError && (
            <div
              role="alert"
              className="mt-5 border border-[#D9381E] bg-[#FAF7F0] px-4 py-3 text-sm text-[#D9381E]"
            >
              {serverError}
            </div>
          )}

          {mode === 'login' ? (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                void handleLogin(e);
              }}
              noValidate
            >
              <div>
                <label
                  htmlFor="login-email"
                  className="block font-mono text-xs tracking-wider uppercase"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  {...loginForm.register('email')}
                  className="mt-1.5 w-full border border-[#171614] bg-[#FAF7F0] px-3.5 py-2.5 text-sm"
                />
                {loginForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-[#D9381E]">
                    {loginForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block font-mono text-xs tracking-wider uppercase"
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  {...loginForm.register('password')}
                  className="mt-1.5 w-full border border-[#171614] bg-[#FAF7F0] px-3.5 py-2.5 text-sm"
                />
                {loginForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-[#D9381E]">
                    {loginForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loginForm.formState.isSubmitting}
                className="w-full bg-[#D9381E] py-3 font-mono text-xs font-semibold tracking-[0.18em] text-[#F6F2E9] uppercase hover:bg-[#B32912] disabled:opacity-60"
              >
                {loginForm.formState.isSubmitting ? 'Signing in...' : 'Enter Box Office'}
              </button>

              <div className="border border-dashed border-[#D3CBB9] bg-[#FAF7F0] p-3 text-xs text-[#57524A]">
                <p className="font-mono text-[10px] tracking-wider uppercase">Demo Credentials</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      loginForm.setValue('email', 'user@stub.local');
                      loginForm.setValue('password', 'StubAttendee123!');
                    }}
                    className="border border-[#171614] px-2.5 py-1 font-mono text-[11px] hover:bg-[#EFE9DC]"
                  >
                    Fill Attendee
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      loginForm.setValue('email', 'admin@stub.local');
                      loginForm.setValue('password', 'ChangeMe123!');
                    }}
                    className="border border-[#171614] px-2.5 py-1 font-mono text-[11px] hover:bg-[#EFE9DC]"
                  >
                    Fill Admin
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                void handleRegister(e);
              }}
              noValidate
            >
              <div>
                <label
                  htmlFor="reg-name"
                  className="block font-mono text-xs tracking-wider uppercase"
                >
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  {...registerForm.register('name')}
                  className="mt-1.5 w-full border border-[#171614] bg-[#FAF7F0] px-3.5 py-2.5 text-sm"
                />
                {registerForm.formState.errors.name && (
                  <p className="mt-1 text-xs text-[#D9381E]">
                    {registerForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block font-mono text-xs tracking-wider uppercase"
                >
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  {...registerForm.register('email')}
                  className="mt-1.5 w-full border border-[#171614] bg-[#FAF7F0] px-3.5 py-2.5 text-sm"
                />
                {registerForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-[#D9381E]">
                    {registerForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="block font-mono text-xs tracking-wider uppercase"
                >
                  Password (min 8 chars)
                </label>
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  {...registerForm.register('password')}
                  className="mt-1.5 w-full border border-[#171614] bg-[#FAF7F0] px-3.5 py-2.5 text-sm"
                />
                {registerForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-[#D9381E]">
                    {registerForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={registerForm.formState.isSubmitting}
                className="w-full bg-[#D9381E] py-3 font-mono text-xs font-semibold tracking-[0.18em] text-[#F6F2E9] uppercase hover:bg-[#B32912] disabled:opacity-60"
              >
                {registerForm.formState.isSubmitting ? 'Creating pass...' : 'Register Account'}
              </button>
            </form>
          )}

          <p className="mt-6 text-sm text-[#57524A]">
            {mode === 'login' ? (
              <>
                First time here?{' '}
                <Link to="/register" className="font-semibold text-[#171614] underline">
                  Register for free
                </Link>
              </>
            ) : (
              <>
                Already hold a pass?{' '}
                <Link to="/login" className="font-semibold text-[#171614] underline">
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
