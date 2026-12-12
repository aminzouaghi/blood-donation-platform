import { useState, useEffect, useRef, type FC, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Building2,
  Hospital,
  Droplet,
  Lock,
  Eye,
  EyeOff,
  Phone,
  LocateFixed,
  Check,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { OrganizationType, Wilaya, AuthResponse } from '../types/auth';
import { apiFetch } from '../lib/api';
import { toArabicError } from '../lib/errors';
import { Button, Input, Alert, PasswordRequirements, WilayaSelect, EmailVerificationField, LegalLinksNotice } from '../components/ui';
import nabdLogo from '../assets/nabd-logo.png';

interface OrgTypeOption {
  value: OrganizationType;
  title: string;
  description: string;
  icon: typeof Hospital;
}

const ORG_TYPE_OPTIONS: OrgTypeOption[] = [
  {
    value: 'HOSPITAL',
    title: 'مستشفى',
    description: 'منشأة استشفائية عمومية أو متخصصة لرعاية المرضى.',
    icon: Hospital,
  },
  {
    value: 'CTS',
    title: 'مركز حقن الدم (CTS)',
    description: 'مركز متخصص في جمع وتحضير وحفظ وحدات الدم.',
    icon: Droplet,
  },
];

export const OrgRegisterPage: FC = () => {
  const [name, setName] = useState('');
  const [type, setType] = useState<OrganizationType>('HOSPITAL');
  const [wilayaCode, setWilayaCode] = useState<number | ''>('');
  const [wilayas, setWilayas] = useState<Wilaya[]>([]);
  const [phone, setPhone] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);

  // Manager credentials
  const [managerEmail, setManagerEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [managerPassword, setManagerPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Geolocation state
  const [geoState, setGeoState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [geoMessage, setGeoMessage] = useState<string>('');
  const [isManualCoordsOpen, setIsManualCoordsOpen] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const orgTypeContainerRef = useRef<HTMLDivElement>(null);
  const { refreshUser } = useAuth();
  const navigate = useNavigate();

  // Load wilayas
  useEffect(() => {
    apiFetch<{ wilayas: Wilaya[] }>('/wilayas')
      .then((res) => {
        if (res.wilayas && res.wilayas.length > 0) {
          setWilayas(res.wilayas);
        }
      })
      .catch((err) => {
        console.warn('Could not load wilayas from server, using local fallback:', err);
        setWilayas([
          { code: 25, name: 'Constantine', nameAr: 'قسنطينة' },
          { code: 43, name: 'Mila', nameAr: 'ميلة' },
          { code: 21, name: 'Skikda', nameAr: 'سكيكدة' },
        ]);
      });
  }, []);

  // Browser Geolocation
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGeoState('error');
      setGeoMessage('خاصية تحديد الموقع غير مدعومة في متصفحك. يرجى إدخال الإحداثيات يدوياً عبر القسم أدناه.');
      setIsManualCoordsOpen(true);
      return;
    }

    setGeoState('loading');
    setGeoMessage('جاري تحديد الإحداثيات الجغرافية لمقر المؤسسة عبر الأقمار الصناعية...');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Save original full-precision coordinates directly
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setGeoState('success');
      },
      (err) => {
        setGeoState('error');
        let msg = 'تعذر الوصول للإحداثيات التلقائية؛ يرجى إدخالها يدويًا عبر قسم "إدخال الإحداثيات يدوياً" أدناه.';
        if (err.code === err.PERMISSION_DENIED) {
          msg = 'تم رفض إذن الوصول للموقع. يمكنك السماح به من المتصفح أو فتح قسم "إدخال الإحداثيات يدويًا" أدناه.';
        } else if (err.code === err.TIMEOUT) {
          msg = 'استغرق تحديد الموقع وقتاً طويلاً. يرجى إعادة المحاولة أو إدخال الإحداثيات يدوياً.';
        }
        setGeoMessage(msg);
        setIsManualCoordsOpen(true);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Keyboard navigation for Org Type Radiogroup
  const handleOrgTypeKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let targetIndex = -1;
    const total = ORG_TYPE_OPTIONS.length;

    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      targetIndex = (currentIndex + 1) % total;
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      targetIndex = (currentIndex - 1 + total) % total;
    }

    if (targetIndex >= 0) {
      const nextType = ORG_TYPE_OPTIONS[targetIndex].value;
      setType(nextType);
      const buttons = orgTypeContainerRef.current?.querySelectorAll<HTMLButtonElement>('button[role="radio"]');
      buttons?.[targetIndex]?.focus();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || name.trim().length < 3) {
      setError('اسم المؤسسة يجب أن يكون 3 أحرف على الأقل.');
      return;
    }

    if (!wilayaCode || Number(wilayaCode) === 0) {
      setError('يرجى اختيار الولاية من القائمة.');
      return;
    }

    if (!phone.trim()) {
      setError('يرجى إدخال رقم الهاتف الإداري للمؤسسة.');
      return;
    }

    // Coordinates are required by the system
    if (lat === null || lng === null || isNaN(Number(lat)) || isNaN(Number(lng))) {
      setError('الموقع الجغرافي إلزامي لتسجيل المؤسسة الصحية؛ يرجى الضغط على "استخدم موقع المؤسسة الحالي" أو إدخال الإحداثيات يدوياً.');
      setIsManualCoordsOpen(true);
      return;
    }

    const parsedLat = Number(lat);
    const parsedLng = Number(lng);

    if (parsedLat < 18 || parsedLat > 38) {
      setError('خط العرض يجب أن يكون ضمن النطاق الجغرافي للجزائر (بين 18 و 38).');
      setIsManualCoordsOpen(true);
      return;
    }

    if (parsedLng < -9 || parsedLng > 12) {
      setError('خط الطول يجب أن يكون ضمن النطاق الجغرافي للجزائر (بين -9 و 12).');
      setIsManualCoordsOpen(true);
      return;
    }

    if (!/^\d{6}$/.test(verificationCode.trim())) {
      setError('يرجى إرسال رمز التحقق إلى البريد الإلكتروني للمدير وإدخال الرمز المكون من 6 أرقام.');
      return;
    }

    // Password validation rules
    const hasMinLength = managerPassword.length >= 8;
    const hasLetter = /[a-zA-Z]/.test(managerPassword) || /[\u0600-\u06FF]/.test(managerPassword);
    const hasNumber = /[0-9]/.test(managerPassword);

    if (!hasMinLength || !hasLetter || !hasNumber) {
      setError('يرجى استيفاء شروط كلمة مرور المدير (8 أحرف على الأقل تحتوي حروفاً وأرقاماً).');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await apiFetch<AuthResponse>('/organizations/register', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          type,
          wilayaCode: Number(wilayaCode),
          lat: parsedLat,
          lng: parsedLng,
          phone: phone.trim(),
          managerEmail: managerEmail.trim(),
          verificationCode: verificationCode.trim(),
          managerPassword,
        }),
      });

      // Save token and refresh user context
      localStorage.setItem('blood_network_token', res.token);
      await refreshUser();
      navigate('/dashboard');
    } catch (err: any) {
      setError(toArabicError(err, 'حدث خطأ أثناء تسجيل المؤسسة الصحية.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center py-4 px-3 sm:py-6 sm:px-4">
      <div className="w-full max-w-[780px] bg-surface rounded-2xl border border-border-subtle/80 shadow-card grid grid-cols-1 lg:grid-cols-[240px_1fr]">
        {/* Identity & Mission Panel (Right in RTL on desktop, compact top banner on mobile) */}
        <div className="bg-primary-800 text-white rounded-t-2xl lg:rounded-s-2xl lg:rounded-e-none">
          <div className="relative overflow-hidden rounded-t-2xl lg:rounded-s-2xl lg:rounded-e-none p-4 sm:p-5 lg:sticky lg:top-[84px] lg:h-[calc(100vh-7.5rem)] lg:min-h-[400px] lg:max-h-[500px] flex flex-col justify-between gap-3.5">
            {/* Decorative concentric circular rings (bottom-left in RTL) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 280 280"
              fill="none"
              className="hidden lg:block pointer-events-none select-none absolute bottom-0 end-0 w-40 h-40 text-white/10"
            >
              <circle cx="30" cy="250" r="130" stroke="currentColor" strokeWidth="1.25" />
              <circle cx="30" cy="250" r="205" stroke="currentColor" strokeWidth="1.25" />
            </svg>

          {/* Brand Header */}
          <div className="relative z-10 flex items-center gap-2.5 lg:flex-col lg:items-start lg:gap-2">
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center justify-center rounded-lg bg-white px-2 py-1 border border-white/20 shrink-0">
                <img
                  src={nabdLogo}
                  alt="نبض"
                  className="h-5 sm:h-6 w-auto object-contain"
                />
              </div>
              <span className="hidden lg:inline-block text-[11px] font-medium tracking-wide text-primary-200">
                نبض / NABD
              </span>
            </div>

            <div className="space-y-1 lg:space-y-1.5">
              <h2 className="hidden lg:block text-xl lg:text-2xl font-extrabold tracking-tight text-white leading-snug text-balance">
                رعاية متصلة،
                <br />
                استجابة أفضل.
              </h2>
              <p className="text-xs text-primary-100 font-normal leading-relaxed text-balance">
                أدر مخزون الدم، ونسّق الاحتياج، وتعاون مع المؤسسات ضمن شبكة واحدة.
              </p>
            </div>
          </div>

          {/* Middle Inner Card: Lighter burgundy surface (primary-700) */}
          <div className="hidden lg:block relative z-10 rounded-xl bg-primary-700 border border-white/10 p-3">
            <p className="text-xs font-bold text-white leading-relaxed text-balance mb-1">
              شبكة موثوقة. أثر مشترك.
            </p>
            <p className="text-[11px] text-primary-100 font-normal leading-relaxed text-balance">
              نربط المتبرعين والمؤسسات الصحية لتسهيل الوصول إلى الدم عند الحاجة.
            </p>
          </div>

          {/* Bottom Value Props: Clean numbered list (01, 02, 03) */}
          <div className="hidden lg:flex lg:flex-col space-y-2 relative z-10">
            <div className="flex items-baseline gap-2">
              <span className="text-[11px] font-bold text-primary-200 tabular-nums shrink-0">01</span>
              <span className="text-xs font-semibold text-white">تواصل أقرب</span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-[11px] font-bold text-primary-200 tabular-nums shrink-0">02</span>
              <span className="text-xs font-semibold text-white">خصوصية محفوظة</span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-[11px] font-bold text-primary-200 tabular-nums shrink-0">03</span>
              <span className="text-xs font-semibold text-white">عطاء يصنع الفرق</span>
            </div>

            <p className="pt-1.5 text-[11px] text-primary-200/90 leading-relaxed">
              لا نجمع أي بيانات طبية خاصة بالمرضى.
            </p>
          </div>
          </div>
        </div>

        {/* Form Panel (Left in RTL on desktop, flush with side panel) */}
        <div className="p-5 sm:p-6 flex flex-col justify-center">
          {/* Header */}
          <div className="mb-4">
            <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight mb-1">
              تسجيل مؤسسة صحية جديدة
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed text-balance">
              انضمام مستشفى أو مركز حقن دم لشبكة التبرع
            </p>
          </div>

          {/* Official Verification Notice Banner */}
          <Alert variant="info" className="mb-4">
            بعد إتمام التسجيل، تخضع المؤسسة لتدقيق المشرف العام قبل اعتمادها وتفعيل حسابها، لضمان الرسمية والموثوقية.
          </Alert>

          {/* Server Error Summary Banner */}
          {error && (
            <Alert variant="danger" role="alert" aria-live="polite" className="mb-4">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 1. Organization Data Section */}
            <div className="space-y-4">
              <div className="pb-2 border-b border-border-divider">
                <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-secondary-700" />
                  بيانات المؤسسة
                </h3>
              </div>

              <Input
                id="org-name"
                type="text"
                label="اسم المؤسسة الرسمي"
                required
                minLength={3}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: المؤسسة العمومية الاستشفائية ديدوش مراد"
                startIcon={<Building2 className="w-4 h-4" />}
              />

              {/* Organization Type Radiogroup Cards */}
              <div className="w-full flex flex-col gap-2">
                <label className="text-sm font-semibold text-ink flex items-center justify-between">
                  <span>
                    نوع المؤسسة الصحية
                    <span className="text-secondary-700 ms-1 font-bold">*</span>
                  </span>
                  <span className="text-xs text-ink-muted font-normal">اختر تصنيف المنشأة</span>
                </label>

                <div
                  ref={orgTypeContainerRef}
                  role="radiogroup"
                  aria-label="نوع المؤسسة الصحية"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {ORG_TYPE_OPTIONS.map((opt, idx) => {
                    const isSelected = type === opt.value;
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        tabIndex={isSelected ? 0 : -1}
                        onClick={() => setType(opt.value)}
                        onKeyDown={(e) => handleOrgTypeKeyDown(e, idx)}
                        className={`min-h-[72px] p-4 rounded-2xl border text-start flex items-start gap-3 transition-all duration-150 outline-none select-none active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-secondary-500 focus-visible:ring-offset-2 ${
                          isSelected
                            ? 'bg-secondary-50 border-secondary-700 shadow-sm ring-1 ring-secondary-700'
                            : 'bg-surface border-border-subtle hover:bg-app hover:border-secondary-300'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? 'bg-secondary-700 text-white shadow-sm'
                              : 'bg-surface-muted text-ink-muted'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="text-sm font-bold text-ink">
                              {opt.title}
                            </span>
                            {isSelected && (
                              <span className="w-4 h-4 rounded-full bg-secondary-700 text-white flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-ink-muted leading-relaxed">
                            {opt.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wilaya & Phone Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Wilaya Select */}
                <div className="w-full flex flex-col gap-1.5">
                  <label
                    id="org-wilaya-label"
                    htmlFor="org-wilaya"
                    className="text-sm font-semibold text-ink flex items-center justify-between"
                  >
                    <span>
                      الولاية
                      <span className="text-secondary-700 ms-1 font-bold">*</span>
                    </span>
                  </label>

                  <WilayaSelect
                    id="org-wilaya"
                    labelledBy="org-wilaya-label"
                    value={wilayaCode}
                    onChange={setWilayaCode}
                    options={wilayas}
                    required
                    accent="secondary"
                  />
                </div>

                <Input
                  id="org-phone"
                  type="tel"
                  inputMode="tel"
                  label="رقم الهاتف الإداري"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="031885000 / 0550112233"
                  helperText="رقم الهاتف الثابت أو الإداري للمؤسسة"
                  startIcon={<Phone className="w-4 h-4" />}
                />
              </div>
            </div>

            {/* 2. Location Section */}
            <div className="space-y-4 pt-2">
              <div className="pb-2 border-b border-border-divider">
                <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-secondary-700" />
                  الموقع
                </h3>
              </div>

              <div className="p-4 rounded-2xl bg-app border border-border-subtle space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-ink mb-0.5">
                      الموقع الجغرافي لمقر المؤسسة
                    </h4>
                    <p className="text-xs text-ink-helper leading-relaxed">
                      يُستعمل لتحديد مقر المؤسسة وحساب المسافة بالكيلومتر
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={handleDetectLocation}
                    isLoading={geoState === 'loading'}
                    icon={<LocateFixed className="w-4 h-4 text-secondary-700 shrink-0" />}
                    className="shrink-0 min-h-[44px] px-4 text-sm font-semibold bg-surface border-border-subtle hover:border-secondary-300 shadow-sm"
                  >
                    استخدم موقع المؤسسة الحالي
                  </Button>
                </div>

                {/* Geolocation feedback message */}
                {geoState === 'success' && lat !== null && lng !== null ? (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl text-xs font-medium bg-success-50 text-success-800 border border-success-200">
                    <CheckCircle2 className="w-4 h-4 text-success-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">
                      تم تحديد إحداثيات المؤسسة بنجاح (خط العرض <bdi dir="ltr">{lat.toFixed(4)}</bdi> · خط الطول <bdi dir="ltr">{lng.toFixed(4)}</bdi>)
                    </span>
                  </div>
                ) : geoMessage ? (
                  <div
                    className={`flex items-start gap-2 p-2.5 rounded-xl text-xs font-medium ${
                      geoState === 'error'
                        ? 'bg-amber-50 text-amber-900 border border-amber-200'
                        : 'bg-info-50 text-info-800 border border-info-200'
                    }`}
                  >
                    {geoState === 'error' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <Loader2 className="w-4 h-4 text-info-600 shrink-0 animate-spin mt-0.5" />
                    )}
                    <span className="leading-relaxed">{geoMessage}</span>
                  </div>
                ) : null}

                {/* Collapsible Manual Coordinates Section */}
                <div className="pt-2 border-t border-border-divider">
                  <button
                    type="button"
                    onClick={() => setIsManualCoordsOpen((prev) => !prev)}
                    className="flex items-center justify-between w-full text-xs font-bold text-ink-helper hover:text-ink transition-colors py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 rounded"
                    aria-expanded={isManualCoordsOpen}
                  >
                    <span>إدخال الإحداثيات يدوياً (اختياري)</span>
                    {isManualCoordsOpen ? (
                      <ChevronUp className="w-4 h-4 text-ink-helper" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-ink-helper" />
                    )}
                  </button>

                  {isManualCoordsOpen && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 animate-in fade-in duration-150">
                      <div>
                        <label htmlFor="org-lat" className="text-xs font-medium text-ink-helper mb-1 block">
                          خط العرض (Latitude)
                        </label>
                        <input
                          id="org-lat"
                          type="number"
                          step="any"
                          min={-90}
                          max={90}
                          value={lat ?? ''}
                          onChange={(e) => {
                            const val = e.target.value === '' ? null : parseFloat(e.target.value.replace(',', '.'));
                            setLat(val === null || isNaN(val) ? null : val);
                          }}
                          placeholder="36.3622"
                          className="w-full min-h-[40px] px-3 py-2 text-xs rounded-xl bg-surface text-ink border border-border-subtle focus:border-secondary-700 focus:ring-2 focus:ring-secondary-500/20 outline-none"
                        />
                      </div>

                      <div>
                        <label htmlFor="org-lng" className="text-xs font-medium text-ink-helper mb-1 block">
                          خط الطول (Longitude)
                        </label>
                        <input
                          id="org-lng"
                          type="number"
                          step="any"
                          min={-180}
                          max={180}
                          value={lng ?? ''}
                          onChange={(e) => {
                            const val = e.target.value === '' ? null : parseFloat(e.target.value.replace(',', '.'));
                            setLng(val === null || isNaN(val) ? null : val);
                          }}
                          placeholder="6.6210"
                          className="w-full min-h-[40px] px-3 py-2 text-xs rounded-xl bg-surface text-ink border border-border-subtle focus:border-secondary-700 focus:ring-2 focus:ring-secondary-500/20 outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 3. Manager Account Section */}
            <div className="space-y-4 pt-2">
              <div className="pb-2 border-b border-border-divider">
                <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-secondary-700" />
                  حساب مدير المؤسسة
                </h3>
              </div>

              <EmailVerificationField
                id="manager-email"
                email={managerEmail}
                onEmailChange={setManagerEmail}
                verificationCode={verificationCode}
                onVerificationCodeChange={setVerificationCode}
                purpose="REGISTER_ORG"
                label="البريد الإلكتروني المهني للمدير"
                placeholder="manager@hospital.dz"
                helperText="سيكون هذا الحساب هو مدير المؤسسة ويستطيع إضافة الطاقم الطبي بعد التوثيق"
                variant="secondary"
                onError={setError}
              />

              <div>
                <Input
                  id="manager-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  label="كلمة المرور"
                  autoComplete="new-password"
                  dir="ltr"
                  required
                  value={managerPassword}
                  onChange={(e) => setManagerPassword(e.target.value)}
                  placeholder="••••••••"
                  startIcon={<Lock className="w-4 h-4" />}
                  endIcon={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      className="p-1.5 rounded-lg hover:bg-surface-muted text-ink-muted hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  }
                />

                {/* Reusable Password Requirements Checklist */}
                <PasswordRequirements password={managerPassword} />
              </div>
            </div>

            {/* Submit Button (Secondary theme) */}
            <Button
              type="submit"
              variant="secondary"
              size="lg"
              isLoading={isSubmitting}
              className="w-full min-h-[48px] text-base font-bold shadow-none mt-2"
              icon={<ShieldCheck className="w-5 h-5" />}
            >
              {isSubmitting ? 'جاري تسجيل المؤسسة...' : 'تسجيل المؤسسة وحساب المدير'}
            </Button>

            <LegalLinksNotice mode="register" accent="secondary" />
          </form>

          {/* Bottom Login Link */}
          <div className="mt-6 pt-6 border-t border-border-divider text-center text-sm">
            <span className="text-ink-muted">لديك حساب مدير بالفعل؟ </span>
            <Link
              to="/login"
              className="text-secondary-700 hover:text-secondary-800 font-bold transition-colors hover:underline ms-1"
            >
              تسجيل الدخول
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
