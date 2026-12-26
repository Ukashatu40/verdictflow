const NAIRA = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 });
const NUMBER = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 1 });

export const naira = (amount: number) => NAIRA.format(amount);
/** Amounts travel in kobo, as text because they are 64-bit numbers. */
export const fromKobo = (amountMinor: string) => naira(Number(amountMinor) / 100);
export const number = (n: number) => NUMBER.format(n);
