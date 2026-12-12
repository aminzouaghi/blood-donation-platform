import { useState, type FC } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Droplet,
  Heart,
  HeartHandshake,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  UserPlus,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Card } from '../components/ui';
import nabdLogo from '../assets/nabd-logo.png';
import bloodPackImg from '../assets/blood-pack.png';
import donorCareImg from '../assets/donor-care.png';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'هل التسجيل يعني أنني مؤهل للتبرع؟',
    answer:
      'التسجيل يتيح لك إدارة معلوماتك وتوفّرك، لكنه لا يغني عن الفحص الطبي. الأهلية النهائية يحدّدها الفريق الطبي في مركز التبرع.',
  },
  {
    question: 'هل يمكنني تغيير حالة توفّري؟',
    answer:
      'نعم، يمكنك تفعيل أو إيقاف حالة جاهزيتك للتبرع في أي وقت مباشرة من لوحة المتبرع الخاصة بك دون أي قيود.',
  },
  {
    question: 'كيف تنضم مؤسسة صحية إلى المنصة؟',
    answer:
      'يقوم مسؤول المؤسسة بتسجيل المستشفى أو مركز حقن الدم ببياناته الرسمية، ثم تخضع المؤسسة لتدقيق المشرف العام قبل اعتمادها وتفعيل صلاحياتها.',
  },
  {
    question: 'ما البيانات التي لا تجمعها المنصة؟',
    answer:
      'تلتزم منصة نبض بعدم جمع أي أسماء مرضى أو أرقام ملفاتهم الطبية أو تشخيصاتهم السريرية؛ يقتصر التنسيق على الزمرة المطلوبة وعدد الوحدات ودرجة الاستعجال.',
  },
];

export const LandingPage: FC = () => {
  const { user } = useAuth();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const toggleFaq = (idx: number) => {
    setOpenFaqIndex((prev) => (prev === idx ? null : idx));
  };

  return (
    <div className="-mb-12 bg-app text-ink">
      {/* ========================================================= */}
      {/* 1. HERO SECTION                                           */}
      {/* ========================================================= */}
      <section className="relative overflow-hidden bg-gradient-to-b from-primary-50/50 via-app to-app">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Hero Text (Right in RTL) */}
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-4">
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-ink leading-tight tracking-tight text-balance">
                  تبرّعك اليوم،
                  <span className="block text-primary-600 mt-1">حياةٌ تستمر.</span>
                </h1>
                <p className="text-base sm:text-lg text-ink-muted leading-relaxed max-w-xl text-balance">
                  نقرّب المسافة بين المتبرعين والمؤسسات الصحية عبر منصة نبض، ليصبح الوصول إلى الدم أكثر تنظيماً، والإنقاذ أقرب.
                </p>
              </div>

              {/* Hero CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {user ? (
                  <Link to="/dashboard">
                    <Button
                      variant="primary"
                      size="lg"
                      icon={<ArrowLeft className="w-4 h-4" />}
                      iconPosition="end"
                      className="min-h-[48px] px-6 shadow-primary"
                    >
                      الذهاب إلى لوحة التحكم
                    </Button>
                  </Link>
                ) : (
                  <>
                    <Link to="/register-donor">
                      <Button
                        variant="primary"
                        size="lg"
                        icon={<ArrowLeft className="w-4 h-4" />}
                        iconPosition="end"
                        className="min-h-[48px] px-6 shadow-primary"
                      >
                        انضم كمتبرع
                      </Button>
                    </Link>
                    <Link to="/register-org">
                      <Button
                        variant="outline"
                        size="lg"
                        className="min-h-[48px] px-6 bg-surface"
                      >
                        سجّل مؤسستك
                      </Button>
                    </Link>
                  </>
                )}
              </div>

              {/* Trust Badges */}
              <div className="flex flex-wrap items-center gap-6 pt-2 text-sm font-medium text-ink-muted">
                <span className="inline-flex items-center gap-2">
                  <Check className="w-4 h-4 text-secondary-700 shrink-0" />
                  <span>تسجيل بسيط</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <Check className="w-4 h-4 text-secondary-700 shrink-0" />
                  <span>خصوصية محفوظة</span>
                </span>
              </div>

              <p className="text-xs text-ink-helper font-medium">
                كل قطرة تصنع حياة، والبداية خطوة أولى.
              </p>
            </div>

            {/* Hero Showcase Image (Left in RTL) */}
            <div className="lg:col-span-6">
              <div className="relative rounded-3xl bg-surface border border-border-subtle shadow-elevated p-3 sm:p-4">
                {/* Top-right floating pill */}
                <div className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface/95 backdrop-blur-sm border border-border-subtle shadow-card text-xs font-bold text-secondary-700 absolute -top-3 -start-3 z-10">
                  <ShieldCheck className="w-4 h-4 text-secondary-700 shrink-0" />
                  <span>رعاية تبدأ بالإنسان</span>
                </div>

                <img
                  src={bloodPackImg}
                  alt="نبض - كل قطرة حياة، تبرع بالدم وأنقذ حياة"
                  className="w-full h-auto rounded-2xl object-cover bg-surface"
                />

                {/* Bottom-left floating card */}
                <div className="mt-3 sm:mt-0 sm:absolute sm:-bottom-4 sm:-end-3 z-10 flex items-center gap-3 p-3.5 rounded-2xl bg-surface/95 backdrop-blur-sm border border-border-subtle shadow-elevated max-w-[260px]">
                  <div className="w-10 h-10 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-600 shrink-0">
                    <Heart className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-ink">حضورك يصنع الفرق</p>
                    <p className="text-[11px] text-ink-helper leading-relaxed">
                      خطوة منك، وأمل جديد لغيرك.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 2. THREE-PILLAR TRUST STRIP                               */}
      {/* ========================================================= */}
      <section className="bg-surface border-y border-border-subtle">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-border-divider">
            <div className="flex items-center gap-3.5 pt-2 md:pt-0">
              <div className="w-10 h-10 rounded-xl bg-secondary-50 border border-secondary-100 flex items-center justify-center text-secondary-700 shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">ابدأ من ولايتك</h2>
                <p className="text-xs text-ink-helper mt-0.5">تواصل أقرب ضمن محيطك</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 pt-4 md:pt-0 md:ps-6">
              <div className="w-10 h-10 rounded-xl bg-secondary-50 border border-secondary-100 flex items-center justify-center text-secondary-700 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">مؤسسات موثّقة</h2>
                <p className="text-xs text-ink-helper mt-0.5">وصول تنظّمه مراجعة المؤسسات</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 pt-4 md:pt-0 md:ps-6">
              <div className="w-10 h-10 rounded-xl bg-secondary-50 border border-secondary-100 flex items-center justify-center text-secondary-700 shrink-0">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">أنت تتحكّم بتوفّرك</h2>
                <p className="text-xs text-ink-helper mt-0.5">اختر وقت استعدادك للإنقاذ</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 3. HOW IT WORKS                                           */}
      {/* ========================================================= */}
      <section id="how-it-works" className="py-16 sm:py-20 bg-app">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="text-xs font-bold text-primary-600 block">من النية إلى الأثر</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
              رحلة الإنقاذ تبدأ بخطوات بسيطة
            </h2>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
              مساحة واضحة تساعدك على الانضمام والاستعداد، دون تعقيد.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="p-6 bg-surface border-border-subtle shadow-card space-y-5">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-600">
                  <UserPlus className="w-5 h-5" />
                </div>
                <span className="text-xl font-extrabold text-primary-700 tabular-nums">1</span>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-ink">انضم إلى المنصة</h3>
                <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                  أنشئ حساب متبرع ببيانات التواصل الأساسية الخاصة بك.
                </p>
              </div>
            </Card>

            <Card className="p-6 bg-surface border-border-subtle shadow-card space-y-5">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-600">
                  <Droplet className="w-5 h-5" />
                </div>
                <span className="text-xl font-extrabold text-primary-700 tabular-nums">2</span>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-ink">عرّف بفصيلتك وموقعك</h3>
                <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                  أضف فصيلة دمك وولايتك لتكون معلومات التبرع أوضح.
                </p>
              </div>
            </Card>

            <Card className="p-6 bg-surface border-border-subtle shadow-card space-y-5">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-600">
                  <Heart className="w-5 h-5" />
                </div>
                <span className="text-xl font-extrabold text-primary-700 tabular-nums">3</span>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-ink">حدّد جاهزيتك للإنقاذ</h3>
                <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                  تحكّم في حالة توفّرك، وحدّثها كلما تغيّرت ظروفك.
                </p>
              </div>
            </Card>
          </div>

          <p className="text-center text-xs text-ink-helper font-medium">
            الأهلية النهائية للتبرع يحدّدها الفريق الطبي بعد الفحص.
          </p>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 4. FOR DONORS                                             */}
      {/* ========================================================= */}
      <section id="about" className="py-16 sm:py-20 bg-surface border-t border-border-divider">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Text (Right in RTL) */}
            <div className="lg:col-span-6 space-y-5">
              <span className="text-xs font-bold text-primary-600 block">للمتبرعين</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-ink leading-snug tracking-tight text-balance">
                كن حاضراً حين يصنع حضورك الفرق.
              </h2>
              <p className="text-sm sm:text-base text-ink-muted leading-relaxed max-w-xl">
                حساب واحد يجمع معلوماتك الأساسية، ويترك لك حرية اختيار وقت استعدادك للتبرع.
              </p>

              <ul className="space-y-3 pt-1">
                <li className="flex items-center gap-2.5 text-sm text-ink-muted font-medium">
                  <Check className="w-4 h-4 text-secondary-700 shrink-0" />
                  <span>توفّرك بيدك، ويمكنك تغييره في أي وقت.</span>
                </li>
                <li className="flex items-center gap-2.5 text-sm text-ink-muted font-medium">
                  <Check className="w-4 h-4 text-secondary-700 shrink-0" />
                  <span>فصيلة الدم ومعلومات التوافق في مكان واحد.</span>
                </li>
                <li className="flex items-center gap-2.5 text-sm text-ink-muted font-medium">
                  <Check className="w-4 h-4 text-secondary-700 shrink-0" />
                  <span>متابعة المدة منذ آخر تبرع مسجّل.</span>
                </li>
              </ul>

              <div className="pt-2">
                <Link to={user ? '/dashboard' : '/register-donor'}>
                  <Button
                    variant="primary"
                    size="lg"
                    icon={<ArrowLeft className="w-4 h-4" />}
                    iconPosition="end"
                    className="min-h-[48px] px-6 shadow-primary"
                  >
                    {user ? 'عرض لوحة المتبرع' : 'ابدأ رحلتك كمتبرع'}
                  </Button>
                </Link>
              </div>
            </div>

            {/* Visual (Left in RTL - Donor Photo 2) */}
            <div className="lg:col-span-6">
              <div className="relative rounded-3xl bg-app border border-border-subtle p-3 sm:p-4 shadow-card">
                <img
                  src={donorCareImg}
                  alt="تبرع بالدم وأنقذ حياة - قطرة دم تصنع أثراً كبيراً"
                  className="w-full h-auto rounded-2xl object-cover bg-surface"
                />

                <div className="mt-3 sm:mt-0 sm:absolute sm:-bottom-4 sm:start-6 sm:end-6 rounded-2xl bg-surface border border-border-subtle shadow-elevated p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-600 shrink-0">
                    <Droplet className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-ink">
                      فصيلتك معلومة صغيرة، أثرها كبير.
                    </p>
                    <p className="text-xs text-ink-helper mt-0.5">
                      شارك المعلومة، واحفظ بخصوصيتك.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 5. FOR HOSPITALS & BLOOD CENTERS                          */}
      {/* ========================================================= */}
      <section id="for-orgs" className="py-16 sm:py-20 bg-surface border-t border-border-divider">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Visual (Right in RTL - Blood Pack + Live Stock Preview Card) */}
            <div className="lg:col-span-6">
              <div className="relative rounded-3xl bg-app border border-border-subtle p-3 sm:p-4 shadow-card">
                <img
                  src={bloodPackImg}
                  alt="حقيبة تبرع بالدم - إدارة مخزون الدم في المؤسسات الصحية"
                  className="w-full h-auto rounded-2xl object-cover bg-surface"
                />

                {/* Stock Preview Overlay Card */}
                <div className="mt-3 sm:mt-0 sm:absolute sm:-bottom-5 sm:start-5 sm:max-w-[300px] rounded-2xl bg-surface border border-border-subtle shadow-elevated p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-border-divider">
                    <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-secondary-700" />
                      <span>مخزون مؤسستك بوضوح</span>
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <bdi dir="ltr" className="font-extrabold text-ink">O-</bdi>
                      <span className="text-ink-muted">وحدتان</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-danger-50 text-danger-700 border border-danger-200 font-semibold">
                        حرج
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <bdi dir="ltr" className="font-extrabold text-ink">A+</bdi>
                      <span className="text-ink-muted">18 وحدة</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-success-50 text-success-700 border border-success-200 font-semibold">
                        متوفر
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-ink-helper text-end pt-1">
                    عرض توضيحي للواجهة
                  </p>
                </div>
              </div>
            </div>

            {/* Text (Left in RTL) */}
            <div className="lg:col-span-6 space-y-5">
              <span className="text-xs font-bold text-secondary-700 block">
                للمستشفيات ومراكز نقل الدم
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-ink leading-snug tracking-tight text-balance">
                صورة أوضح للمخزون، ومساحة واحدة للفريق.
              </h2>
              <p className="text-sm sm:text-base text-ink-muted leading-relaxed max-w-xl">
                أدر مخزون مؤسستك ضمن منصة نبض الموثوقة، بصلاحيات واضحة لمسؤولي المؤسسة وموظفيها.
              </p>

              <ul className="space-y-3 pt-1">
                <li className="flex items-center gap-2.5 text-sm text-ink-muted font-medium">
                  <Check className="w-4 h-4 text-secondary-700 shrink-0" />
                  <span>ثماني فصائل، مع تمييز النقص وعدم التسجيل.</span>
                </li>
                <li className="flex items-center gap-2.5 text-sm text-ink-muted font-medium">
                  <Check className="w-4 h-4 text-secondary-700 shrink-0" />
                  <span>تحديثات المخزون ومراجعة الكميات بسهولة.</span>
                </li>
                <li className="flex items-center gap-2.5 text-sm text-ink-muted font-medium">
                  <Check className="w-4 h-4 text-secondary-700 shrink-0" />
                  <span>توثيق المؤسسات قبل إتاحة إدارة المخزون.</span>
                </li>
              </ul>

              <div className="pt-2 space-y-2">
                <Link to={user ? '/dashboard' : '/register-org'}>
                  <Button
                    variant="secondary"
                    size="lg"
                    icon={<ArrowLeft className="w-4 h-4" />}
                    iconPosition="end"
                    className="min-h-[48px] px-6 shadow-secondary"
                  >
                    {user ? 'لوحة المؤسسة الصحية' : 'سجّل مؤسستك الصحية'}
                  </Button>
                </Link>
                <p className="text-xs text-ink-helper">
                  إدارة المخزون، طلبات الدم، والتنبيهات ضمن خدمات نبض.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 6. HUMAN-FIRST PRIVACY & TRUST PRINCIPLES                 */}
      {/* ========================================================= */}
      <section className="py-16 sm:py-20 bg-primary-50/40 border-t border-border-divider">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
              الإنسان أولاً، في كل تفصيلة
            </h2>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
              الثقة ليست شعاراً، إنها طريقة تنظيم نبض وحماية من فيها.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center space-y-3 px-2">
              <div className="w-12 h-12 rounded-2xl bg-surface border border-border-subtle shadow-card flex items-center justify-center text-primary-600 mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-ink">خصوصيتك ليست للمشاركة</h3>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                لا نجمع أسماء المرضى أو أرقام ملفاتهم أو تشخيصاتهم ضمن طلبات الدم.
              </p>
            </div>

            <div className="text-center space-y-3 px-2">
              <div className="w-12 h-12 rounded-2xl bg-surface border border-border-subtle shadow-card flex items-center justify-center text-primary-600 mx-auto">
                <Heart className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-ink">الرعاية قرار طبي</h3>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                متابعة المدة بين التبرعات تساعدك، والقرار النهائي دائماً للفريق الطبي.
              </p>
            </div>

            <div className="text-center space-y-3 px-2">
              <div className="w-12 h-12 rounded-2xl bg-surface border border-border-subtle shadow-card flex items-center justify-center text-primary-600 mx-auto">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-ink">وصول بصلاحيات واضحة</h3>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                تُراجع المؤسسات قبل تفعيل المخزون، وتُحدّد الأدوار لكل عضو في الفريق.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 7. FAQ ACCORDION                                          */}
      {/* ========================================================= */}
      <section id="faq" className="py-16 sm:py-20 bg-surface border-t border-border-divider">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Right Header + Reassurance Card */}
            <div className="lg:col-span-4 space-y-5">
              <div className="space-y-2.5">
                <span className="text-xs font-bold text-primary-600 block">قبل أن تبدأ</span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-ink leading-snug">
                  أسئلة قد تدور في بالك.
                </h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  إجابات واضحة تساعدك على فهم دور نبض، وما الذي تتوقعه منها.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-app border border-border-subtle space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-ink">
                  <HeartHandshake className="w-4 h-4 text-secondary-700 shrink-0" />
                  <span>التبرع يبدأ بالاطمئنان</span>
                </div>
                <p className="text-xs text-ink-helper leading-relaxed">
                  اسأل الفريق الطبي عن أي استفسار صحي.
                </p>
              </div>
            </div>

            {/* Left Accordion */}
            <div className="lg:col-span-8 space-y-3">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                const panelId = `faq-panel-${idx}`;
                return (
                  <div
                    key={item.question}
                    className="rounded-2xl bg-surface border border-border-subtle overflow-hidden transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => toggleFaq(idx)}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="w-full min-h-[56px] px-5 py-4 flex items-center justify-between gap-4 text-start hover:bg-app/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30"
                    >
                      <span className="text-sm sm:text-base font-bold text-ink">
                        {item.question}
                      </span>
                      <span className="w-8 h-8 rounded-lg bg-app border border-border-subtle flex items-center justify-center text-ink-muted shrink-0">
                        {isOpen ? (
                          <Minus className="w-4 h-4" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                      </span>
                    </button>

                    {isOpen && (
                      <div
                        id={panelId}
                        className="px-5 pb-5 pt-1 text-xs sm:text-sm text-ink-muted leading-relaxed border-t border-border-divider"
                      >
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 8. FINAL CTA BANNER                                       */}
      {/* ========================================================= */}
      <section className="py-12 sm:py-16 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-primary-800 text-white p-8 sm:p-12 lg:p-14">
            {/* Decorative concentric rings */}
            <svg
              aria-hidden="true"
              viewBox="0 0 280 280"
              fill="none"
              className="pointer-events-none select-none absolute bottom-0 end-0 w-72 h-72 text-white/10"
            >
              <circle cx="30" cy="250" r="130" stroke="currentColor" strokeWidth="1.25" />
              <circle cx="30" cy="250" r="205" stroke="currentColor" strokeWidth="1.25" />
            </svg>

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="space-y-3 max-w-xl">
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white leading-snug text-balance">
                  قد تكون الخطوة الصغيرة بداية أثر كبير.
                </h2>
                <p className="text-sm sm:text-base text-primary-100 leading-relaxed">
                  انضم إلى نبض، وكن سبباً في إنقاذ حياة.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-stretch gap-3 shrink-0 min-w-[220px]">
                <Link
                  to={user ? '/dashboard' : '/register-donor'}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-surface text-primary-700 hover:bg-primary-50 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span>{user ? 'لوحة التحكم' : 'انضم كمتبرع'}</span>
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                </Link>

                {!user && (
                  <Link
                    to="/register-org"
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-transparent border border-white/30 text-white hover:bg-white/10 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <span>تسجيل مؤسسة صحية</span>
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                  </Link>
                )}

                <p className="text-center text-xs text-primary-200 pt-1">
                  لأن كل قطرة تحيي أملاً.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 9. FOOTER                                                 */}
      {/* ========================================================= */}
      <footer className="bg-surface border-t border-border-subtle pt-12 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-border-divider">
            {/* Brand Column */}
            <div className="space-y-3">
              <img
                src={nabdLogo}
                alt="نبض - معاً لإنقاذ الحياة"
                className="h-12 w-auto object-contain"
              />
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                نقرّب الإنقاذ، ونحفظ كرامة الإنسان. مساحة تجمع المتبرعين والمؤسسات الصحية في الجزائر.
              </p>
              <p className="text-[11px] text-ink-helper">
                في الحالات الطارئة، تواصل مباشرة مع المؤسسة الصحية.
              </p>
            </div>

            {/* Platform Links */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-ink">المنصة</h3>
              <ul className="space-y-2 text-xs sm:text-sm text-ink-muted">
                <li>
                  <a href="#about" className="hover:text-primary-600 transition-colors">
                    عن نبض
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-primary-600 transition-colors">
                    كيف تعمل؟
                  </a>
                </li>
                <li>
                  <a href="#for-orgs" className="hover:text-primary-600 transition-colors">
                    للمؤسسات
                  </a>
                </li>
              </ul>
            </div>

            {/* Join Links */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-ink">انضم إلينا</h3>
              <ul className="space-y-2 text-xs sm:text-sm text-ink-muted">
                <li>
                  <Link to="/register-donor" className="hover:text-primary-600 transition-colors">
                    تسجيل متبرع
                  </Link>
                </li>
                <li>
                  <Link to="/register-org" className="hover:text-primary-600 transition-colors">
                    تسجيل مؤسسة
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-primary-600 transition-colors">
                    تسجيل الدخول
                  </Link>
                </li>
              </ul>
            </div>

            {/* Legal & Trust */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-ink">السياسات والخصوصية</h3>
              <ul className="space-y-2 text-xs sm:text-sm text-ink-muted">
                <li>
                  <Link to="/privacy-policy" className="hover:text-primary-600 transition-colors">
                    سياسة الخصوصية
                  </Link>
                </li>
                <li>
                  <Link to="/terms-of-service" className="hover:text-primary-600 transition-colors">
                    شروط الاستخدام
                  </Link>
                </li>
                <li>
                  <Link to="/cookie-policy" className="hover:text-primary-600 transition-colors">
                    سياسة ملفات الارتباط
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink-helper">
            <span>نبض © 2026</span>
            <span>معاً لإنقاذ الحياة.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
