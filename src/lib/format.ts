/** Signed number with an explicit "+" and no "-0". */
export function signed(v: number, digits = 0): string {
  const r = Number(v.toFixed(digits));
  if (r === 0) return (0).toFixed(digits);
  return `${r > 0 ? "+" : "−"}${Math.abs(r).toFixed(digits)}`;
}

export function signedCents(v: number): string {
  return `${signed(v)}¢`;
}
