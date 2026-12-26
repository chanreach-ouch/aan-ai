/**
 * Khmer Syllable Segmenter & Zero-Width Space (ZWSP) Insertion Engine
 * Prevents model hallucination, looping, and dropped syllables by ensuring
 * clean phonetic boundaries for client-side ONNX models.
 */

// Khmer Unicode Ranges
const KHMER_CONSONANTS = '\u1780-\u17A2';
const KHMER_INDEPENDENT_VOWELS = '\u17A3-\u17B3';
const KHMER_DEPENDENT_VOWELS = '\u17B6-\u17C5';
const KHMER_DIACRITICS = '\u17C6-\u17D3';
const KHMER_COENG = '\u17D2'; // Subscript prefix sign (្)
const KHMER_PUNCTUATION = '\u17D4-\u17DA';
const KHMER_SIGNS = '\u17D7\u17DC\u17DD';
export const ZWSP = '\u200B';

/**
 * Regex defining a valid Khmer syllable structure:
 * Consonant (or Indep Vowel)
 *  + [Coeng + Sub-consonant]*
 *  + [Dependent Vowel]*
 *  + [Diacritics]*
 *  + [Final Consonant [+ Coeng + Consonant]* + Diacritics]*
 */
const KHMER_SYLLABLE_REGEX = new RegExp(
  `([${KHMER_CONSONANTS}${KHMER_INDEPENDENT_VOWELS}](?:${KHMER_COENG}[${KHMER_CONSONANTS}]|[${KHMER_DEPENDENT_VOWELS}]|[${KHMER_DIACRITICS}]|[${KHMER_SIGNS}])*)`,
  'g'
);

/**
 * Segment raw Khmer text into an array of syllables.
 */
export function segmentKhmerSyllables(text: string): string[] {
  if (!text) return [];

  // Replace existing ZWSP or excessive spaces first
  const clean = text.replace(/[\u200B\uFEFF]/g, '');
  const tokens: string[] = [];

  // Match Khmer syllables or non-Khmer words/punctuation
  const regex = new RegExp(
    `[${KHMER_CONSONANTS}${KHMER_INDEPENDENT_VOWELS}](?:${KHMER_COENG}[${KHMER_CONSONANTS}]|[${KHMER_DEPENDENT_VOWELS}]|[${KHMER_DIACRITICS}]|[${KHMER_SIGNS}])*|[a-zA-Z0-9]+|[${KHMER_PUNCTUATION}]|\\s+|[^\\s]`,
    'g'
  );

  let match: RegExpExecArray | null;
  while ((match = regex.exec(clean)) !== null) {
    if (match[0]) {
      tokens.push(match[0]);
    }
  }

  return tokens;
}

/**
 * Inserts Zero-Width Spaces (ZWSP) at syllable boundaries.
 * Useful for neural acoustic models that require segmented token streams.
 */
export function insertZWSP(text: string): string {
  const syllables = segmentKhmerSyllables(text);
  if (syllables.length === 0) return '';

  let result = '';
  for (let i = 0; i < syllables.length; i++) {
    const current = syllables[i];
    result += current;

    // Insert ZWSP between consecutive Khmer syllables
    if (i < syllables.length - 1) {
      const next = syllables[i + 1];
      const isCurrentKhmer = /[\u1780-\u17D3]/.test(current);
      const isNextKhmer = /[\u1780-\u17D3]/.test(next);

      // Only insert ZWSP between Khmer syllables if neither is space or punctuation
      if (
        isCurrentKhmer &&
        isNextKhmer &&
        !/\s/.test(current) &&
        !/\s/.test(next) &&
        !/[។៕៖ៗ]/.test(current) &&
        !/[។៕៖ៗ]/.test(next)
      ) {
        result += ZWSP;
      }
    }
  }

  return result;
}

/**
 * Tokenize Khmer text into numerical token IDs for the neural vocabulary.
 * Uses character & syllable hash mapping deterministically.
 */
export function tokenizeKhmerForModel(text: string, vocabSize: number = 4096): number[] {
  const syllables = segmentKhmerSyllables(text);
  const tokenIds: number[] = [1]; // Start of Sequence (BOS)

  for (const syl of syllables) {
    if (syl.trim() === '') {
      tokenIds.push(0); // Space token
      continue;
    }
    // FNV-1a deterministic hash
    let hash = 2166136261;
    for (let i = 0; i < syl.length; i++) {
      hash ^= syl.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const id = (Math.abs(hash) % (vocabSize - 10)) + 10;
    tokenIds.push(id);
  }

  tokenIds.push(2); // End of Sequence (EOS)
  return tokenIds;
}
