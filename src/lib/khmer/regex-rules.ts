import { khmerToArabicDigits, numberStringToKhmerWords } from './number-to-words';

export interface ReplacementRule {
  name: string;
  pattern: RegExp;
  replace: (match: string, ...args: any[]) => string;
}

const MONTHS: Record<number, string> = {
  1: 'មករា',
  2: 'កុម្ភៈ',
  3: 'មីនា',
  4: 'មេសា',
  5: 'ឧសភា',
  6: 'មិថុនា',
  7: 'កក្កដា',
  8: 'សីហា',
  9: 'កញ្ញា',
  10: 'តុលា',
  11: 'វិច្ឆិកា',
  12: 'ធ្នូ',
};

export const KHMER_RULES: ReplacementRule[] = [
  // 1. Ordinals: e.g. ទី១, ទី 1, ទី10
  {
    name: 'ordinals',
    pattern: /ទី\s*([០-៩0-9]+)/g,
    replace: (_match, numStr: string) => {
      const words = numberStringToKhmerWords(numStr);
      return `ទី${words}`;
    },
  },

  // 2. Dates: DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  {
    name: 'date_slash',
    pattern: /\b([០-៩0-9]{1,2})[\/\-\.]([០-៩0-9]{1,2})[\/\-\.]([០-៩0-9]{4})\b/g,
    replace: (_match, dayStr: string, monthStr: string, yearStr: string) => {
      const day = parseInt(khmerToArabicDigits(dayStr), 10);
      const month = parseInt(khmerToArabicDigits(monthStr), 10);
      const year = parseInt(khmerToArabicDigits(yearStr), 10);

      const dayWords = numberStringToKhmerWords(day.toString());
      const monthWord = MONTHS[month] || numberStringToKhmerWords(month.toString());
      const yearWords = numberStringToKhmerWords(year.toString());

      return `ថ្ងៃទី${dayWords} ខែ${monthWord} ឆ្នាំ${yearWords}`;
    },
  },

  // 3. Time: HH:MM or HH:MM:SS
  {
    name: 'time_colon',
    pattern: /\b([០-៩0-9]{1,2}):([០-៩0-9]{2})(?::([០-៩0-9]{2}))?\b/g,
    replace: (_match, hoursStr: string, minsStr: string, secsStr?: string) => {
      const hours = numberStringToKhmerWords(hoursStr);
      const mins = numberStringToKhmerWords(minsStr);
      let res = `ម៉ោង${hours} ${mins}នាទី`;
      if (secsStr) {
        const secs = numberStringToKhmerWords(secsStr);
        res += ` ${secs}វិនាទី`;
      }
      return res;
    },
  },

  // 4. Currencies with prefix: $1,500, ៛5,000, €50
  {
    name: 'currency_prefix',
    pattern: /([\$៛€£¥฿])\s*([០-៩0-9]+(?:,[០-៩0-9]{3})*(?:\.[០-៩0-9]+)?)/g,
    replace: (_match, symbol: string, amount: string) => {
      const words = numberStringToKhmerWords(amount);
      const unitMap: Record<string, string> = {
        $: 'ដុល្លារ',
        '៛': 'រៀល',
        '€': 'អឺរ៉ូ',
        '£': 'ផោន',
        '¥': 'យ៉េន',
        '฿': 'បាត',
      };
      const unit = unitMap[symbol] || symbol;
      return `${words}${unit}`;
    },
  },

  // 5. Currencies with suffix: 1,500$, 5000៛, 50 USD, 1000 KHR
  {
    name: 'currency_suffix',
    pattern: /([០-៩0-9]+(?:,[០-៩0-9]{3})*(?:\.[០-៩0-9]+)?)\s*([\$៛€£¥฿]|USD|KHR|EUR)/gi,
    replace: (_match, amount: string, symbol: string) => {
      const words = numberStringToKhmerWords(amount);
      const upper = symbol.toUpperCase();
      const unitMap: Record<string, string> = {
        $: 'ដុល្លារ',
        USD: 'ដុល្លារ',
        '៛': 'រៀល',
        KHR: 'រៀល',
        '€': 'អឺរ៉ូ',
        EUR: 'អឺរ៉ូ',
        '£': 'ផោន',
        '¥': 'យ៉េន',
        '฿': 'បាត',
      };
      const unit = unitMap[upper] || unitMap[symbol] || symbol;
      return `${words}${unit}`;
    },
  },

  // 6. Percentages: 15%, ១៥%
  {
    name: 'percentages',
    pattern: /([០-៩0-9]+(?:\.[០-៩0-9]+)?)\s*%/g,
    replace: (_match, numStr: string) => {
      const words = numberStringToKhmerWords(numStr);
      return `${words}ភាគរយ`;
    },
  },

  // 7. Measurement Units: 10km, 5kg, 100m, 250ml
  {
    name: 'units',
    pattern: /([០-៩0-9]+(?:\.[០-៩0-9]+)?)\s*(km|kg|cm|mm|ml|g|m|l)\b/gi,
    replace: (_match, numStr: string, unitStr: string) => {
      const words = numberStringToKhmerWords(numStr);
      const unitMap: Record<string, string> = {
        km: 'គីឡូម៉ែត្រ',
        kg: 'គីឡូក្រាម',
        cm: 'សង់ទីម៉ែត្រ',
        mm: 'មីលីម៉ែត្រ',
        ml: 'មីលីលីត្រ',
        g: 'ក្រាម',
        m: 'ម៉ែត្រ',
        l: 'លីត្រ',
      };
      const unit = unitMap[unitStr.toLowerCase()] || unitStr;
      return `${words}${unit}`;
    },
  },

  // 8. General standalone numbers: "1,500" or "៤៥"
  {
    name: 'standalone_numbers',
    pattern: /([០-៩0-9]+(?:,[០-៩0-9]{3})*(?:\.[០-៩0-9]+)?)/g,
    replace: (_match, numStr: string) => {
      return numberStringToKhmerWords(numStr);
    },
  },
];

/**
 * Apply all normalization regex rules sequentially to raw Khmer text.
 */
export function applyRegexRules(text: string): string {
  let normalized = text;
  for (const rule of KHMER_RULES) {
    normalized = normalized.replace(rule.pattern, rule.replace);
  }
  return normalized;
}
