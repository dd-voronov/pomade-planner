// An app state key (Host API `state`, [[settings-and-state]]) read once and followed through the app's
// other frames' changes — machine-local state shared by the app's tab, panel and overlay frames.

import { useCallback, useEffect, useState } from "react";
import type { HostClient } from "pomade-kit/sdk";
import type { JsonValue } from "pomade-kit/protocol";

/** A state key's value, parsed (`parse` and `serialize` stable: module-level functions) — `null` until it is read — and a setter that stores it (the other frames follow). */
export function useAppState<T>(host: HostClient, key: string, parse: (value: JsonValue | null) => T, serialize: (value: T) => JsonValue): [T | null, (next: T) => void] {
  const [loaded, setLoaded] = useState<{ key: string; value: T } | null>(null);
  useEffect(() => {
    let live = true;
    const read = (v: JsonValue | null) => setLoaded({ key, value: parse(v) });
    void host.state.get(key).then(
      (v) => live && read(v),
      () => live && read(null),
    );
    const off = host.state.onChange((k, v) => {
      if (k === key) read(v);
    });
    return () => {
      live = false;
      off();
    };
  }, [host, key, parse]);
  const set = useCallback(
    (value: T) => {
      setLoaded({ key, value });
      void host.state.set(key, serialize(value)).catch(() => undefined);
    },
    [host, key, serialize],
  );
  return [loaded?.key === key ? loaded.value : null, set];
}
