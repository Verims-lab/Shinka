import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { patternRead } from '@/services/patternService';
import { createPatternController } from './patternController';
import { bindPatternLifecycle, PATTERN_RUNTIME } from './patternLifecycle';
import { useTabVisibility } from '@/hooks/useTabVisibility';
export function usePattern(request = patternRead, runtime = PATTERN_RUNTIME, active = true) {
  const controller = useMemo(() => createPatternController(request, runtime.now, runtime), [request, runtime]);
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const { doc } = useTabVisibility(active);
  useEffect(() => bindPatternLifecycle(controller, runtime, window, doc), [controller, runtime, doc]);
  return { ...state, controller };
}