import { useState } from 'react'
import { ArrowRight, Building2, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react'
import { enterDemo } from '@/data/session'
import { useResendConfirmation, useSignIn, useSignUp } from '@/data/hooks'

// 左侧品牌区的卖点
const HIGHLIGHTS = [
  'Category price indices, cost drivers and forecasts',
  'Supplier discovery, shortlists and live risk monitoring',
  'Benchmarks and RFx questionnaires scored in minutes',
]

function Brand({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#4f21e8] to-[#7a4ff5] text-base font-bold tracking-tight text-white shadow-[0_8px_24px_rgba(79,33,232,0.35)]">
        sa
      </span>
      <span className="leading-tight">
        <span className={`block text-lg font-semibold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>
          sourcing <span className={light ? 'font-light text-slate-300' : 'font-light text-slate-500'}>ai</span>
        </span>
        <span className={`block text-xs ${light ? 'text-slate-400' : 'text-muted'}`}>Category · Supplier · Risk intelligence</span>
      </span>
    </div>
  )
}

function friendlyAuthError(error: Error): string {
  const message = error.message
  if (/invalid login credentials/i.test(message)) return 'Email or password is incorrect. If you just registered, confirm your email before signing in.'
  if (/email not confirmed/i.test(message)) return 'Your email is not confirmed yet. Open the verification link or resend it below.'
  if (/signups not allowed|signups disabled/i.test(message)) return 'Email sign-up is disabled. In Supabase, enable Authentication → Sign In / Providers → Email, or ask your administrator to create the account.'
  if (/password should be at least/i.test(message)) return `${message} The workspace administrator can review the minimum under Supabase Authentication → Sign In / Providers → Email → Password.`
  if (/rate limit/i.test(message)) return 'Too many email attempts. Wait before retrying, and configure a custom SMTP sender for reliable delivery.'
  return message
}

export function Login() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [company, setCompany] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const signIn = useSignIn()
  const signUp = useSignUp()
  const resend = useResendConfirmation()
  const mutation = mode === 'signin' ? signIn : signUp
  const busy = mutation.isPending

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setNotice(null)
    if (mode === 'signin') {
      signIn.mutate({ email: email.trim(), password })
    } else {
      signUp.mutate(
        { email: email.trim(), password, full_name: fullName, company },
        {
          onSuccess: (result) => {
            if (result.status === 'confirmation_required') {
              setNotice(`If this email is available, a confirmation link has been sent to ${result.email}. Check your inbox and spam folder. The email contains a verification link, not a password. After confirming, sign in with the password you just created.`)
            }
          },
        },
      )
    }
  }
  const switchMode = () => {
    setMode(mode === 'signin' ? 'signup' : 'signin')
    setNotice(null)
    signIn.reset()
    signUp.reset()
    resend.reset()
  }

  const emailNotConfirmed = mode === 'signin' && signIn.isError && /email not confirmed/i.test(signIn.error.message)
  const errorMessage = mutation.isError ? friendlyAuthError(mutation.error as Error) : null

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* 左侧：品牌 + 价值主张 */}
      <section className="login-hero relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <div className="relative z-10">
          <Brand light />
        </div>
        <div className="relative z-10 max-w-xl pb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-300">Sourcing intelligence · made actionable</p>
          <h1 className="mt-5 text-5xl font-bold leading-[1.12] tracking-tight">
            Every sourcing decision,
            <br />
            backed by evidence.
          </h1>
          <p className="mt-6 text-[15px] leading-relaxed text-slate-300">
            Category indices, supplier risk, benchmarks and RFx scorecards in one workspace — connected to a traceable data chain.
          </p>
          <ul className="mt-8 space-y-3">
            {HIGHLIGHTS.map((h) => (
              <li key={h} className="flex items-center gap-3 text-sm text-slate-200">
                <CheckCircle2 className="size-[18px] shrink-0 text-emerald-400" strokeWidth={1.8} />
                {h}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative z-10 text-xs text-slate-500">© 2026 sourcing ai · Built for procurement teams</p>
      </section>

      {/* 右侧：登录卡片 */}
      <section className="flex items-center justify-center bg-[#f5f7fb] px-4 py-10 sm:px-8">
        <div className="w-full max-w-[440px]">
          <div className="mb-6 lg:hidden">
            <Brand />
          </div>
          <div className="rounded-2xl border border-line bg-white p-8 shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
              <ShieldCheck className="size-3.5" />
              Secure workspace · powered by Supabase
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight">{mode === 'signin' ? 'Sign in to your workspace' : 'Create your account'}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {mode === 'signin'
                ? 'Use your registered email and password. Your data stays private to your account until you sign in.'
                : 'New accounts start on a trial plan. If sign-up is disabled, ask your admin to add you.'}
            </p>

            <form className="mt-6 space-y-4" onSubmit={submit}>
              {mode === 'signup' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field icon={<User className="size-[18px]" />} placeholder="Full name" value={fullName} onChange={setFullName} required autoComplete="name" />
                  <Field icon={<Building2 className="size-[18px]" />} placeholder="Company" value={company} onChange={setCompany} autoComplete="organization" />
                </div>
              )}
              <Field icon={<Mail className="size-[18px]" />} type="email" placeholder="name@company.com" value={email} onChange={setEmail} required autoComplete="email" />
              <Field
                icon={<Lock className="size-[18px]" />}
                type={showPw ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={setPassword}
                required
                minLength={mode === 'signup' ? 6 : undefined}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                trailing={
                  <button type="button" onClick={() => setShowPw((v) => !v)} className="text-muted hover:text-ink" aria-label={showPw ? 'Hide password' : 'Show password'}>
                    {showPw ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                  </button>
                }
              />
              {mode === 'signup' && <p className="-mt-2 text-xs leading-5 text-muted">Use at least 6 characters. You will keep this password; Supabase does not send it by email.</p>}
              {errorMessage && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm leading-5 text-red-600">{errorMessage}</p>}
              {emailNotConfirmed && (
                <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <button type="button" disabled={resend.isPending || !email.trim()} onClick={() => resend.mutate(email.trim(), { onSuccess: () => setNotice(`A new confirmation link was requested for ${email.trim()}. Check your inbox and spam folder.`) })} className="font-medium text-brand hover:underline disabled:opacity-60">
                    {resend.isPending ? 'Requesting a new link…' : 'Resend confirmation link'}
                  </button>
                  {resend.isError && <p className="mt-1 text-xs text-red-700">{friendlyAuthError(resend.error)}</p>}
                </div>
              )}
              {notice && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm leading-5 text-emerald-700">{notice}</p>}
              <button
                type="submit"
                disabled={busy}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand text-[15px] font-semibold text-white shadow-[0_8px_20px_rgba(79,33,232,0.28)] transition-colors hover:bg-brand-dark disabled:opacity-60"
              >
                {busy ? (mode === 'signin' ? 'Signing in…' : 'Creating…') : mode === 'signin' ? 'Sign in' : 'Create account'}
                {!busy && <ArrowRight className="size-4" />}
              </button>
            </form>

            <p className="mt-4 text-center text-xs text-muted">
              {mode === 'signin' ? 'No account yet?' : 'Already registered?'}{' '}
              <button type="button" onClick={switchMode} className="font-medium text-brand hover:underline">
                {mode === 'signin' ? 'Create one' : 'Sign in'}
              </button>
            </p>

            <button
              type="button"
              onClick={enterDemo}
              className="mt-3 flex w-full items-center gap-4 rounded-xl bg-brand-soft p-4 text-left transition-colors hover:bg-brand-border"
            >
              <span className="flex-1">
                <span className="block text-sm font-semibold text-ink">No account? Explore the demo</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                  Browse a sample workspace with simulated data — your changes stay in this browser only.
                </span>
              </span>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-brand shadow-sm">
                <ArrowRight className="size-4" />
              </span>
            </button>
          </div>

          <p className="mt-4 text-center text-xs text-muted">
            Data powered by <span className="font-medium text-ink">Supabase</span> · Hosted on <span className="font-medium text-ink">GitHub Pages</span>
          </p>
        </div>
      </section>
    </div>
  )
}

function Field({
  icon,
  trailing,
  placeholder,
  value,
  onChange,
  type = 'text',
  required,
  minLength,
  autoComplete,
}: {
  icon: React.ReactNode
  trailing?: React.ReactNode
  placeholder: string
  value: string
  onChange: (v: string) => void
  type?: string
  required?: boolean
  minLength?: number
  autoComplete?: string
}) {
  return (
    <label className="flex h-11 items-center gap-2 rounded-lg border border-line bg-white px-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15">
      <span className="text-muted">{icon}</span>
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        className="h-full flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
      />
      {trailing}
    </label>
  )
}
