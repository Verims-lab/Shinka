import { Loader2 } from 'lucide-react';

// An accessible name is available without adding visual status copy.
export default function SignInLoading({ language }) {
  return <div role="status" aria-label={language === 'tr' ? 'Yükleniyor' : 'Loading'} data-signin-loading>
    <Loader2 className="mx-auto h-6 w-6 animate-spin text-shinka-plum" aria-hidden="true" />
  </div>;
}
