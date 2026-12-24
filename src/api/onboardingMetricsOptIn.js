// The fragment is local to this tab and never sent in an HTTP request. The
// random measurement code is not an account identifier or authorization token.
export function onboardingMetricsCode(env=globalThis) {
  try {
    const storage=env.sessionStorage,location=env.location,history=env.history;
    if(!storage||!location||!history)return null;
    const found=/^#shinka-olcum=([a-f0-9]{32})$/.exec(location.hash || '');
    if(found){
      history.replaceState(history.state,'',`${location.pathname}${location.search}`);
      storage.setItem('shinka-onboarding-metrics',found[1]);
      return found[1];
    }
    const stored=storage.getItem('shinka-onboarding-metrics');
    return typeof stored==='string'&&/^[a-f0-9]{32}$/.test(stored)?stored:null;
  } catch { return null; }
}
