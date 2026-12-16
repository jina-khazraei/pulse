import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** Run `fn` whenever the app comes back to the front (e.g. the next morning). */
export function useOnForeground(fn: () => void) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  }, [fn]);
  useEffect(() => {
    let last = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (last !== 'active' && next === 'active') ref.current();
      last = next;
    });
    return () => sub.remove();
  }, []);
}
