import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { currentTerms, termsRequest } from '@/services/termsService';
import { clearProviderAttempt, hasProviderReturnProof } from '@/services/termsIntent';
import { useReadCooldown } from '@/hooks/useReadCooldown';

export default function useProviderReturn(receipt, destination) {
  const { user, isAuthenticated, authError, checkUserAuth } = useAuth();
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [exit, setExit] = useState(false);
  const [attempted, setAttempted] = useState(false), [retry, setRetry] = useState(false);
  const lock = useRef(false);
  const { hold, waiting } = useReadCooldown(user?.id);
  const state = user?.terms?.state, admitted = isAuthenticated && currentTerms(user?.terms);
  const proof = hasProviderReturnProof(receipt);
  const recover = isAuthenticated && (!receipt || !proof || ['TERMS_INTENT_UNAVAILABLE','TERMS_VERSION_CHANGED'].includes(error));
  const privacyReturn = ['/account-privacy', '/delete-account'].includes(destination.split('?')[0]);
  const done = exit || admitted || recover || privacyReturn;
  const sessionWait = state === 'UNAVAILABLE' ? user?.terms?.retry_after_ms : null;
  useEffect(() => { if (sessionWait) hold(sessionWait); }, [hold, sessionWait]);
  useEffect(() => { if (done && receipt) clearProviderAttempt(receipt); }, [done, receipt]);
  const finish = async () => {
    if (lock.current || done || !proof || !isAuthenticated || authError || state !== 'REQUIRED') return;
    lock.current = true; setBusy(true); setAttempted(true); setRetry(false); setError('');
    try {
      await termsRequest('completeWelcome', { receipt, expected_owner: user.id });
      await checkUserAuth();
      setError('TERMS_SESSION_UNCONFIRMED');
    } catch (failure) { hold(failure.retryAfterMs); setError(failure.code); }
    finally { lock.current = false; setBusy(false); }
  };
  useEffect(() => {
    if (!attempted && !waiting) void finish();
    // Only a verified owner/state can start the first completion, not focus events.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, authError, state, attempted, waiting, proof, busy]);
  const check = async () => {
    if (lock.current || waiting) return;
    lock.current = true; setBusy(true);
    try {
      if (attempted && isAuthenticated && !authError && error !== 'AUTH_REQUIRED') {
        const result = await termsRequest('status');
        if (result.state === 'REQUIRED') { setRetry(true); setError('TERMS_WRITE_UNCONFIRMED'); return; }
        if (result.state === 'CONFIGURATION_REQUIRED') { setError('TERMS_CONFIGURATION_REQUIRED'); return; }
      }
      await checkUserAuth();
    } catch (failure) { hold(failure.retryAfterMs); setError(failure.code); }
    finally { lock.current = false; setBusy(false); }
  };
  const goBack = async () => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      if (receipt) await termsRequest('cancelWelcome', { receipt });
      setExit(true);
    } catch (failure) {
      if (failure.code === 'TERMS_INTENT_UNAVAILABLE') setExit(true);
      else { hold(failure.retryAfterMs); setError(failure.code); }
    } finally { lock.current = false; setBusy(false); }
  };
  const next = done ? (exit ? '/login' : destination) : null;
  const recovery = recover && !admitted ? error || 'TERMS_INTENT_UNAVAILABLE' : null;
  const issue = error || (state === 'CONFIGURATION_REQUIRED' ? 'TERMS_CONFIGURATION_REQUIRED' : state === 'UNAVAILABLE' ? 'TERMS_STATE_UNAVAILABLE' : '');
  return { next, recovery, issue, isAuthenticated, busy, waiting, retry, finish, check, goBack };
}