"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "./api";

interface Loaded<T> {
  tag: string;
  data?: T;
  error?: string;
}

/**
 * Loads data for a key and reloads whenever the key changes. The previous data stays
 * on screen while the next request is in flight, so tables don't flash empty.
 * Pass `null` as the key to skip loading.
 */
export function useResource<T>(key: string | null, load: () => Promise<T>) {
  const loadRef = useRef(load);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<Loaded<T>>({ tag: "" });

  useEffect(() => {
    loadRef.current = load;
  });

  const tag = key === null ? "" : `${key}#${version}`;

  useEffect(() => {
    if (!tag) return;
    let cancelled = false;
    loadRef.current().then(
      (data) => !cancelled && setState({ tag, data }),
      (error) => !cancelled && setState((prev) => ({ tag, data: prev.data, error: errorMessage(error) })),
    );
    return () => {
      cancelled = true;
    };
  }, [tag]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return {
    data: state.data,
    error: state.tag === tag ? state.error : undefined,
    loading: Boolean(tag) && state.tag !== tag,
    reload,
  };
}
