export interface CountForms {
  zero: string;
  one: string;
  two: string;
  few: string; // 3 - 10
  many: string; // 11+
}

/**
 * دالة عامة لتطبيق قواعد العدد والمعدود في اللغة العربية بدقة:
 * - 0: صيغة النفي أو الانعدام (مثل: "لا يوجد أعضاء")
 * - 1: المفرد (مثل: "عضو واحد")
 * - 2: المثنى (مثل: "عضوان")
 * - 3 إلى 10: جمع قلة مع الرقم (مثل: "3 أعضاء")
 * - 11 فأكثر: تمييز مفرد منصوب مع الرقم (مثل: "11 عضوًا")
 */
export function formatCount(n: number, forms: CountForms): string {
  if (n <= 0) return forms.zero;
  if (n === 1) return forms.one;
  if (n === 2) return forms.two;
  if (n >= 3 && n <= 10) return `${n} ${forms.few}`;
  return `${n} ${forms.many}`;
}

/**
 * دالة مساعدة لتنسيق عدد حسابات المؤسسة
 * (حساب واحد، حسابان، 3 إلى 10 حسابات، 11 حسابًا)
 */
export function formatAccountCount(n: number): string {
  return formatCount(n, {
    zero: 'لا توجد حسابات',
    one: 'حساب واحد',
    two: 'حسابان',
    few: 'حسابات',
    many: 'حسابًا',
  });
}

/**
 * دالة مساعدة لتنسيق عدد الطاقم الطبي
 */
export function formatStaffCount(n: number): string {
  return formatCount(n, {
    zero: 'لا يوجد أعضاء',
    one: 'عضو واحد',
    two: 'عضوان',
    few: 'أعضاء',
    many: 'عضوًا',
  });
}

/**
 * دالة مساعدة لتطبيق قواعد العدد والمعدود بدقة في اللغة العربية لكل ذكر للأيام:
 * 0: "أقل من يوم"
 * 1: "يوم واحد"
 * 2: "يومان"
 * 3-10: "n أيام"
 * 11+: "n يومًا"
 */
export function formatDays(n: number): string {
  if (n <= 0) return 'أقل من يوم';
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومان';
  if (n >= 3 && n <= 10) return `${n} أيام`;
  return `${n} يومًا`;
}

/**
 * دالة لتنسيق التواريخ باللغة العربية (Algeria locale)
 */
export function formatDate(dateString: string): string {
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat('ar-DZ', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    return dateString;
  }
}
