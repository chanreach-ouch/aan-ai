import { applyRegexRules } from './regex-rules';
import { insertZWSP, segmentKhmerSyllables, tokenizeKhmerForModel } from './segmenter';
import { transliterateBilingualText } from './english-to-khmer';

export interface NormalizationResult {
  original: string;
  normalized: string;
  segmentedWithZWSP: string;
  syllables: string[];
  tokenIds: number[];
}

export const KHMER_ABBREVIATIONS: Record<string, string> = {
  'ស.រ.អា': 'សហរដ្ឋអាមេរិក',
  'ស.ជ': 'សញ្ញាបត្រ',
  'គ.ជ.ប': 'គណៈកម្មាធិការជាតិរៀបចំការបោះឆ្នោត',
  'អ.ស.ប': 'អង្គការសហប្រជាជាតិ',
  'គ.ម': 'គីឡូម៉ែត្រ',
  'ទូរ': 'ទូរស័ព្ទ',
  'ល.ខ': 'លក្ខខណ្ឌ',
  'ស.ស.យ.ក': 'សហភាពសហព័ន្ធយុវជនកម្ពុជា',
  'ក.ប': 'ក្រសួងព័ត៌មាន',
  'រ.ដ': 'រាជធានី',
  'ខ.ត': 'ខេត្ត',
};

/**
 * Normalizes raw Khmer text through the complete deterministic pipeline.
 */
export function normalizeKhmerText(rawText: string): NormalizationResult {
  if (!rawText || !rawText.trim()) {
    return {
      original: rawText,
      normalized: '',
      segmentedWithZWSP: '',
      syllables: [],
      tokenIds: [],
    };
  }

  let text = rawText;

  // 1. Expand known Khmer abbreviations
  for (const [abbr, full] of Object.entries(KHMER_ABBREVIATIONS)) {
    const escaped = abbr.replace(/\./g, '\\.');
    const regex = new RegExp(`(?<![\\u1780-\\u17D3])${escaped}(?![\\u1780-\\u17D3])`, 'g');
    text = text.replace(regex, full);
  }

  // 2. Apply regex transformations (dates, currencies, units, percentages, numbers)
  text = applyRegexRules(text);

  // 3. Transliterate English words and bilingual loanwords into spoken Khmer phonetics
  text = transliterateBilingualText(text);

  // 4. Normalize Khmer punctuation & clean spaces
  text = text
    .replace(/\s+/g, ' ')
    .replace(/\s+([។៕៖ៗ])/g, '$1')
    .trim();

  // 4. Generate ZWSP segmented text & syllable tokens
  const segmentedWithZWSP = insertZWSP(text);
  const syllables = segmentKhmerSyllables(text);
  const tokenIds = tokenizeKhmerForModel(text);

  return {
    original: rawText,
    normalized: text,
    segmentedWithZWSP,
    syllables,
    tokenIds,
  };
}
