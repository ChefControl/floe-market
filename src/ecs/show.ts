export const scoring = (cuts = 5, STIR_S = 5) => [
  (got: number[]) => Math.round((got.slice(0, cuts).reduce((a, x) => a + Math.max(0, x), 0) / cuts) * 3),
  (got: number[]) => (got.length ? Math.round((got.reduce((a, x) => a + x, 0) / got.length) * 3) : 0),
  (got: number[]) => Math.round(got.reduce((a, x) => a + x, 0)),
  (got: number[]) => {
    const f = (got[1] ?? 0) / STIR_S;
    return f >= 0.75 ? 3 : f >= 0.5 ? 2 : f >= 0.25 ? 1 : 0;
  },
];
