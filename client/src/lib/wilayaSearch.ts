import type { Wilaya } from '../types/auth';

/**
 * تطبيع النص العربي واللاتيني لتسهيل البحث عن الولايات:
 * - تحويل الأرقام العربية الشرقية إلى أرقام قياسية (0-9)
 * - حذف التشكيل والتطويل (ـ)
 * - توحيد أشكال الألف (أ إ آ ٱ -> ا)
 * - توحيد التاء المربوطة (ة -> ه) والألف المقصورة (ى -> ي)
 * - إزالة علامات التشكيل اللاتينية (مثل é, ï, â) وتحويل الحروف إلى صغيرة
 * - حذف الفراغات الزائدة في البداية والنهاية وبين الكلمات
 */
export function normalizeArabicText(input: string): string {
  if (!input) return '';

  // 1. Convert Arabic-Indic and Extended Arabic-Indic digits to ASCII digits
  let normalized = input
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

  // 2. Remove Arabic diacritics (Tashkeel) and Tatweel
  normalized = normalized.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');

  // 3. Unify Arabic letters before NFD so Alef with Hamza/Madda does not re-decompose
  normalized = normalized
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627') // آ أ إ ٱ -> ا
    .replace(/\u0629/g, '\u0647') // ة -> ه
    .replace(/\u0649/g, '\u064A'); // ى -> ي

  // 4. Strip Latin combining diacritical marks (e.g. Béjaïa -> Bejaia)
  normalized = normalized
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC');

  // 5. Lowercase, collapse whitespace, and trim
  return normalized.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * تصفية وترتيب قائمة الولايات حسب نص البحث:
 * - الأرقام: الرمز المطابق تمامًا أولًا، ثم الرموز التي تبدأ بالرقم المدخل.
 * - النصوص: يطابق الاسم العربي المطبع والاسم اللاتيني المطبع أو الصيغة المركبة (الرمز - الاسم)،
 *   مع تقديم المطابقة التامة ثم البادئة ثم الاحتواء.
 */
export function filterAndSortWilayas(wilayas: Wilaya[], rawQuery: string): Wilaya[] {
  const query = normalizeArabicText(rawQuery);
  if (!query) {
    return wilayas;
  }

  // Numeric code search: exact match first, then startsWith
  if (/^\d+$/.test(query)) {
    const exactMatches: Wilaya[] = [];
    const prefixMatches: Wilaya[] = [];
    const numericTarget = Number(query);
    const hasLeadingZero = query.startsWith('0');

    for (const wilaya of wilayas) {
      const codeStr = String(wilaya.code);
      const paddedCode = codeStr.padStart(2, '0');

      if (wilaya.code === numericTarget) {
        exactMatches.push(wilaya);
      } else if (codeStr.startsWith(query) || (hasLeadingZero && paddedCode.startsWith(query))) {
        prefixMatches.push(wilaya);
      }
    }

    return [...exactMatches, ...prefixMatches];
  }

  const compactQuery = query.replace(/['\-]/g, '');
  const exactMatches: Wilaya[] = [];
  const startsWithMatches: Wilaya[] = [];
  const containsMatches: Wilaya[] = [];

  for (const wilaya of wilayas) {
    const ar = normalizeArabicText(wilaya.nameAr);
    const latin = normalizeArabicText(wilaya.name);
    const compactLatin = latin.replace(/['\-]/g, '');
    const codeWithName = `${wilaya.code} - ${ar}`;
    const codeSpaceName = `${wilaya.code} ${ar}`;

    if (ar === query || latin === query || compactLatin === compactQuery) {
      exactMatches.push(wilaya);
    } else if (
      ar.startsWith(query) ||
      latin.startsWith(query) ||
      compactLatin.startsWith(compactQuery)
    ) {
      startsWithMatches.push(wilaya);
    } else if (
      ar.includes(query) ||
      latin.includes(query) ||
      compactLatin.includes(compactQuery) ||
      codeWithName.includes(query) ||
      codeSpaceName.includes(query)
    ) {
      containsMatches.push(wilaya);
    }
  }

  return [...exactMatches, ...startsWithMatches, ...containsMatches];
}
