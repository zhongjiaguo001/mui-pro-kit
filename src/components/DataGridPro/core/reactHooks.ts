import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

export const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Keeps a ref synchronized with the latest render value after DOM commit
 * without mutating `.current` during render (React 19 / Compiler safe).
 */
export function useLatest<T>(value: T): { readonly current: T } {
  const ref = useRef<T>(value);
  useIsomorphicLayoutEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}

/**
 * Returns the previous referential value whenever `isEqual(prev, next)` holds,
 * preventing unnecessary memo/effect invalidations from inline parent objects
 * or arrays without mutating refs during render.
 */
export function useStableValue<T>(
  value: T,
  isEqual: (a: T, b: T) => boolean,
): T {
  const ref = useRef<T>(value);
  const result = isEqual(ref.current, value) ? ref.current : value;
  useIsomorphicLayoutEffect(() => {
    ref.current = result;
  }, [result]);
  return result;
}

/**
 * Shallow-compares array elements via `Object.is` to preserve referential
 * identity when a parent re-creates an identical array literal.
 */
export function useStableArray<T>(value: T[]): T[] {
  return useStableValue(value, (a, b) => {
    if (a === b) return true;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!Object.is(a[i], b[i])) return false;
    }
    return true;
  });
}

export interface UseControlledStateOptions<T, External = T> {
  controlled: T | undefined;
  defaultValue: T | (() => T);
  onChange?: (next: External) => void;
  mapOut?: (next: T) => External;
}

/**
 * Controlled / uncontrolled state hook whose setter is permanently referentially
 * stable (`[]` deps), never invokes callbacks inside React state updaters
 * (StrictMode safe), and always reads the latest effective value without stale closures.
 */
export function useControlledState<T, External = T>(
  options: UseControlledStateOptions<T, External>,
): [T, (updater: T | ((prev: T) => T)) => T, { readonly current: T }] {
  const [internal, setInternal] = useState<T>(options.defaultValue);
  const isControlled = options.controlled !== undefined;
  const value: T = isControlled ? (options.controlled as T) : internal;

  const valueRef = useRef<T>(value);
  const isControlledRef = useRef(isControlled);
  const onChangeRef = useRef(options.onChange);
  const mapOutRef = useRef(options.mapOut);

  useIsomorphicLayoutEffect(() => {
    valueRef.current = value;
    isControlledRef.current = isControlled;
    onChangeRef.current = options.onChange;
    mapOutRef.current = options.mapOut;
  }, [value, isControlled, options.onChange, options.mapOut]);

  const setValue = useCallback((updater: T | ((prev: T) => T)): T => {
    const prev = valueRef.current;
    const next =
      typeof updater === 'function'
        ? (updater as (current: T) => T)(prev)
        : updater;

    if (Object.is(next, prev)) {
      return prev;
    }

    if (!isControlledRef.current) {
      valueRef.current = next;
      setInternal(next);
    }

    const cb = onChangeRef.current;
    if (cb) {
      const externalVal = mapOutRef.current
        ? mapOutRef.current(next)
        : (next as unknown as External);
      cb(externalVal);
    }

    return next;
  }, []);

  return [value, setValue, valueRef];
}
