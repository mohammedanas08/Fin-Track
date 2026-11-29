/**
 * Formats numbers into the Indian Numbering System (Lakhs / Crores)
 * e.g. 150000 -> ₹ 1,50,000.00
 */
export const formatINR = (amount: number | string | null | undefined): string => {
  if (amount === null || amount === undefined || isNaN(Number(amount))) {
    return '₹ 0.00';
  }
  const numericAmount = Number(amount);
  const isNegative = numericAmount < 0;
  const absAmount = Math.abs(numericAmount);

  // Format with en-IN locale
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(absAmount);

  return isNegative ? `-${formatted}` : formatted;
};
