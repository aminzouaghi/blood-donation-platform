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
 * دالة مساعدة لتنسيق عدد وحدات الدم
 * (لا وحدات، وحدة واحدة، وحدتان، 3 إلى 10 وحدات، 11 فأكثر وحدة)
 */
export function formatUnits(n: number): string {
  return formatCount(n, {
    zero: 'لا وحدات',
    one: 'وحدة واحدة',
    two: 'وحدتان',
    few: 'وحدات',
    many: 'وحدة',
  });
}

/**
 * دالة مساعدة لتنسيق عدد الفصائل المسجّلة فعليًا في وصف بطاقة النقص الحرج
 */
export function formatRecordedBloodTypes(n: number): string {
  if (n <= 0) return 'لا فصائل مسجّلة بعد';
  if (n === 1) return 'من أصل فصيلة مسجّلة واحدة';
  if (n === 2) return 'من أصل فصيلتين مسجّلتين';
  if (n <= 10) return `من أصل ${n} فصائل مسجّلة`;
  return `من أصل ${n} فصيلة مسجّلة`;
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
 * دالة لتنسيق الزمن النسبي باللغة العربية الفصحى:
 * "الآن"، "منذ دقيقة"، "منذ دقيقتين"، "منذ n دقائق"، ... "منذ ساعة" ... "منذ يوم" ...
 */
export function formatRelativeTime(
  dateInput: string | Date,
  now: Date = new Date()
): string {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(date.getTime())) {
    return typeof dateInput === 'string' ? dateInput : '';
  }

  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 60_000) {
    return 'الآن';
  }

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) {
    if (minutes === 1) return 'منذ دقيقة';
    if (minutes === 2) return 'منذ دقيقتين';
    if (minutes <= 10) return `منذ ${minutes} دقائق`;
    return `منذ ${minutes} دقيقة`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    if (hours === 1) return 'منذ ساعة';
    if (hours === 2) return 'منذ ساعتين';
    if (hours <= 10) return `منذ ${hours} ساعات`;
    return `منذ ${hours} ساعة`;
  }

  const days = Math.floor(hours / 24);
  if (days === 1) return 'منذ يوم';
  if (days === 2) return 'منذ يومين';
  if (days <= 10) return `منذ ${days} أيام`;
  return `منذ ${days} يومًا`;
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

/**
 * دالة مساعدة لتنسيق عدد المتبرعين المتطابقين بالصيغة العربية الصحيحة
 */
export function formatDonorsCount(n: number): string {
  return formatCount(n, {
    zero: 'لا يوجد متبرعون',
    one: 'متبرع واحد',
    two: 'متبرعان',
    few: 'متبرعين',
    many: 'متبرعًا',
  });
}

/**
 * دالة مساعدة لتنسيق عبارة عدد المتبرعين المسبوقة بحرف الجر (لـ ...) مع تطابق الضمير
 */
export function formatAlertedDonorsTarget(n: number): string {
  if (n <= 0) return 'لأي متبرع';
  if (n === 1) return 'لمتبرع متطابق واحد داخل حسابه';
  if (n === 2) return 'لمتبرعَين متطابقَين داخل حسابيهما';
  if (n >= 3 && n <= 10) return `لـ ${n} متبرعين متطابقين داخل حساباتهم`;
  return `لـ ${n} متبرعًا متطابقًا داخل حساباتهم`;
}

/**
 * دالة مساعدة لتنسيق عدد المؤسسات المتطابقة بالصيغة العربية الصحيحة
 */
export function formatOrgsCount(n: number): string {
  return formatCount(n, {
    zero: 'لا توجد مؤسسات',
    one: 'مؤسسة واحدة',
    two: 'مؤسستان',
    few: 'مؤسسات',
    many: 'مؤسسة',
  });
}

/**
 * دالة مساعدة لتنسيق عبارة عدد المؤسسات المسبوقة بحرف الجر (لـ ...)
 */
export function formatAlertedOrgsTarget(n: number): string {
  if (n <= 0) return 'لأي مؤسسة';
  if (n === 1) return 'لمؤسسة متطابقة واحدة';
  if (n === 2) return 'لمؤسستين متطابقتين';
  if (n >= 3 && n <= 10) return `لـ ${n} مؤسسات متطابقة`;
  return `لـ ${n} مؤسسة متطابقة`;
}

/**
 * دالة لتنسيق التاريخ والوقت كاملين باللغة العربية (لعرض التلميح title)
 */
export function formatDateTime(dateString: string): string {
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat('ar-DZ', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return dateString;
  }
}
