const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function below1000(n) {
  const parts = [];
  if (n >= 100) { parts.push(`${ones[Math.floor(n / 100)]} Hundred`); n %= 100; }
  if (n >= 20) { parts.push(tens[Math.floor(n / 10)] + (n % 10 ? ` ${ones[n % 10]}` : '')); }
  else if (n > 0) parts.push(ones[n]);
  return parts.join(' ');
}

// Indian numbering: Crore, Lakh, Thousand.
function integerToWords(n) {
  if (n === 0) return 'Zero';
  const units = [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand']];
  const parts = [];
  for (const [size, label] of units) {
    if (n >= size) { parts.push(`${below1000(Math.floor(n / size))} ${label}`); n %= size; }
  }
  if (n > 0) parts.push(below1000(n));
  return parts.join(' ');
}

// amountInWords(1234.5) -> "Rupees One Thousand Two Hundred Thirty Four and Fifty Paise Only"
function amountInWords(amount) {
  const paiseTotal = Math.round(Number(amount) * 100);
  const rupees = Math.floor(paiseTotal / 100);
  const paise = paiseTotal % 100;
  let text = `Rupees ${integerToWords(rupees)}`;
  if (paise) text += ` and ${integerToWords(paise)} Paise`;
  return `${text} Only`;
}

module.exports = { amountInWords, integerToWords };
