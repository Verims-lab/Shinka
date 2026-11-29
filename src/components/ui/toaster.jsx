import { lazy, Suspense, useEffect } from "react";
import RouteBoundary from "@/components/RouteBoundary";
import { clearToasts, useToast } from "./use-toast";

const ToastViewportContent = lazy(() => import("./toast"));

export function Toaster() {
  const { toasts } = useToast();
  useEffect(() => {
    window.addEventListener("shinka-session-ended", clearToasts);
    window.addEventListener("shinka-health-access-changed", clearToasts);
    return () => {
      window.removeEventListener("shinka-session-ended", clearToasts);
      window.removeEventListener("shinka-health-access-changed", clearToasts);
      clearToasts();
    };
  }, []);
  if (!toasts.length) return null;
  return (
    <RouteBoundary>
      <Suspense fallback={null}>
        <ToastViewportContent toasts={toasts} />
      </Suspense>
    </RouteBoundary>
  );
}
