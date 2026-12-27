const VOWEL = 'аеёиоуыэюя';
const CONSONANT = 'бвгджзклмнпрстфхцчшщ';
const SIGN = 'йьъ';
const RULES = [
  `([${SIGN}])([${VOWEL}${CONSONANT}${SIGN}]{2})`,
  `([${VOWEL}])([${VOWEL}][${VOWEL}${CONSONANT}${SIGN}])`,
  `([${VOWEL}][${CONSONANT}])([${CONSONANT}][${VOWEL}])`,
  `([${CONSONANT}][${VOWEL}])([${CONSONANT}][${VOWEL}])`,
  `([${VOWEL}][${CONSONANT}])([${CONSONANT}]{2}[${VOWEL}])`,
  `([${VOWEL}][${CONSONANT}]{2})([${CONSONANT}]{2}[${VOWEL}])`,
].map((rule) => new RegExp(rule, 'gi'));

/**
 * Marks where a long Russian word may break, with soft hyphens: they stay
 * invisible until a narrow card needs one. Latin text and short words are
 * returned unchanged.
 */
export function softHyphens(text) {
  return String(text).replace(/[а-яё]{9,}/gi, (word) => RULES
    // Twice: neighbouring syllables share letters, so one pass skips some.
    .reduce((out, rule) => out.replace(rule, '$1\u00AD$2').replace(rule, '$1\u00AD$2'), word)
    // Never leave one or two letters alone on a line.
    .replace(/^(.{1,2})\u00AD/, '$1')
    .replace(/\u00AD(.{1,2})$/, '$1'));
}
