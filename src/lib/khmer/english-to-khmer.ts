/**
 * English-to-Khmer Phonetic Transliteration Engine (G2P)
 * Enables pure Khmer TTS models to pronounce English words and bilingual text smoothly.
 */

// 1. Common English words, technology terms, abbreviations, and loanwords
export const COMMON_ENGLISH_TO_KHMER: Record<string, string> = {
  // AI & Tech terms
  ai: 'អេអាយ',
  api: 'អេភីអាយ',
  app: 'អែប',
  apps: 'អែបស៍',
  bot: 'បត',
  chat: 'ឆាត',
  gpt: 'ជីភីធី',
  cpu: 'ស៊ីភីយូ',
  gpu: 'ជីភីយូ',
  ram: 'រ៉ែម',
  pc: 'ភីស៊ី',
  ui: 'យូអាយ',
  ux: 'យូអេច',
  it: 'អាយធី',
  id: 'អាយឌី',
  ip: 'អាយភី',
  url: 'យូអរអែល',
  web: 'វ៉ិប',
  website: 'វ៉ិបសាយ',
  wifi: 'វ៉ាយហ្វាយ',
  online: 'អនឡាញ',
  offline: 'អហ្វឡាញ',
  data: 'ដេតា',
  digital: 'ឌីជីថល',
  smart: 'ស្មាត',
  smartphone: 'ស្មាតហ្វូន',
  phone: 'ហ្វូន',
  computer: 'កុំព្យូទ័រ',
  laptop: 'ឡេបថប',
  internet: 'អ៊ីនធឺណិត',
  network: 'ណេតវើក',
  system: 'ស៊ីស្តឹម',
  software: 'សូហ្វវែរ',
  hardware: 'ហាដវែរ',
  technology: 'ថេកណូឡូជី',
  code: 'កូដ',
  coding: 'កូដឌីង',
  developer: 'ដេវើឡុបភ័រ',
  program: 'ប្រូក្រាម',
  server: 'សឺវើ',
  cloud: 'ខ្លោដ',
  link: 'លីង',
  file: 'ហ្វាល',
  pdf: 'ភីឌីអេហ្វ',
  doc: 'ដក',
  video: 'វីដេអូ',
  audio: 'អូឌីយ៉ូ',
  camera: 'កាមេរ៉ា',
  photo: 'ហ្វូតូ',
  image: 'អ៊ីមេជ',
  live: 'ឡាយ',
  stream: 'ស្ទ្រីម',
  studio: 'ស្ទូឌីយោ',
  voice: 'វ៉យស៍',
  sound: 'សោន',
  music: 'ម្ញូស៊ីក',
  game: 'ហ្គេម',
  gamer: 'ហ្គេមមើ',

  // Major Brands & Platforms
  aan: 'អាន',
  google: 'ហ្គូហ្គល',
  youtube: 'យូធូប',
  facebook: 'ហ្វេសប៊ុក',
  fb: 'អេហ្វប៊ី',
  tiktok: 'ធីកតុក',
  telegram: 'តេឡេក្រាម',
  instagram: 'អុីនស្តាក្រាម',
  twitter: 'ធ្វីតធ័រ',
  meta: 'មេតា',
  apple: 'អ៊ែបផល',
  microsoft: 'ម៉ៃក្រូសូហ្វ',
  amazon: 'អាម៉ាហ្សូន',
  netflix: 'ណេតហ្វ្លិក',
  chrome: 'ក្រូម',
  brave: 'ប្រេវ',
  android: 'អានដ្រយ',
  ios: 'អាយអូអេស',
  windows: 'វីនដូ',
  mac: 'ម៉ាក់',
  uber: 'អ៊ូប៊ើរ',
  grab: 'ក្រេប',

  // Common Conversational & Greetings
  hi: 'ហាយ',
  hello: 'ហេឡូ',
  hey: 'ហេ',
  ok: 'អូខេ',
  okay: 'អូខេ',
  yes: 'យេស',
  no: 'ណូ',
  bye: 'បាយ',
  goodbye: 'ហ្គូដបាយ',
  thanks: 'ថែងស៍',
  thank: 'ថែង',
  you: 'យូ',
  welcome: 'វែលខាំ',
  please: 'ភ្លីស',
  sorry: 'សូរី',
  wow: 'វ៉ាវ',
  cool: 'ឃូល',
  nice: 'ណាយស៍',
  good: 'ហ្គូដ',
  great: 'ហ្គ្រេត',
  super: 'ស៊ូភើ',
  love: 'ឡូវ',
  like: 'ឡាយក៍',
  share: 'ស៊ែរ',
  subscribe: 'សាប់ស្ក្រាយ',
  follow: 'ហ្វូឡូ',
  comment: 'ខមមិន',
  post: 'ផុស',
  page: 'ផេក',
  group: 'គ្រុប',
  team: 'ធីម',
  fan: 'ហ្វេន',
  boss: 'បូស',
  job: 'ចប',
  work: 'វើក',
  free: 'ហ្វ្រី',
  pro: 'ប្រូ',
  vip: 'វីអាយភី',
  top: 'ថប',
  best: 'បេស',
  new: 'ញូ',
  hot: 'ហត',
  fast: 'ហ្វាស',
  slow: 'ស្លូ',
  easy: 'អ៊ីស៊ី',
  hard: 'ហាដ',
  start: 'ស្តាត',
  stop: 'ស្តុប',
  play: 'ផ្លេយ',
  click: 'ឃ្លីក',
  check: 'ឆែក',
  test: 'តេស្ត',
  money: 'ម៉ានី',
  dollar: 'ដុល្លារ',
  riel: 'រៀល',
  market: 'ម៉ាកេត',
  shop: 'សប',
  coffee: 'កាហ្វេ',
  tea: 'ធី',
  hotel: 'សណ្ឋាគារ',
  club: 'ក្លឹប',
  bar: 'បារ',
  party: 'ផាធី',
  car: 'ឡាន',
  taxi: 'តាក់ស៊ី',
  bus: 'បាស',
  bank: 'បែង',
  card: 'កាត',
  pass: 'ផាស',
  password: 'ផាសវើដ',
  login: 'ឡុកអ៊ីន',
  logout: 'ឡុកអោត',
  account: 'អាខោន',
  email: 'អ៊ីមែល',
  mail: 'មែល',
  sms: 'អេសអឹមអេស',
  call: 'ខល',
  message: 'មេសសេច',
  news: 'ញូស៍',
  story: 'ស្តូរី',
  world: 'វើល',
  cambodia: 'កម្ពុជា',
  khmer: 'ខ្មែរ',
  english: 'អង់គ្លេស',
};

// 2. English Alphabet Letter-by-Letter Pronunciation in Khmer
export const ENGLISH_LETTERS: Record<string, string> = {
  a: 'អេ',
  b: 'ប៊ី',
  c: 'ស៊ី',
  d: 'ឌី',
  e: 'អ៊ី',
  f: 'អេហ្វ',
  g: 'ជី',
  h: 'អេច',
  i: 'អាយ',
  j: 'ជេ',
  k: 'ខេ',
  l: 'អែល',
  m: 'អឹម',
  n: 'អិន',
  o: 'អូ',
  p: 'ភី',
  q: 'ឃ្យូ',
  r: 'អ័រ',
  s: 'អេស',
  t: 'ធី',
  u: 'យូ',
  v: 'វី',
  w: 'ដាប់បលយូ',
  x: 'អេចស៍',
  y: 'វ៉ាយ',
  z: 'ហ្សិត',
};

// 3. Rule-based phonetic consonant and vowel sound mappings
const CONSONANT_CLUSTERS: [RegExp, string][] = [
  [/^ch/i, 'ឆ'],
  [/^sh/i, 'ស'],
  [/^th/i, 'ថ'],
  [/^ph/i, 'ហ្វ'],
  [/^kh/i, 'ខ'],
  [/^gh/i, 'ហ្គ'],
  [/^wh/i, 'វ'],
  [/^qu/i, 'ខ្វ'],
  [/^ck/i, 'ក'],
  [/^ng/i, 'ង'],
  [/^b/i, 'ប'],
  [/^c/i, 'ខ'],
  [/^d/i, 'ដ'],
  [/^f/i, 'ហ្វ'],
  [/^g/i, 'ហ្គ'],
  [/^h/i, 'ហ'],
  [/^j/i, 'ច'],
  [/^k/i, 'ខ'],
  [/^l/i, 'ល'],
  [/^m/i, 'ម'],
  [/^n/i, 'ន'],
  [/^p/i, 'ផ'],
  [/^r/i, 'រ'],
  [/^s/i, 'ស'],
  [/^t/i, 'ត'],
  [/^v/i, 'វ'],
  [/^w/i, 'វ'],
  [/^y/i, 'យ'],
  [/^z/i, 'ស'],
];

/**
 * Transliterates an arbitrary English word phonetically into Khmer syllables
 */
export function transliterateEnglishWordToKhmer(word: string): string {
  const clean = word.toLowerCase().trim();
  if (!clean) return '';

  // 1. Direct dictionary match
  if (COMMON_ENGLISH_TO_KHMER[clean]) {
    return COMMON_ENGLISH_TO_KHMER[clean];
  }

  // 2. Acronyms (e.g. "USA", "KHM", "VIP", "BBC")
  if (word.length <= 4 && word === word.toUpperCase() && /^[A-Z]+$/.test(word)) {
    return word
      .toLowerCase()
      .split('')
      .map((c) => ENGLISH_LETTERS[c] || c)
      .join(' ');
  }

  // 3. Simple phonetic approximation for general words
  let rem = clean;
  let out = '';

  while (rem.length > 0) {
    // Check known consonant clusters
    let matched = false;
    for (const [pattern, khmerChar] of CONSONANT_CLUSTERS) {
      if (pattern.test(rem)) {
        out += khmerChar;
        rem = rem.replace(pattern, '');
        matched = true;
        break;
      }
    }

    if (matched) continue;

    // Check vowels
    const ch = rem[0];
    if (ch === 'a') out += 'ា';
    else if (ch === 'e') out += 'េ';
    else if (ch === 'i') out += 'ី';
    else if (ch === 'o') out += 'ូ';
    else if (ch === 'u') out += 'ុ';
    else if (ENGLISH_LETTERS[ch]) {
      out += ENGLISH_LETTERS[ch];
    } else {
      out += ch;
    }
    rem = rem.slice(1);
  }

  return out || word;
}

/**
 * Scans mixed Khmer + English text and transliterates all English words
 * into spoken Khmer phonetic equivalents.
 */
export function transliterateBilingualText(text: string): string {
  if (!text) return '';

  // Match English words / acronyms (consecutive ASCII letters)
  return text.replace(/[a-zA-Z]+/g, (match) => {
    return transliterateEnglishWordToKhmer(match);
  });
}

