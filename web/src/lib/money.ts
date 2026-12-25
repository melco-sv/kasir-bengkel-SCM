/** Hitungan uang dalam sen bulat, supaya sama persis dengan hitungan server. */
export function toCents(value: string | number) {
  return Math.round(Number(value) * 100);
}

export function fromCents(value: number) {
  return (value / 100).toFixed(2);
}

export function totals(subtotal: number, discount: string, taxPercentage: string) {
  const reduction = Math.min(toCents(discount || 0), subtotal);
  const taxed = subtotal - reduction;
  // Persen disimpan dua angka di belakang koma; 0,5 sen dibulatkan ke atas.
  const tax = Math.floor((taxed * toCents(taxPercentage || 0) + 5000) / 10000);
  return { subtotal, discount: reduction, tax, total: taxed + tax };
}
