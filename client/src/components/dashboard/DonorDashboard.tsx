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
import { Card, Badge, Alert, BloodTypeLabel, Button } from '../ui';
import { apiFetch } from '../../lib/api';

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
    note: 'معطي عام لكافة الفصائل (Universal Donor)',
    summary: 'فصيلة نادرة وحيوية تنقذ المصابين في حالات الطوارئ القصوى قبل إجراء فحوص التطابق.',
  },
  O_POS: {
    note: 'الفصيلة الأكثر شيوعاً وطلباً',
    summary: 'تغطي احتياجات شريحة واسعة من المرضى، ويُعتمد عليها أساسياً في بنوك الدم.',
  },
  A_POS: {
    note: 'متوافقة مع فصائل A+ و AB+',
    summary: 'فصيلة مطلوبة تسهم بكفاءة في إمداد غرف العمليات ووحدات العناية المركزة.',
  },
  A_NEG: {
    note: 'معطي لفصائل A و AB (موجب وسالب)',
    summary: 'فصيلة مهمة يمكن نقلها لأصحاب الزمر السالبة والموجبة من نفس الفئة.',
  },
  B_POS: {
    note: 'متوافقة مع فصائل B+ و AB+',
    summary: 'فصيلة أساسية لدعم المرضى وأصحاب الحالات الجراحية المزمنة والطارئة.',
  },
  B_NEG: {
    note: 'معطي لفصائل B و AB (موجب وسالب)',
    summary: 'فصيلة قليلة الانتشار تحظى بأولوية عالية عند حدوث نقص في المخزون.',
  },
  AB_POS: {
    note: 'مستقبل عام من كافة الفصائل (Universal Recipient)',
    summary: 'تستقبل من جميع الزمر، وبلازما دم هذه الفصيلة معطية عامة لجميع المرضى.',
  },
  AB_NEG: {
    note: 'أندر فصائل الدم على الإطلاق',
    summary: 'فصيلة نادرة جداً تمثل صمام أمان حاسم للحالات الطارئة الخاصة.',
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

  // 90 days Medical Eligibility calculation
  let isEligible = true;
  let eligibilityTitle = 'مؤهل للتبرع فوراً';
  let eligibilityNote = 'لا يوجد سجل تبرع سابق مسجل في حسابك؛ صحتك مؤهلة للمشاركة في التبرع.';
  let daysPassed = 90;
  let daysRemaining = 0;
  let progressPercentage = 100;

  if (donor.lastDonationDate) {
    const lastDate = new Date(donor.lastDonationDate);
    daysPassed = Math.floor((Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
    if (daysPassed >= 90) {
      isEligible = true;
      eligibilityTitle = 'مؤهل للتبرع الآن';
      eligibilityNote = `انقضت فترة الأمان الصحية (مر ${daysPassed} يوماً على آخر عملية تبرع).`;
      progressPercentage = 100;
    } else {
      isEligible = false;
      daysRemaining = 90 - daysPassed;
      eligibilityTitle = `فترة راحة بيولوجية (متبقي ${daysRemaining} يوماً)`;
      eligibilityNote = `غير مؤهل مؤقتاً؛ مر ${daysPassed} يوماً فقط من أصل 90 يوماً لحماية صحتك وتجديد مخزونك.`;
      progressPercentage = Math.min(100, Math.max(0, Math.round((daysPassed / 90) * 100)));
    }
  }

  return (
    <div className="space-y-5">
      {/* Bento Grid: 2 columns on desktop, 1 on mobile */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
        {/* ========================================================= */}
        {/* Card A: Blood Group Card (Solid Crimson)                  */}
        {/* ========================================================= */}
        <div className="bg-primary-600 text-white rounded-2xl p-6 sm:p-7 shadow-sm border border-primary-700 flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-white/20">
              <div className="flex items-center gap-2">
                <Droplet className="w-5 h-5 text-white/90 fill-white/20" />
                <h3 className="text-base font-bold text-white tracking-wide">
                  فصيلة الدم المسجلة
                </h3>
              </div>
              <span className="text-xs bg-white/20 text-white px-2.5 py-0.5 rounded-full font-semibold">
                رسمية
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-4 my-2">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center justify-center min-w-[70px] h-[70px] rounded-2xl bg-white text-primary-700 shadow-md">
                  <BloodTypeLabel
                    value={donor.bloodType}
                    className="text-4xl sm:text-5xl font-black tracking-tight"
                  />
                </div>
                <div>
                  <span className="text-xs text-white/80 block font-medium">الرمز المعتمد</span>
                  <span className="text-base font-bold text-white block">
                    {bloodDetails.note}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-white/90 mt-4 leading-relaxed font-normal">
              {bloodDetails.summary}
            </p>
          </div>

          <div className="pt-4 mt-4 border-t border-white/15 text-xs text-white/80 flex items-center gap-1.5 relative z-10">
            <Sparkles className="w-4 h-4 shrink-0 text-white/90" />
            <span>قطرة دم واحدة كفيلة بإحياء نفس وإنقاذ حياة.</span>
          </div>
        </div>

        {/* ========================================================= */}
        {/* Card B: Availability Switch Card                          */}
        {/* ========================================================= */}
        <Card className="p-6 sm:p-7 bg-surface border-border-subtle shadow-card flex flex-col justify-between">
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
                {donor.isAvailable ? 'جاهز للتبرع' : 'غير جاهز مؤقتاً'}
              </Badge>
            </div>

            <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-app border border-border-subtle mb-4">
              <div className="space-y-0.5">
                <span className="text-sm font-bold text-ink block">
                  {donor.isAvailable ? 'حالة الاستعداد مفعلة' : 'حالة الاستعداد متوقفة'}
                </span>
                <span className="text-xs text-ink-helper block leading-relaxed">
                  {donor.isAvailable
                    ? 'يظهر حسابك في عمليات البحث الطارئة لاستقبال نداءات الاستغاثة.'
                    : 'حسابك متوقف مؤقتاً عن استقبال التنبيهات ولا يظهر للمستشفيات.'}
                </span>
              </div>

              {/* Accessible Toggle Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={donor.isAvailable}
                aria-label="تبديل الجاهزية للتبرع بالدم"
                disabled={isUpdating}
                onClick={onToggleAvailability}
                className={`relative inline-flex h-9 w-16 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 items-center p-0.5 ${
                  donor.isAvailable ? 'bg-success-600' : 'bg-slate-300'
                } ${isUpdating ? 'opacity-60 cursor-wait' : ''}`}
              >
                <span
                  className={`pointer-events-none inline-flex items-center justify-center h-7 w-7 rounded-full bg-white shadow-md transition-all duration-200 ease-in-out ${
                    donor.isAvailable ? 'me-7' : 'ms-0'
                  }`}
                >
                  {isUpdating ? (
                    <Loader2 className="w-4 h-4 text-ink-muted animate-spin" />
                  ) : donor.isAvailable ? (
                    <Check className="w-4 h-4 text-success-700 stroke-[3]" />
                  ) : (
                    <X className="w-4 h-4 text-slate-400 stroke-[3]" />
                  )}
                </span>
              </button>
            </div>

            {/* Status Feedback Alert */}
            {statusMessage && (
              <Alert
                variant={
                  statusMessage.includes('خطأ') || statusMessage.includes('فشل')
                    ? 'danger'
                    : 'success'
                }
                role="status"
                aria-live="polite"
                className="text-xs mb-3"
              >
                {statusMessage}
              </Alert>
            )}
          </div>

          <div className="pt-3 border-t border-border-divider text-xs text-ink-helper flex items-start gap-1.5">
            <Info className="w-4 h-4 shrink-0 text-secondary-700 mt-0.5" />
            <span>
              يمكنك إيقاف الجاهزية في أي وقت عند السفر أو المرض أو عدم القدرة المؤقتة على التبرع.
            </span>
          </div>
        </Card>

        {/* ========================================================= */}
        {/* Card C: Time Eligibility Card                            */}
        {/* ========================================================= */}
        <Card className="p-6 sm:p-7 bg-surface border-border-subtle shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-border-divider">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-secondary-700" />
                <h3 className="text-base font-bold text-ink">الأهلية الزمنية للتبرع</h3>
              </div>

              <Badge variant={isEligible ? 'success' : 'warning'} size="md">
                {isEligible ? 'مؤهل حالياً' : 'فترة أمان'}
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

              {/* Progress Bar (90 days interval) */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-ink-muted font-medium">
                  <span>اكتمال فترة الأمان (90 يوماً)</span>
                  <span className="font-bold text-ink">{progressPercentage}%</span>
                </div>
                <div className="w-full h-2.5 bg-surface-muted rounded-full overflow-hidden border border-border-subtle">
                  <div
                    className={`h-full transition-all duration-500 rounded-full ${
                      isEligible ? 'bg-success-600' : 'bg-warning-500'
                    }`}
                    style={{ width: `${progressPercentage}%` }}
                  />
                </div>
              </div>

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

          <div className="pt-4 mt-4 border-t border-border-divider text-xs text-ink-helper leading-relaxed">
            وفق البروتوكولات الطبية المعتمدة، يُشترط انقضاء 90 يوماً بين كل تبرعين متتاليين لضمان استعادة كريات الدم ومخزون الحديد.
          </div>
        </Card>

        {/* ========================================================= */}
        {/* Card D: Profile & Security Card                           */}
        {/* ========================================================= */}
        <Card className="p-6 sm:p-7 bg-surface border-border-subtle shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-border-divider">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-secondary-700" />
                <h3 className="text-base font-bold text-ink">الملف الشخصي والخصوصية</h3>
              </div>

              <span className="text-xs text-secondary-700 bg-secondary-50 font-bold px-2.5 py-0.5 rounded-full border border-secondary-100">
                بيانات آمنة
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
                  رقم هاتفك محمي وسري؛ لا يظهر للمستشفى إلا بعد موافقتك على طلب التبرع.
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

          <div className="pt-4 mt-4 border-t border-border-divider text-xs text-ink-helper">
            بياناتك الشخصية مشفرة ومحمية وفق معايير الخصوصية وحماية بيانات المتبرعين.
          </div>
        </Card>
      </div>
    </div>
  );
};
