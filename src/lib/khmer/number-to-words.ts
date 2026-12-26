/**
 * Khmer Number-to-Words Normalizer Engine
 * Converts Arabic and Khmer numeral digits into natural spoken Khmer words.
 * Handles single digits, tens, hundreds, thousands, ម៉ឺន (10k), សែន (100k), លាន (millions),
 * decimals, negatives, ordinals, and compound numbers.
 */

export const KHMER_DIGITS_MAP: Record<string, string> = {
  '០': '0',
  '១': '1',
  '២': '2',
  '៣': '3',
  '៤': '4',
  '៥': '5',
  '៦': '6',
  '៧': '7',
  '៨': '8',
  '៩': '9',
};

export const DIGIT_WORDS: Record<number, string> = {
  0: 'សូន្យ',
  1: 'មួយ',
  2: 'ពីរ',
  3: 'បី',
  4: 'បួន',
  5: 'ប្រាំ',
  6: 'ប្រាំមួយ',
  7: 'ប្រាំពីរ',
  8: 'ប្រាំបី',
  9: 'ប្រាំបួន',
};

export const TENS_WORDS: Record<number, string> = {
  10: 'ដប់',
  20: 'ម្ភៃ',
  30: 'សាមសិប',
  40: 'សែសិប',
  50: 'ហាសិប',
  60: 'ហុកសិប',
  70: 'ចិតសិប',
  80: 'ប៉ែតសិប',
  90: 'កៅសិប',
};

export const SCALE_WORDS: { scale: number; word: string }[] = [
  { scale: 10_000_000, word: 'កោដិ' },
  { scale: 1_000_000, word: 'លាន' },
  { scale: 100_000, word: 'សែន' },
  { scale: 10_000, word: 'ម៉ឺន' },
  { scale: 1_000, word: 'ពាន់' },
  { scale: 100, word: 'រយ' },
];

/**
 * Converts Khmer digits ('០'-'៩') to standard Arabic digits ('0'-'9').
 */
export function khmerToArabicDigits(text: string): string {
  return text.replace(/[០-៩]/g, (char) => KHMER_DIGITS_MAP[char] || char);
}

/**
 * Converts integers up to 99 into spoken Khmer text.
 */
function convertUnder100(num: number): string {
  if (num === 0) return '';
  if (num < 10) return DIGIT_WORDS[num];
  
  const tens = Math.floor(num / 10) * 10;
  const rem = num % 10;
  const tensText = TENS_WORDS[tens] || '';
  
  if (rem === 0) return tensText;
  return `${tensText}${DIGIT_WORDS[rem]}`;
}

/**
 * Converts an integer into spoken Khmer words.
 */
export function integerToKhmerWords(num: number): string {
  if (num === 0) return DIGIT_WORDS[0];
  if (num < 0) return `ដក${integerToKhmerWords(Math.abs(num))}`;

  let remaining = num;
  const parts: string[] = [];

  for (const { scale, word } of SCALE_WORDS) {
    if (remaining >= scale) {
      const quotient = Math.floor(remaining / scale);
      remaining = remaining % scale;

      // In Khmer, for "100" we say "មួយរយ", for "1,000" we say "មួយពាន់"
      const prefix = integerToKhmerWords(quotient);
      parts.push(`${prefix}${word}`);
    }
  }

  if (remaining > 0) {
    const under100 = convertUnder100(remaining);
    if (under100) parts.push(under100);
  }

  return parts.join('');
}

/**
 * Converts any numeric string (e.g. "1,500", "១,៥០០", "-42.75") into spoken Khmer words.
 */
export function numberStringToKhmerWords(rawStr: string): string {
  // Strip commas and whitespace
  const cleanStr = khmerToArabicDigits(rawStr.replace(/,/g, '').trim());
  
  if (!cleanStr) return '';

  const isNegative = cleanStr.startsWith('-');
  const unsignedStr = isNegative ? cleanStr.substring(1) : cleanStr;

  const [intPart, decPart] = unsignedStr.split('.');
  const intVal = parseInt(intPart, 10);

  if (isNaN(intVal)) return rawStr;

  let result = integerToKhmerWords(intVal);

  if (decPart && decPart.length > 0) {
    const decWords = decPart
      .split('')
      .map((d) => DIGIT_WORDS[parseInt(d, 10)] || d)
      .join('');
    result = `${result}ចុច${decWords}`;
  }

  return isNegative ? `ដក${result}` : result;
}
