export interface ScriptHandlers {
  readonly load: () => void;
  readonly error: () => void;
}

export function createScriptLoader<Api>(
  insert: (handlers: ScriptHandlers) => () => void,
  read: () => Api | undefined,
  timeoutMs: number,
): () => Promise<Api | null> {
  let pending: Promise<Api | null> | null = null;
  return () => {
    const ready = read();
    if (ready !== undefined) {
      return Promise.resolve(ready);
    }
    pending ??= new Promise((resolve) => {
      const settle = () => {
        clearTimeout(timer);
        const api = read() ?? null;
        if (api === null) {
          pending = null;
          remove();
        }
        resolve(api);
      };
      const timer = setTimeout(settle, timeoutMs);
      const remove = insert({ load: settle, error: settle });
    });
    return pending;
  };
}
