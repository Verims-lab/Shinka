import { getAccessToken } from '@base44/sdk';
import { markProviderReturn, providerReturn } from '@/services/termsIntent';

const isNode = typeof window === 'undefined';

const isClearAccessTokenRequested = () =>
	!isNode && new URLSearchParams(window.location.search).get("clear_access_token") === 'true';

const clearStoredAccessToken = () => {
	window.localStorage.removeItem('base44_access_token');
	window.localStorage.removeItem('token');
}

const getAppParams = () => {
	if (isClearAccessTokenRequested()) {
		clearStoredAccessToken();
	}
	const search = !isNode ? window.location.search : '';
	const callback = !isNode ? providerReturn(window.location.pathname, search) : null;
	const returnedToken = callback?.receipt ? new URLSearchParams(search).get('access_token') : null;
	const token = getAccessToken();
	// SDK ingests the callback token first. A URL containing only an intent must
	// not auto-accept Terms on an already signed-in stranger's browser.
	if (returnedToken && token === returnedToken) markProviderReturn(callback.receipt);
	return {
		appId: import.meta.env.VITE_BASE44_APP_ID,
		token,
		functionsVersion: (!isNode && new URLSearchParams(window.location.search).get("functions_version")?.trim()) || import.meta.env.VITE_BASE44_FUNCTIONS_VERSION,
		appBaseUrl: import.meta.env.VITE_BASE44_APP_BASE_URL,
	}
}


export const appParams = {
	...getAppParams()
}