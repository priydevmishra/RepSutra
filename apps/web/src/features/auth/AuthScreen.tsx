import { useRef, useState } from 'react';
import { APP_NAME } from '@repsutra/shared';
import { auth } from '../../lib/supabase.ts';
import { Button } from '../../ui/Button.tsx';
import { Screen } from '../../ui/Screen.tsx';

/**
 * Email → 6-digit code. If the email holds a sign-in link instead (Supabase's default
 * template), opening it signs in too: App reads the token from the URL.
 */
export function AuthScreen({ linkError = null }: { linkError?: string | null }) {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [code, setCode] = useState<string[]>(Array(6).fill(''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(linkError);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const send = async () => {
    setBusy(true);
    setError(null);
    const { error } = await (
      await auth()
    ).signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) setError(error.message);
    else {
      setStep('code');
      setTimeout(() => inputs.current[0]?.focus(), 50);
    }
  };

  const verify = async (digits: string[]) => {
    const token = digits.join('');
    if (token.length !== 6) return;
    setBusy(true);
    setError(null);
    const { error } = await (await auth()).verifyOtp({ email: email.trim(), token, type: 'email' });
    setBusy(false);
    if (error) {
      setError('That code did not work. Check it and try again.');
      setCode(Array(6).fill(''));
      inputs.current[0]?.focus();
    }
  };

  const setDigit = (i: number, value: string) => {
    const clean = value.replace(/\D/g, '');
    if (clean.length > 1) {
      // Paste of the whole code.
      const next = clean
        .slice(0, 6)
        .padEnd(6, ' ')
        .split('')
        .map((d) => d.trim());
      setCode(next);
      inputs.current[Math.min(clean.length, 5)]?.focus();
      void verify(next);
      return;
    }
    const next = code.map((d, k) => (k === i ? clean : d));
    setCode(next);
    if (clean && i < 5) inputs.current[i + 1]?.focus();
    if (next.every((d) => d)) void verify(next);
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
          <Button full disabled={busy || code.some((d) => !d)} onClick={() => verify(code)}>
            {busy ? 'Checking…' : 'Continue'}
          </Button>
        )
      }
    >
      <div className="safe-top pt-16">
        <h1 className="text-big font-semibold">{APP_NAME}</h1>
        <p className="mb-8 text-muted">Your gym plan, workouts and food in one place.</p>
        {step === 'email' ? (
          <label className="block">
            <span className="mb-2 block text-caption text-muted">Email</span>
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              className="h-12 w-full rounded-btn border border-line-strong bg-card px-3 text-body"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && validEmail && send()}
            />
          </label>
        ) : (
          <div>
            <p className="mb-4 text-body">
              Enter the 6-digit code sent to <span className="font-semibold">{email}</span>.
            </p>
            <p className="mb-4 text-caption text-muted">
              Got a sign-in link instead? Open it in this browser and you'll be signed in.
            </p>
            <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
              {code.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    inputs.current[i] = el;
                  }}
                  aria-label={`Digit ${i + 1}`}
                  inputMode="numeric"
                  autoComplete={i === 0 ? 'one-time-code' : 'off'}
                  className="num h-14 w-12 rounded-btn border border-line-strong bg-card text-center text-section font-semibold"
                  value={d}
                  onChange={(e) => setDigit(i, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' && !d && i > 0) inputs.current[i - 1]?.focus();
                  }}
                />
              ))}
            </div>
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
      </div>
    </Screen>
  );
}
