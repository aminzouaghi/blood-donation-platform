import type { FC } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Cookie, FileText, ShieldCheck } from 'lucide-react';
import { Card } from '../components/ui';

export type LegalDocType = 'privacy' | 'terms' | 'cookies';

interface LegalSection {
  title: string;
  body: string[];
}

interface LegalDocConfig {
  title: string;
  subtitle: string;
  updatedAt: string;
  icon: typeof ShieldCheck;
  sections: LegalSection[];
}

const LEGAL_DOCS: Record<LegalDocType, LegalDocConfig> = {
  privacy: {
    title: 'سياسة الخصوصية',
    subtitle: 'كيف تجمع منصة نبض بياناتك وتستخدمها وتحميها أثناء تنسيق التبرع بالدم.',
    updatedAt: '12 ديسمبر 2026',
    icon: ShieldCheck,
    sections: [
      {
        title: '1. البيانات التي نجمعها',
        body: [
          'للمتبرعين: البريد الإلكتروني، فصيلة الدم، الولاية، الإحداثيات الجغرافية التقريبية، رقم الهاتف، وحالة الجاهزية وتاريخ آخر تبرع.',
          'للمؤسسات الصحية: اسم المؤسسة الرسمي، تصنيفها (مستشفى أو مركز حقن دم CTS)، الولاية، الموقع الجغرافي، الهاتف الإداري، وبريد حساب المدير والطاقم.',
          'لا تجمع منصة نبض أي ملفات طبية أو تحاليل مخبرية أو بيانات شخصية خاصة بالمرضى.',
        ],
      },
      {
        title: '2. كيفية استخدام البيانات وحماية الخصوصية',
        body: [
          'تُستخدم بيانات الموقع الجغرافي وفصيلة الدم حصرياً لمطابقة نداءات الدم العاجلة مع المتبرعين والمؤسسات المؤهلة ضمن نطاق جغرافي متدرج.',
          'يبقى رقم هاتف المتبرع مخفياً ولا يُكشف إلا للمؤسسة الصحية الطالبة بعد موافقة المتبرع الصريحة على الطلب، مع تسجيل كل عملية كشف في سجل التدقيق (Audit Log) وبحد أقصى 20 كشفاً كل 15 دقيقة.',
        ],
      },
      {
        title: '3. إشعارات البريد الإلكتروني',
        body: [
          'نستخدم البريد الإلكتروني لإرسال رموز التحقق (OTP) عند التسجيل أو استعادة كلمة المرور، ولإرسال تنبيهات طلبات الدم المتوافقة للمتبرعين الذين فعّلوا هذا الخيار.',
          'يمكن للمتبرع إيقاف تنبيهات البريد الإلكتروني أو إيقاف جاهزيته للتبرع في أي وقت من لوحة التحكم.',
        ],
      },
      {
        title: '4. الاحتفاظ بالبيانات وحذف الحساب',
        body: [
          'يمكن للمتبرع طلب حذف حسابه من قسم «الملف والخصوصية»؛ حيث تُعطّل جاهزيته فوراً ويدخل الحساب في مهلة استعادة مدتها 30 يوماً.',
          'خلال الـ 30 يوماً يمكن استعادة الحساب عبر تسجيل الدخول، وبعد انقضاء المهلة يُحذف الحساب وجميع بياناته المرتبطة نهائياً من قاعدة البيانات.',
        ],
      },
    ],
  },
  terms: {
    title: 'شروط الاستخدام',
    subtitle: 'الضوابط المنظمة لاستخدام منصة نبض من قِبل المتبرعين والمؤسسات الصحية.',
    updatedAt: '12 ديسمبر 2026',
    icon: FileText,
    sections: [
      {
        title: '1. طبيعة المنصة ونطاق الخدمة',
        body: [
          'منصة نبض أداة تنسيق واتصال رقمية قيد التطوير التجريبي (MVP) تهدف إلى تقريب المسافة بين المؤسسات الصحية والمتبرعين في الجزائر.',
          'لا تُعد المنصة مرجعاً طبياً معتمداً ولا تُغني بأي حال عن الفحوصات السريرية والمخبرية وإجراءات التوافق المعتمدة رسمياً داخل المستشفيات ومراكز حقن الدم (CTS).',
        ],
      },
      {
        title: '2. التزامات المتبرعين',
        body: [
          'يلتزم المتبرع بإدخال بيانات صحيحة ودقيقة (خاصة فصيلة الدم ورقم الهاتف والولاية) وتحديث حالة جاهزيته بمسؤولية.',
          'الموافقة على طلب التبرع طوعية بالكامل، ويخضع القبول النهائي للتبرع لتقييم الطاقم الطبي المختص في المؤسسة المستقبلة.',
        ],
      },
      {
        title: '3. التزامات المؤسسات الصحية',
        body: [
          'تخضع حسابات المؤسسات الصحية لتدقيق وتوثيق المشرف العام قبل السماح لها بنشر طلبات الدم أو إدارة العروض.',
          'تلتزم المؤسسة وطاقمها باستخدام أرقام هواتف المتبرعين لغرض تنسيق التبرع فقط، وعدم مشاركتها أو استغلالها خارج هذا الإطار.',
        ],
      },
      {
        title: '4. تعليق أو إنهاء الحسابات',
        body: [
          'تحتفظ إدارة المنصة بحق تعليق أو أرشفة أي مؤسسة أو حساب يخالف هذه الشروط أو يسيء استخدام المنظومة لحماية المرضى والمتبرعين.',
        ],
      },
    ],
  },
  cookies: {
    title: 'سياسة ملفات الارتباط والتخزين المحلي',
    subtitle: 'توضيح حول استخدام ملفات تعريف الارتباط (Cookies) والتخزين المحلي في منصة نبض.',
    updatedAt: '12 ديسمبر 2026',
    icon: Cookie,
    sections: [
      {
        title: '1. عدم استخدام ملفات تتبع أو إعلانات',
        body: [
          'لا تستخدم منصة نبض أي ملفات تعريف ارتباط إعلانية أو ملفات تتبع تابعة لجهات خارجية (Third-Party Tracking Cookies).',
        ],
      },
      {
        title: '2. التخزين المحلي الضروري للجلسة (localStorage)',
        body: [
          'لإبقاء جلستك مسجّلة بأمان أثناء التنقل بين صفحات المنصة، نستخدم التخزين المحلي في المتصفح (localStorage) لحفظ رمز المصادقة المشفّر (blood_network_token) فقط.',
          'يُعد هذا التخزين تقنياً وضرورياً لتشغيل حسابك، ويُحذف تلقائياً من متصفحك عند تسجيل الخروج أو حذف الحساب.',
        ],
      },
      {
        title: '3. التحكم في بيانات المتصفح',
        body: [
          'يمكنك في أي وقت مسح بيانات الموقع من إعدادات متصفحك، علماً أن ذلك سيؤدي إلى تسجيل خروجك من الجلسة الحالية.',
        ],
      },
    ],
  },
};

export const LegalPage: FC<{ type: LegalDocType }> = ({ type }) => {
  const doc = LEGAL_DOCS[type];
  const Icon = doc.icon;

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-primary-700 hover:text-primary-800 hover:underline"
        >
          <ArrowRight className="w-4 h-4" />
          العودة إلى الصفحة الرئيسية
        </Link>

        <div className="flex items-center gap-3 text-xs text-ink-muted">
          <Link to="/privacy-policy" className={type === 'privacy' ? 'font-bold text-primary-700' : 'hover:text-ink'}>
            الخصوصية
          </Link>
          <span>·</span>
          <Link to="/terms-of-service" className={type === 'terms' ? 'font-bold text-primary-700' : 'hover:text-ink'}>
            الشروط
          </Link>
          <span>·</span>
          <Link to="/cookie-policy" className={type === 'cookies' ? 'font-bold text-primary-700' : 'hover:text-ink'}>
            ملفات الارتباط
          </Link>
        </div>
      </div>

      <Card className="p-6 sm:p-8 bg-surface border-border-subtle shadow-card rounded-2xl space-y-6">
        <div className="flex items-start gap-3.5 pb-5 border-b border-border-divider">
          <div className="w-11 h-11 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-700 shrink-0">
            <Icon className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-extrabold text-ink">{doc.title}</h1>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{doc.subtitle}</p>
            <p className="text-[11px] text-ink-helper pt-1">آخر تحديث: {doc.updatedAt}</p>
          </div>
        </div>

        <div className="space-y-5">
          {doc.sections.map((section) => (
            <section key={section.title} className="space-y-2">
              <h2 className="text-sm sm:text-base font-bold text-ink">{section.title}</h2>
              <div className="space-y-1.5 text-xs sm:text-sm text-ink-muted leading-relaxed">
                {section.body.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </Card>
    </div>
  );
};
