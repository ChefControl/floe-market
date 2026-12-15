// Expose live, plain trait fields to existing view and save code. No state is copied back at frame end.
export function project<T extends object, R extends object>(view: T, record: R): T & R {
  for (const key of Object.keys(record) as (keyof R)[]) {
    Object.defineProperty(view, key, {
      enumerable: true,
      configurable: true,
      get: () => record[key],
      set: (value: R[typeof key]) => {
        record[key] = value;
      },
    });
  }
  return view as T & R;
}
