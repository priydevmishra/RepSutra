import { useRef, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { APP_NAME } from '@repsutra/shared';
import { auth } from '../../lib/supabase.ts';
import { Button } from '../../ui/Button.tsx';
import { Screen } from '../../ui/Screen.tsx';

/**
 * Email → one-time code. Supabase's code length is a project setting (6–10, default 8 on new
 * projects), so the field accepts 6–8 digits rather than assuming one length.
 */
const MIN_CODE = 6;
const MAX_CODE = 8;

export function AuthScreen({ linkError = null }: { linkError?: string | null }) {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(linkError);
  const input = useRef<HTMLInputElement | null>(null);

  const send = async () => {
    setBusy(true);
    setError(null);
    const { error } = await (
      await auth()
    ).signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) setError(error.message);
    else {
      setCode('');
      setStep('code');
      setTimeout(() => input.current?.focus(), 50);
    }
  };

  const verify = async (token: string) => {
    if (token.length < MIN_CODE || busy) return;
    setBusy(true);
    setError(null);
    const { error } = await (await auth()).verifyOtp({ email: email.trim(), token, type: 'email' });
    setBusy(false);
    if (error) {
      setError('That code did not work. Check it and try again.');
      setCode('');
      input.current?.focus();
    }
  };

  const onCode = (value: string) => {
    const clean = value.replace(/\D/g, '').slice(0, MAX_CODE);
    const pasted = clean.length - code.length > 1;
    setCode(clean);
    // Typing can't tell a finished 6-digit code from the start of an 8-digit one, so only
    // auto-submit on paste/autofill or at the maximum length; otherwise wait for Continue.
    if ((pasted && clean.length >= MIN_CODE) || clean.length === MAX_CODE) void verify(clean);
  };

  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  return (
    <Screen
      footer={
        step === 'email' ? (
          <Button full disabled={!validEmail || busy} onClick={send}>
            {busy ? 'Sending…' : 'Send code'}
          </Button>
        ) : (
          <Button full disabled={busy || code.length < MIN_CODE} onClick={() => verify(code)}>
            {busy ? 'Checking…' : 'Continue'}
          </Button>
        )
      }
    >
      <div className="safe-top pt-14">
        <div className="fade-in mb-10">
          <div className="btn-primary mb-6 flex h-14 w-14 items-center justify-center rounded-[18px] text-on-accent shadow-accent">
            <Dumbbell size={28} strokeWidth={2.25} aria-hidden />
          </div>
          <h1 className="text-big font-bold">{APP_NAME}</h1>
          <p className="mt-2 text-title font-normal text-muted">
            Train with a plan. Eat with intent. Recover on time.
          </p>
        </div>
        {step === 'email' ? (
          <label className="block">
            <span className="mb-2 block text-caption font-semibold text-muted">Email</span>
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              className="h-12 w-full rounded-btn border border-line-strong bg-card px-3 text-body"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && validEmail && send()}
              placeholder="you@example.com"
            />
            <span className="mt-3 block text-caption text-muted">
              We'll email you a one-time code. No password to remember.
            </span>
          </label>
        ) : (
          <div>
            <h2 className="text-title font-semibold">Check your inbox</h2>
            <p className="mt-1 mb-5 text-body text-muted">
              Enter the code we sent to <span className="font-semibold text-fg">{email}</span>.
            </p>
            <input
              ref={input}
              aria-label="Sign-in code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={MAX_CODE}
              placeholder="Code"
              className="num h-14 w-full rounded-btn border border-line-strong bg-card text-center text-section font-semibold tracking-[0.4em]"
              value={code}
              onChange={(e) => onCode(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void verify(code)}
            />
            <button
              type="button"
              className="mt-4 min-h-12 text-caption text-accent"
              onClick={() => setStep('email')}
            >
              Use a different email
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-4 text-caption text-critical">
            {error}
          </p>
        )}
        <p className="mt-16 text-center text-caption text-muted">
          Designed and developed by Priydev Mishra
        </p>
      </div>
    </Screen>
  );
}
