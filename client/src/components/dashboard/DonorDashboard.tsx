import { useState, useEffect, type FC } from 'react';
import {
  Droplet,
  Activity,
  Calendar,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Check,
  X,
  Loader2,
  Sparkles,
  Info,
} from 'lucide-react';
import type { DonorProfile, Wilaya } from '../../types/auth';
import { Card, Badge, BloodTypeLabel, Button } from '../ui';
import { apiFetch } from '../../lib/api';

// TODO: قيمة افتراضية مبدئية، تُراجع مع الجهة الصحية المختصة أو المشرف الأكاديمي، ويجب أن يطبّقها الخادم عند قبول طلبات التبرع.
export const DONOR_MIN_INTERVAL_DAYS = 90;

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

interface DonorDashboardProps {
  donor: DonorProfile;
  onToggleAvailability: () => Promise<void>;
  isUpdating: boolean;
  statusMessage?: string | null;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const ALGERIA_WILAYAS: Record<number, string> = {
  1: 'أدرار',
  2: 'الشلف',
  3: 'الأغواط',
  4: 'أم البواقي',
  5: 'باتنة',
  6: 'بجاية',
  7: 'بسكرة',
  8: 'بشار',
  9: 'البليدة',
  10: 'البويرة',
  11: 'تمنراست',
  12: 'تبسة',
  13: 'تلمسان',
  14: 'تيارت',
  15: 'تيزي وزو',
  16: 'الجزائر',
  17: 'الجلفة',
  18: 'جيجل',
  19: 'سطيف',
  20: 'سعيدة',
  21: 'سكيكدة',
  22: 'سيدي بلعباس',
  23: 'عنابة',
  24: 'قالمة',
  25: 'قسنطينة',
  26: 'المدية',
  27: 'مستغانم',
  28: 'المسيلة',
  29: 'معسكر',
  30: 'ورقلة',
  31: 'وهران',
  32: 'البيض',
  33: 'إليزي',
  34: 'برج بوعريريج',
  35: 'بومرداس',
  36: 'الطارف',
  37: 'تندوف',
  38: 'تيسمسيلت',
  39: 'الوادي',
  40: 'خنشلة',
  41: 'سوق أهراس',
  42: 'تيبازة',
  43: 'ميلة',
  44: 'عين الدفلى',
  45: 'النعامة',
  46: 'عين تموشنت',
  47: 'غرداية',
  48: 'غليزان',
  49: 'تيميمون',
  50: 'برج باجي مختار',
  51: 'أولاد جلال',
  52: 'بني عباس',
  53: 'إن صالح',
  54: 'إن قزام',
  55: 'تقرت',
  56: 'جانت',
  57: 'المغير',
  58: 'المنيعة',
};

const BLOOD_INFO: Record<string, { note: string; summary: string }> = {
  O_NEG: {
    note: 'معطي عام لكافة الفصائل',
    summary: 'فصيلة حيوية تسهم في إنقاذ المصابين في حالات الطوارئ قبل إجراء فحوص التطابق.',
  },
  O_POS: {
    note: 'من أكثر الفصائل شيوعاً',
    summary: 'تغطي احتياجات شريحة واسعة من المرضى، ويُعتمد عليها أساسياً في بنوك الدم.',
  },
  A_POS: {
    note: 'متوافقة مع فصائل A+ و AB+',
    summary: 'فصيلة تسهم في إمداد غرف العمليات ووحدات الرعاية الطبية.',
  },
  A_NEG: {
    note: 'معطي لفصائل A و AB (موجب وسالب)',
    summary: 'فصيلة يمكن نقلها لأصحاب الزمر السالبة والموجبة من نفس الفئة.',
  },
  B_POS: {
    note: 'متوافقة مع فصائل B+ و AB+',
    summary: 'فصيلة تسهم في دعم المرضى وأصحاب الحالات الجراحية المختلفة.',
  },
  B_NEG: {
    note: 'معطي لفصائل B و AB (موجب وسالب)',
    summary: 'فصيلة تحظى بأهمية عالية عند تنظيم مخزون بنوك الدم.',
  },
  AB_POS: {
    note: 'مستقبل عام من كافة الفصائل',
    summary: 'تستقبل كريات الدم من جميع الزمر، وبلازما هذه الفصيلة معطية عامة.',
  },
  AB_NEG: {
    note: 'فصيلة نادرة',
    summary: 'فصيلة قليلة الانتشار تمثل عنصر دعم مهم للحالات الخاصة.',
  },
};

export const DonorDashboard: FC<DonorDashboardProps> = ({
  donor,
  onToggleAvailability,
  isUpdating,
  statusMessage,
  isLoading = false,
  error = null,
  onRetry,
}) => {
  const [wilayaMap, setWilayaMap] = useState<Record<number, string>>(ALGERIA_WILAYAS);

  // Optionally enhance wilaya map from API
  useEffect(() => {
    apiFetch<{ wilayas: Wilaya[] }>('/wilayas')
      .then((res) => {
        if (res.wilayas && res.wilayas.length > 0) {
          const map: Record<number, string> = { ...ALGERIA_WILAYAS };
          res.wilayas.forEach((w) => {
            map[w.code] = w.nameAr;
          });
          setWilayaMap(map);
        }
      })
      .catch(() => {
        // Fallback already loaded
      });
  }, []);

  // 1. Loading Skeleton State
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-64 rounded-2xl bg-surface border border-border-subtle p-6 space-y-4"
          >
            <div className="h-6 bg-surface-muted rounded-lg w-1/3" />
            <div className="h-20 bg-surface-muted rounded-xl w-full" />
            <div className="h-4 bg-surface-muted rounded w-2/3" />
          </div>
        ))}
      </div>
    );
  }

  // 2. Error State with Retry
  if (error) {
    return (
      <Card className="p-8 text-center bg-surface border-danger-200 shadow-card">
        <div className="w-12 h-12 rounded-2xl bg-danger-50 text-danger-700 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-ink mb-1">تعذر تحميل بيانات المتبرع</h3>
        <p className="text-sm text-ink-muted mb-6 max-w-md mx-auto">{error}</p>
        {onRetry && (
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={onRetry}
            icon={<RotateCcw className="w-4 h-4" />}
          >
            إعادة المحاولة
          </Button>
        )}
      </Card>
    );
  }

  // Calculation for Eligibility
  const bloodDetails = BLOOD_INFO[donor.bloodType] || {
    note: 'فصيلة دم حيوية',
    summary: 'تسهم جاهزيتك للتبرع في تعزيز مخزون بنوك الدم الوطنية.',
  };

  const wilayaName = wilayaMap[donor.wilayaCode] || 'غير محددة';
  const wilayaDisplay = `${donor.wilayaCode} - ${wilayaName}`;

  // Medical recovery interval calculation (based on platform policy: DONOR_MIN_INTERVAL_DAYS = 90)
  let eligibilityTitle = '';
  let eligibilityNote = '';
  let badgeText = '';
  let badgeVariant: 'success' | 'warning' = 'success';
  let showProgressBar = false;
  let daysPassed = 0;
  let daysRemaining = 0;
  let progressPercentage = 0;

  if (!donor.lastDonationDate) {
    // Case A: No previous donation
    eligibilityTitle = 'لا يوجد ما يمنع التبرع من ناحية الفاصل الزمني';
    eligibilityNote =
      'لا يوجد تبرع سابق مسجل في حسابك. يحدد الفريق الطبي أهليتك الكاملة عند الفحص قبل التبرع.';
    badgeText = 'الفاصل الزمني مكتمل';
    badgeVariant = 'success';
    showProgressBar = false;
  } else {
    const lastDate = new Date(donor.lastDonationDate);
    daysPassed = Math.floor((Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
    if (daysPassed >= DONOR_MIN_INTERVAL_DAYS) {
      // Case B: 90 days or more
      eligibilityTitle = 'الفاصل الزمني مكتمل';
      eligibilityNote =
        'انقضى الفاصل الزمني المحدد في سياسة المنصة منذ آخر تبرع. يحدد الفريق الطبي أهليتك الكاملة عند الفحص.';
      badgeText = 'الفاصل الزمني مكتمل';
      badgeVariant = 'success';
      showProgressBar = false;
    } else {
      // Case C: Less than 90 days
      daysRemaining = DONOR_MIN_INTERVAL_DAYS - daysPassed;
      eligibilityTitle = `متبقٍ ${formatDays(daysRemaining)} على اكتمال الفاصل الزمني`;
      eligibilityNote = `المدة المنقضية: ${formatDays(daysPassed)} من أصل ${formatDays(DONOR_MIN_INTERVAL_DAYS)} حسب سياسة المنصة.`;
      badgeText = 'ضمن الفاصل الزمني';
      badgeVariant = 'warning';
      showProgressBar = true;
      progressPercentage = Math.min(
        100,
        Math.max(0, Math.round((daysPassed / DONOR_MIN_INTERVAL_DAYS) * 100))
      );
    }
  }

  // Permanent availability banner state derived directly from donor.isAvailable
  const isError = Boolean(
    statusMessage && (statusMessage.includes('خطأ') || statusMessage.includes('فشل'))
  );

  let bannerVariant: 'success' | 'info' | 'danger' = 'info';
  let bannerText = '';
  let bannerRole: 'status' | 'alert' = 'status';
  let BannerIcon = CheckCircle2;

  if (isError) {
    bannerVariant = 'danger';
    bannerRole = 'alert';
    BannerIcon = AlertTriangle;
    bannerText = statusMessage || 'حدث خطأ أثناء تحديث حالة الجاهزية. يرجى إعادة المحاولة.';
  } else if (isUpdating) {
    bannerVariant = 'info';
    bannerRole = 'status';
    BannerIcon = Loader2;
    bannerText = 'جارٍ حفظ التغيير...';
  } else if (donor.isAvailable) {
    bannerVariant = 'success';
    bannerRole = 'status';
    BannerIcon = CheckCircle2;
    bannerText = 'جاهزيتك مفعّلة. ستصلك التنبيهات عند وجود حاجة مطابقة.';
  } else {
    bannerVariant = 'info';
    bannerRole = 'status';
    BannerIcon = Info;
    bannerText = 'جاهزيتك موقوفة مؤقتًا. لن تصلك تنبيهات حتى تعيد تفعيلها.';
  }

  return (
    <div className="space-y-5">
      {/* Row 1: Equal height (items-stretch) for Blood Group & Availability Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-stretch">
        {/* ========================================================= */}
        {/* Card A: Blood Group Card (Solid Crimson)                  */}
        {/* ========================================================= */}
        <div className="bg-primary-600 text-white rounded-2xl p-6 sm:p-7 shadow-sm border border-primary-700 flex flex-col justify-between gap-6 relative overflow-hidden">
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/20">
              <div className="flex items-center gap-2">
                <Droplet className="w-5 h-5 text-white/90 fill-white/20" />
                <h3 className="text-base font-bold text-white tracking-wide">
                  فصيلة الدم المسجلة
                </h3>
              </div>
              <span className="text-xs bg-white/20 text-white px-2.5 py-0.5 rounded-full font-semibold">
                مسجّلة
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="inline-flex items-center justify-center min-w-[70px] h-[70px] rounded-2xl bg-white text-primary-700 shadow-md shrink-0">
                <BloodTypeLabel
                  value={donor.bloodType}
                  className="text-4xl sm:text-5xl font-black tracking-tight"
                />
              </div>
              <div className="space-y-1">
                <span className="text-xs text-white/80 block font-medium">الرمز المعتمد</span>
                <span className="text-base font-bold text-white block">
                  {bloodDetails.note}
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-white/90 leading-relaxed font-normal">
              {bloodDetails.summary}
            </p>
          </div>

          <div className="pt-4 border-t border-white/15 text-xs text-white/80 flex items-center gap-1.5 relative z-10">
            <Sparkles className="w-4 h-4 shrink-0 text-white/90" />
            <span>قطرة دم واحدة كفيلة بإحياء نفس وإنقاذ حياة.</span>
          </div>
        </div>

        {/* ========================================================= */}
        {/* Card B: Availability Switch Card                          */}
        {/* ========================================================= */}
        <Card className="p-6 sm:p-7 bg-surface border-border-subtle shadow-card flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-border-divider">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-secondary-700" />
                <h3 className="text-base font-bold text-ink">الجاهزية للتبرع</h3>
              </div>

              <Badge
                variant={donor.isAvailable ? 'success' : 'outline'}
                size="md"
                icon={
                  donor.isAvailable ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )
                }
              >
                {donor.isAvailable ? 'جاهز للتبرع' : 'غير جاهز مؤقتًا'}
              </Badge>
            </div>

            {/* Interactive Switch Row (entire row >= 44px) */}
            <button
              type="button"
              role="switch"
              aria-checked={donor.isAvailable}
              aria-label="تبديل الجاهزية للتبرع بالدم"
              disabled={isUpdating}
              onClick={onToggleAvailability}
              className={`w-full text-start flex items-center justify-between gap-4 p-4 rounded-2xl bg-app border border-border-subtle hover:border-secondary-300 transition-all duration-150 min-h-[56px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 focus-visible:ring-offset-2 ${
                isUpdating ? 'opacity-60 cursor-wait' : 'cursor-pointer active:scale-[0.99]'
              }`}
            >
              <div className="space-y-0.5">
                <span className="text-sm font-bold text-ink flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      donor.isAvailable ? 'bg-secondary-700' : 'bg-slate-500'
                    }`}
                  />
                  {donor.isAvailable ? 'جاهز للتبرع' : 'غير جاهز مؤقتًا'}
                </span>
                <span className="text-xs text-ink-helper block leading-relaxed">
                  {donor.isAvailable
                    ? 'اضغط للإيقاف المؤقت (في حال السفر أو المرض)'
                    : 'اضغط للتفعيل لاستقبال نداءات الاستغاثة'}
                </span>
              </div>

              {/* Visual Switch Track (56px x 32px) */}
              <div
                className={`relative inline-flex h-8 w-14 shrink-0 rounded-full transition-colors duration-200 ease-in-out items-center p-1 ${
                  donor.isAvailable ? 'bg-secondary-700' : 'bg-slate-500'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center h-6 w-6 rounded-full bg-white shadow-md transform transition-transform duration-200 ease-in-out ${
                    donor.isAvailable ? 'rtl:-translate-x-6 ltr:translate-x-6' : 'translate-x-0'
                  }`}
                >
                  {isUpdating ? (
                    <Loader2 className="w-3.5 h-3.5 text-slate-500 animate-spin" />
                  ) : donor.isAvailable ? (
                    <Check className="w-3.5 h-3.5 text-secondary-700 stroke-[3]" />
                  ) : (
                    <X className="w-3.5 h-3.5 text-slate-500 stroke-[3]" />
                  )}
                </span>
              </div>
            </button>

            {/* Permanent Availability Status Banner (Derived directly from isAvailable) */}
            <div
              role={bannerRole}
              aria-live={bannerRole === 'alert' ? 'assertive' : 'polite'}
              className={`w-full min-h-[44px] flex items-center gap-2.5 p-3 rounded-xl border text-xs leading-relaxed font-medium transition-all duration-300 motion-reduce:transition-none mt-3 ${
                bannerVariant === 'success'
                  ? 'bg-success-50 border-success-200 text-success-800'
                  : bannerVariant === 'danger'
                  ? 'bg-danger-50 border-danger-200 text-danger-800'
                  : 'bg-sky-50 border-sky-200 text-sky-800'
              }`}
            >
              <BannerIcon
                className={`w-4 h-4 shrink-0 ${
                  bannerVariant === 'success'
                    ? 'text-success-600'
                    : bannerVariant === 'danger'
                    ? 'text-danger-600'
                    : 'text-sky-600'
                } ${isUpdating ? 'animate-spin' : ''}`}
              />
              <span className="flex-1">{bannerText}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Row 2: Natural content height (items-start) for Time Eligibility & Profile Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-start">
        {/* ========================================================= */}
        {/* Card C: Time Eligibility Card                            */}
        {/* ========================================================= */}
        <Card className="p-6 sm:p-7 bg-surface border-border-subtle shadow-card flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-border-divider">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-secondary-700" />
                <h3 className="text-base font-bold text-ink">الأهلية الزمنية للتبرع</h3>
              </div>

              <Badge variant={badgeVariant} size="md">
                {badgeText}
              </Badge>
            </div>

            <div className="space-y-4">
              <div>
                <span className="text-sm font-bold text-ink block mb-1">
                  {eligibilityTitle}
                </span>
                <p className="text-xs text-ink-helper leading-relaxed">
                  {eligibilityNote}
                </p>
              </div>

              {/* Progress Bar (Only shown when within interval: Case C) */}
              {showProgressBar && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-ink-muted font-medium">
                    <span>اكتمال الفاصل الزمني ({formatDays(DONOR_MIN_INTERVAL_DAYS)})</span>
                    <span className="font-bold text-ink">{progressPercentage}%</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={progressPercentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="اكتمال فترة الأمان للتبرع"
                    className="w-full h-2.5 bg-surface-muted rounded-full overflow-hidden border border-border-subtle"
                  >
                    <div
                      className="h-full transition-all duration-500 rounded-full bg-amber-700"
                      style={{ width: `${progressPercentage}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Last Donation Date Record */}
              <div className="p-3 rounded-xl bg-app border border-border-subtle flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-ink-muted">
                  <Clock className="w-4 h-4 text-ink-helper shrink-0" />
                  <span>تاريخ آخر تبرع مسجل:</span>
                </div>
                <span className="font-bold text-ink">
                  {donor.lastDonationDate
                    ? new Date(donor.lastDonationDate).toLocaleDateString('ar-DZ', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })
                    : 'لا يوجد تبرع سابق'}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-border-divider text-xs text-ink-helper leading-relaxed">
            حسب سياسة المنصة، يُشترط انقضاء {formatDays(DONOR_MIN_INTERVAL_DAYS)} بين كل تبرعين متتاليين.
          </div>
        </Card>

        {/* ========================================================= */}
        {/* Card D: Profile & Privacy Card                            */}
        {/* ========================================================= */}
        <Card className="p-6 sm:p-7 bg-surface border-border-subtle shadow-card flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-border-divider">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-secondary-700" />
                <h3 className="text-base font-bold text-ink">الملف الشخصي والخصوصية</h3>
              </div>

              <span className="text-xs text-secondary-700 bg-secondary-50 font-bold px-2.5 py-0.5 rounded-full border border-secondary-100">
                خصوصية محمية
              </span>
            </div>

            <div className="space-y-3">
              {/* Wilaya row */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-app border border-border-subtle">
                <div className="flex items-center gap-2 text-ink-muted text-xs">
                  <MapPin className="w-4 h-4 text-primary-600 shrink-0" />
                  <span className="font-semibold text-ink">الولاية:</span>
                </div>
                <span className="text-xs font-bold text-ink">{wilayaDisplay}</span>
              </div>

              {/* Phone row */}
              <div className="p-3 rounded-xl bg-app border border-border-subtle space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-ink-muted text-xs">
                    <Phone className="w-4 h-4 text-secondary-700 shrink-0" />
                    <span className="font-semibold text-ink">رقم الهاتف:</span>
                  </div>
                  <span className="text-xs font-bold text-ink">
                    <bdi dir="ltr">{donor.phone}</bdi>
                  </span>
                </div>
                <p className="text-[11px] text-ink-helper leading-relaxed flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-secondary-700 shrink-0" />
                  رقم هاتفك لا يظهر للمستشفى إلا بعد موافقتك على طلب التبرع.
                </p>
              </div>

              {/* Geolocation Coordinates (if saved) */}
              <div className="p-3 rounded-xl bg-app border border-border-subtle text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-ink-helper shrink-0" />
                    الموقع الجغرافي المسجل:
                  </span>
                  {donor.lat !== undefined && donor.lng !== undefined ? (
                    <span className="font-bold text-ink">
                      خط العرض <bdi dir="ltr">{donor.lat.toFixed(4)}</bdi> · خط الطول <bdi dir="ltr">{donor.lng.toFixed(4)}</bdi>
                    </span>
                  ) : (
                    <span className="text-ink-helper">غير مسجل بدقة (يُعتمد على الولاية)</span>
                  )}
                </div>
                <p className="text-[11px] text-ink-helper">
                  يُستعمل لحساب المسافة الفعلية بالكيلومتر عند ظهور نداءات طارئة في محيطك.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-border-divider text-xs text-ink-helper">
            رقم هاتفك وموقعك يُستعملان لتنسيق التبرع فقط.
          </div>
        </Card>
      </div>
    </div>
  );
};
