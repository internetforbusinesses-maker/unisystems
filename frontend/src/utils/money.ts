const demoCurrency = new Intl.NumberFormat("en-ZA", {
  style: "currency",
  currency: "ZAR",
});

export function formatMoney(cents: number): string {
  return demoCurrency.format(cents / 100);
}
