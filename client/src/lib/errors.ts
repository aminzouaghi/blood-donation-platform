/**
 * قاموس ترجمة رسائل أخطاء الخادم إلى نصوص عربية واضحة وموثوقة
 * دون تغيير الخادم أو المساس بالمنطق الأصلي.
 */

const SERVER_CODE_MAP: Record<string, string> = {
  ORG_PENDING_VERIFICATION:
    'المؤسسة قيد التدقيق الإداري ولم يتم اعتمادها بعد. لا يمكن الوصول إلى هذا الإجراء قبل التوثيق.',
  ORG_SUSPENDED:
    'تم تعليق توثيق هذه المؤسسة. المخزون متاح للقراءة فقط ولا يمكن تعديله.',
  ORG_ARCHIVED:
    'تم رفض طلب مؤسستك أو أرشفتها. للاستفسار تواصل مع إدارة المنصة.',
  ACCOUNT_PENDING_DELETION:
    'هذا الحساب مجدول للحذف المؤقت ويمكن استعادته خلال 30 يوماً.',
  ACCOUNT_PERMANENTLY_DELETED:
    'تم حذف هذا الحساب نهائياً بعد انقضاء مهلة الـ 30 يوماً.',
  ACCOUNT_DELETED:
    'هذا الحساب قيد الحذف المؤقت. يمكنك استعادته عبر تسجيل الدخول خلال 30 يوماً.',
  INVALID_CURRENT_PASSWORD: 'كلمة المرور الحالية غير صحيحة.',
  SAME_PASSWORD: 'يجب أن تختلف كلمة المرور الجديدة عن كلمة المرور الحالية.',
  INSUFFICIENT_STOCK: 'الرصيد المتاح لا يكفي لتنفيذ هذه العملية',
  DUPLICATE_OPEN_REQUEST: 'يوجد طلب دم مفتوح حاليًا لهذه الفصيلة في مؤسستك.',
  REQUEST_NOT_OPEN: 'لم تعد حالة طلب الدم مفتوحة لتنفيذ هذا الإجراء.',
  REQUESTING_ORG_INELIGIBLE: 'المؤسسة الطالبة غير مؤهلة حاليًا لتلقي الاستجابات.',
  DONOR_NOT_AVAILABLE: 'حالتك الحالية غير جاهزة للتبرع. يرجى تفعيل الجاهزية أولًا.',
  DONOR_INTERVAL_NOT_ELAPSED: 'لم ينقضِ الفاصل الزمني المطلوب منذ آخر تبرع مسجل.',
  DONOR_BLOOD_TYPE_INCOMPATIBLE: 'فصيلة دمك المسجلة لا تتطابق مع متطلبات هذا الطلب.',
  DONOR_ROLE_REQUIRED: 'هذا الحساب غير مؤهل للاستجابة كمتبرع.',
  RESPONSE_NOT_ACCEPTED: 'لا يمكن كشف رقم الهاتف إلا عندما تكون استجابة المتبرع في حالة موافقة نشطة.',
  DONOR_UNAVAILABLE: 'المتبرع لم يعد متاحًا للتبرع حاليًا، لذا لا يمكن كشف رقم هاتفه.',
  DISCLOSURE_RATE_LIMIT_EXCEEDED:
    'تم تجاوز الحد المسموح به لطلبات كشف أرقام المتبرعين (20 طلبًا خلال 15 دقيقة). يرجى المحاولة لاحقًا.',
  CANNOT_RESPOND_OWN_REQUEST: 'لا يمكن للمؤسسة الاستجابة لطلب صادر عنها.',
  ORG_RESPONSE_ALREADY_RESERVED:
    'تم حجز هذا العرض بالفعل ولا يمكن تعديله أو سحبه حاليًا.',
  ORG_RESPONSE_ALREADY_CONFIRMED: 'تم تأكيد هذا العرض مسبقًا ولا يمكن تعديله.',
  ORG_RESPONSE_CLOSED: 'لم يعد هذا العرض قابلًا للتعديل.',
  ORG_RESPONSE_NOT_OFFERED: 'لا يمكن حجز هذا العرض لأن حالته لم تعد عرضًا نشطًا.',
  ORG_BLOOD_TYPE_INCOMPATIBLE: 'فصيلة الدم المختارة غير متوافقة مع متطلبات هذا الطلب.',
  REQUEST_UNITS_ALREADY_MET: 'اكتملت الوحدات المطلوبة لهذا الطلب بالفعل.',
  OFFER_EXCEEDS_REMAINING_UNITS: 'عدد الوحدات المعروضة يتجاوز الوحدات المتبقية المطلوبة.',
  INSUFFICIENT_NET_STOCK: 'الرصيد الصافي المتاح من هذه الفصيلة لا يكفي للكمية المطلوبة.',
  SUPPLIER_ORG_INELIGIBLE: 'المؤسسة العارضة غير مؤهلة حاليًا لحجز وحداتها.',
  RESERVATION_EXCEEDS_REQUEST_NEED:
    'لا يمكن إتمام الحجز لأن الكمية تتجاوز المتبقي القابل للحجز من الطلب.',
  ORG_RESPONSE_NOT_RESERVED: 'لا يمكن تأكيد الاستلام إلا لعرض محجوز حاليًا.',
  ORG_RESERVATION_EXPIRED: 'انتهت صلاحية هذا الحجز المؤقت ولم يعد بالإمكان تأكيده.',
  CONFIRM_EXCEEDS_REMAINING_UNITS:
    'الكمية المؤكدة تتجاوز الوحدات المتبقية المطلوبة لهذا الطلب.',
  DONATION_ALREADY_CONFIRMED: 'تم تأكيد تبرع هذا المتبرع لهذا الطلب مسبقًا.',
  REQUEST_NOT_FULFILLED:
    'لا يمكن إغلاق الطلب قبل اكتمال الوحدات المؤكدة؛ يمكنك إلغاء الطلب مع ذكر السبب.',
  OTP_INVALID: 'رمز التحقق المدخل غير صحيح. يرجى التأكد والمحاولة مجددًا.',
  OTP_INVALID_OR_EXPIRED: 'رمز التحقق غير صالح أو انتهت صلاحيته. يرجى طلب رمز جديد.',
  OTP_MAX_ATTEMPTS: 'تم تجاوز الحد الأقصى لمحاولات إدخال الرمز. يرجى طلب رمز تحقق جديد.',
  OTP_COOLDOWN: 'يرجى الانتظار قليلًا قبل طلب رمز تحقق جديد.',
  EMAIL_SERVICE_UNAVAILABLE: 'خدمة إرسال البريد الإلكتروني غير مهيأة حاليًا. يرجى التواصل مع الإدارة.',
  EMAIL_SEND_FAILED: 'تعذر إرسال رمز التحقق عبر البريد الإلكتروني. يرجى التحقق من إعدادات خادم البريد (SMTP) والمحاولة مجددًا.',
};

const SERVER_ERROR_MAP: Record<string, string> = {
  // 1. أخطاء التحقق ومخططات Zod
  'Validation failed': 'بيانات غير صحيحة، يرجى مراجعة الحقول المطلوبة.',
  'Latitude must be within Algerian territory': 'خط العرض يجب أن يكون ضمن النطاق الجغرافي للجزائر (بين 18 و 38).',
  'Latitude must be within Algerian territory (18-38)': 'خط العرض يجب أن يكون ضمن النطاق الجغرافي للجزائر (بين 18 و 38).',
  'Longitude must be within Algerian territory': 'خط الطول يجب أن يكون ضمن النطاق الجغرافي للجزائر (بين -9 و 12).',
  'Longitude must be within Algerian territory (-9 to 12)': 'خط الطول يجب أن يكون ضمن النطاق الجغرافي للجزائر (بين -9 و 12).',
  'Invalid email address': 'البريد الإلكتروني المدخل غير صالح.',
  'Invalid manager email address': 'البريد الإلكتروني لمدير المؤسسة غير صالح.',
  'Invalid staff email address': 'البريد الإلكتروني لعضو الطاقم الطبي غير صالح.',
  'Password must be at least 8 characters': 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.',
  'Password must be at least 6 characters': 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.',
  'Password must contain at least one letter': 'كلمة المرور يجب أن تحتوي على حرف واحد على الأقل.',
  'Password must contain at least one number': 'كلمة المرور يجب أن تحتوي على رقم واحد على الأقل.',
  'Invalid Algerian mobile number. Format: 05/06/07XXXXXXXX or +2135/6/7XXXXXXXX': 'رقم هاتف نقال جزائري غير صالح (مثال: 0550112233).',
  'Invalid Algerian mobile number': 'رقم هاتف نقال جزائري غير صالح (مثال: 0550112233).',
  'Invalid Algerian phone number. Format: 0XXXXXXXX or +213XXXXXXXX': 'رقم هاتف جزائري غير صالح (مثال: 031885000 أو 0550112233).',
  'Wilaya code must be between 1 and 58': 'رمز الولاية يجب أن يكون بين 1 و 58.',
  'Organization name must be at least 3 characters': 'اسم المؤسسة يجب أن يتكون من 3 أحرف على الأقل.',
  'Organization type must be HOSPITAL or CTS': 'نوع المنشأة يجب أن يكون مستشفى أو مركز حقن دم.',
  'Invalid blood type': 'فصيلة الدم المحددة غير صالحة.',
  'isVerified boolean is required': 'حقل حالة التوثيق مطلوب.',
  'Verification code must be 6 digits': 'رمز التحقق يجب أن يتكون من 6 أرقام.',
  'Verification code is invalid or has expired.': 'رمز التحقق غير صالح أو انتهت صلاحيته. يرجى طلب رمز جديد.',
  'Invalid verification code.': 'رمز التحقق المدخل غير صحيح.',
  'Too many invalid verification attempts. Please request a new code.': 'تم تجاوز الحد الأقصى لمحاولات التحقق. يرجى طلب رمز جديد.',
  'Email delivery service is not configured.': 'خدمة إرسال البريد الإلكتروني غير مهيأة حاليًا.',
  'Failed to send verification email via SMTP.': 'تعذر إرسال رمز التحقق عبر خادم البريد (SMTP). تأكد من صحة بيانات البريد وكلمة مرور التطبيق.',

  // 2. أخطاء المصادقة والحسابات
  'Invalid email or password.': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
  'This email is already registered.': 'هذا البريد الإلكتروني مسجل مسبقًا في المنصة.',
  'Authentication required.': 'جلسة الدخول منتهية أو يلزم تسجيل الدخول مجددًا.',
  'Authentication required. Missing Bearer token.': 'جلسة الدخول منتهية، يرجى تسجيل الدخول مجددًا.',
  'Invalid or expired token.': 'انتهت صلاحية جلسة الدخول، يرجى تسجيل الدخول مجددًا.',
  'User profile not found.': 'تعذر العثور على ملف المستخدم.',
  'Donor record not found.': 'تعذر العثور على سجل المتبرع في النظام.',

  // 3. أخطاء الصلاحيات والوصول (RBAC)
  'Forbidden: You do not have permission to access this resource.': 'ليس لديك الصلاحية للوصول إلى هذا الإجراء أو المورد.',
  'Access restricted to organization members.': 'الوصول مقتصر على مسؤولي وأطقم المؤسسات الصحية المعتمدة.',
  'Only donors can update their donor profile.': 'تعديل هذا الملف مقتصر على حسابات المتبرعين فقط.',
  'Only organization managers can add staff members.': 'إضافة الطاقم الطبي مقتصرة على مدير المؤسسة فقط.',
  'You are not authorized to view this organization’s staff.': 'غير مصرح لك بالاطلاع على طاقم هذه المؤسسة الصحية.',
  'You are not authorized to update this organization.': 'غير مصرح لك بتعديل بيانات هذه المؤسسة الصحية.',
  'User is not linked to any organization.': 'حسابك غير مرتبط بأي مؤسسة صحية معتمدة.',

  // 4. أخطاء المؤسسات والمخزون
  'Organization not found.': 'لم يتم العثور على المؤسسة الصحية المطلوبة.',
  'This organization is pending verification and is not publicly accessible.': 'هذه المؤسسة قيد التدقيق الإداري وليست معتمدة للعموم بعد.',

  // 5. حدود الطلبات والشبكة
  'Too many requests from this IP, please try again after 15 minutes': 'تم تجاوز الحد المسموح به من الطلبات، يرجى الانتظار 15 دقيقة ثم المحاولة مجددًا.',
  'Too many requests. Please try again later.': 'تم إرسال عدد كبير من الطلبات، يرجى الانتظار قليلًا ثم المحاولة مجددًا.',
  'Failed to fetch': 'تعذر الاتصال بالخادم، يرجى التحقق من اتصال الإنترنت.',
  'NetworkError when attempting to fetch resource.': 'تعذر الاتصال بالخادم، يرجى التحقق من اتصال الإنترنت.',
};

/**
 * دالة استخراج وترجمة رسالة الخطأ القادمة من الخادم أو الاستثناء
 * تبحث أولاً في التفاصيل (Zod Details) إن وجدت، ثم في الرسالة العامة،
 * وتعتمد على رسالة عربية احتياطية عامة عند عدم التطابق.
 */
export function toArabicError(
  error: unknown,
  fallbackMessage = 'حدث خطأ غير متوقع، يرجى إعادة المحاولة.'
): string {
  if (!error) return fallbackMessage;

  // 1. إذا كان الكائن يحتوي على تفاصيل Zod مصفوفة
  const errObj = error as any;
  if (Array.isArray(errObj?.details) && errObj.details.length > 0) {
    const firstDetail = errObj.details[0];
    const detailMsg = firstDetail?.message;
    if (typeof detailMsg === 'string') {
      if (SERVER_ERROR_MAP[detailMsg]) {
        return SERVER_ERROR_MAP[detailMsg];
      }
      if (/[\u0600-\u06FF]/.test(detailMsg)) {
        return detailMsg;
      }
    }
  }

  // 2. استخراج الرسالة النصية الأولية
  let rawMsg = '';
  if (typeof error === 'string') {
    rawMsg = error.trim();
  } else if (errObj?.error && typeof errObj.error === 'string') {
    rawMsg = errObj.error.trim();
  } else if (errObj?.message && typeof errObj.message === 'string') {
    rawMsg = errObj.message.trim();
  }

  if (!rawMsg) {
    if (typeof errObj?.code === 'string' && SERVER_CODE_MAP[errObj.code]) {
      return SERVER_CODE_MAP[errObj.code];
    }
    return fallbackMessage;
  }

  // 3. مطابقة مباشرة من القاموس
  if (SERVER_ERROR_MAP[rawMsg]) {
    return SERVER_ERROR_MAP[rawMsg];
  }

  // 4. مطابقة الأنماط الديناميكية (Regex Patterns)
  if (/Wilaya code \d+ is not valid in the system/i.test(rawMsg)) {
    return 'رمز الولاية غير معتمد في النظام حاليًا.';
  }

  // 5. إذا كانت الرسالة بالفعل باللغة العربية، نعيدها كما هي
  if (/[\u0600-\u06FF]/.test(rawMsg)) {
    return rawMsg;
  }

  // 6. مطابقة رموز الأخطاء القادمة من الخادم (إن كانت الرسالة غير عربية أو غائبة)
  if (typeof errObj?.code === 'string' && SERVER_CODE_MAP[errObj.code]) {
    return SERVER_CODE_MAP[errObj.code];
  }

  // 7. الاحتياطي العام
  return fallbackMessage;
}
