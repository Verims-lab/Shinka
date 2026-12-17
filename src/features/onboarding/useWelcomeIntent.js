import { useEffect, useState } from 'react';
import { stageWelcomeTerms } from '@/services/termsService';

// Stage only after both opt-ins, so the provider invocation itself can keep
// the user gesture needed for the SDK popup in an embedded preview.
export default function useWelcomeIntent(version, enabled) {
  const [attempt, setAttempt] = useState(0);
  const [entry, setEntry] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setEntry(null); setError('');
    if (!enabled) return;
    const request = new AbortController();
    let expiry;
    stageWelcomeTerms(version, request.signal).then(value => {
      if (request.signal.aborted) return;
      setEntry({ ...value, version });
      expiry = window.setTimeout(() => {
        setEntry(null); setError('TERMS_INTENT_UNAVAILABLE');
      }, Math.max(0, Date.parse(value.expiresAt) - Date.now()));
    }, failure => {
      if (!request.signal.aborted) setError(failure.code || 'TERMS_STATE_UNAVAILABLE');
    });
    return () => { request.abort(); window.clearTimeout(expiry); };
  }, [version, enabled, attempt]);
  return { prepared: enabled && entry?.version === version ? entry : undefined, error, retry: () => setAttempt(n => n + 1) };
}