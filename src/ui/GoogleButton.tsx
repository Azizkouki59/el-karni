import { useEffect, useState } from 'react';
import { S } from '../strings';
import { signIn, useAccount } from '../sync/account';
import { ErrorBox } from './parts';

/** Shown only where the app has accounts and nobody is signed in. */
export function GoogleButton({ label, main = false }: { label: string; main?: boolean }) {
  const account = useAccount();
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  // The phone's back button on Google's page can bring this screen back exactly as it was left.
  useEffect(() => {
    const reset = () => setLeaving(false);
    addEventListener('pageshow', reset);
    return () => removeEventListener('pageshow', reset);
  }, []);
  if (account.status !== 'signed_out') return null;

  const go = async () => {
    setError(null);
    if (!navigator.onLine) return setError(S.account.needsInternet);
    setLeaving(true);
    try {
      await signIn();
    } catch {
      setLeaving(false);
      setError(S.account.signInFailed);
    }
  };
  return (
    <>
      <ErrorBox text={error ?? (account.reason === 'sign_in_failed' && !leaving ? S.account.signInFailed : null)} />
      <button type="button" className={main ? 'google bar-button blue raised' : 'google button'} disabled={leaving} onClick={go}>
        <span className="google-mark"><GoogleMark /></span>
        <span>{leaving ? S.account.leaving : label}</span>
      </button>
    </>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
      <path fill="#4285F4" d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
      <path fill="#FBBC05" d="M10.530 28.590c-.480-1.450-.760-2.990-.760-4.590s.270-3.140.760-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z" />
      <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
    </svg>
  );
}
