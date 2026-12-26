const NAIRA = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 });
const NUMBER = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 1 });

export const naira = (amount: number) => NAIRA.format(amount);
/** Amounts travel in kobo, as text because they are 64-bit numbers. */
export const fromKobo = (amountMinor: string) => naira(Number(amountMinor) / 100);
const SHORT = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: 1 });
/** ₦1.2M: for sums, where the last naira does not matter. */
export const shortFromKobo = (amountMinor: number) => SHORT.format(amountMinor / 100);
export const number = (n: number) => NUMBER.format(n);
