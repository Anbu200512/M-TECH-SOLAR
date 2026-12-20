export const round2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

export const money = (n) => round2(n).toFixed(2);

export const toNumber = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export const escapeRegex = (s = '') => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const amountToWords = (num) => {
  const n = Math.floor(Math.abs(Number(num || 0)));
  if (n === 0) return 'Zero Rupees Only';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const inWords = (x) => {
    if (x < 20) return a[x];
    if (x < 100) return `${b[Math.floor(x / 10)]}${x % 10 ? ' ' + a[x % 10] : ''}`;
    if (x < 1000) return `${a[Math.floor(x / 100)]} Hundred${x % 100 ? ' ' + inWords(x % 100) : ''}`;
    return '';
  };
  let words = '';
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = n % 1000;
  if (crore) words += inWords(crore) + ' Crore ';
  if (lakh) words += inWords(lakh) + ' Lakh ';
  if (thousand) words += inWords(thousand) + ' Thousand ';
  if (hundred) words += inWords(hundred) + ' ';
  const paise = Math.round((Math.abs(Number(num || 0)) - n) * 100);
  let result = words.trim() + ' Rupees';
  if (paise > 0) result += ` and ${inWords(paise)} Paise`;
  return result + ' Only';
};
