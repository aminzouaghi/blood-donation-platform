import { useState, useEffect, useRef, type FC, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Building2,
  Hospital,
  Droplet,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Phone,
  MapPin,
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
import { Button, Input, Alert, Card, CardContent, PasswordRequirements } from '../components/ui';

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
    description: 'منشأة استشفائية لرعاية المرضى وطلب أكياس الدم في الحالات الطارئة.',
    icon: Hospital,
  },
  {
    value: 'CTS',
    title: 'مركز حقن الدم (CTS)',
    description: 'مركز متخصص في جمع وتحضير وحفظ وتوزيع وحدات الدم وتنسيق المخزون.',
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
      setError('الموقع الجغرافي إلزامي لتحديد مسافة تنسيق الإمداد؛ يرجى الضغط على "استخدم موقع المؤسسة الحالي" أو إدخال الإحداثيات يدوياً.');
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
    <div className="min-h-[calc(100vh-5rem)] py-6 sm:py-10 px-4 sm:px-6 lg:px-8 flex justify-center items-center">
      <Card className="w-full max-w-2xl shadow-elevated border-border-subtle bg-surface">
        <CardContent className="p-5 sm:p-10 pt-7 sm:pt-10">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-secondary-50 border border-secondary-200/60 shadow-sm mb-4 mt-1">
              <Building2 className="w-6 h-6 text-secondary-700" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mb-2">
              تسجيل مؤسسة صحية جديدة
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed max-w-md mx-auto text-balance">
              انضمام مستشفى أو مركز حقن دم لشبكة التبرع وتنسيق الإمداد
            </p>
          </div>

          {/* Official Verification Notice Banner */}
          <Alert variant="info" className="mb-6">
            بعد إتمام التسجيل، تخضع المؤسسة لتدقيق المشرف العام قبل تفعيل صلاحيات طلب الدم وإدارة المخزون، لضمان الرسمية والموثوقية.
          </Alert>

          {/* Server Error Summary Banner */}
          {error && (
            <Alert variant="danger" role="alert" aria-live="polite" className="mb-6">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-7">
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
                    htmlFor="org-wilaya"
                    className="text-sm font-semibold text-ink flex items-center justify-between"
                  >
                    <span>
                      الولاية
                      <span className="text-secondary-700 ms-1 font-bold">*</span>
                    </span>
                  </label>

                  <div className="relative flex items-center">
                    <div className="absolute start-3.5 pointer-events-none text-ink-muted flex items-center justify-center">
                      <MapPin className="w-4 h-4" />
                    </div>

                    <select
                      id="org-wilaya"
                      required
                      value={wilayaCode}
                      onChange={(e) => setWilayaCode(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full min-h-[44px] ps-10 pe-10 py-2.5 text-sm rounded-xl bg-surface text-ink border border-border-subtle focus:border-secondary-700 focus:ring-2 focus:ring-secondary-500/20 outline-none transition-all duration-150 appearance-none cursor-pointer"
                    >
                      <option value="">اختر الولاية</option>
                      {wilayas.map((w) => (
                        <option key={w.code} value={w.code}>
                          {w.code} - {w.nameAr}
                        </option>
                      ))}
                    </select>

                    <div className="absolute end-3.5 pointer-events-none text-ink-muted flex items-center justify-center">
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                <Input
                  id="org-phone"
                  type="tel"
                  inputMode="tel"
                  label="رقم الهاتف الإداري"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="مثال: 031885000 أو 0550112233"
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
                      يُستعمل لتحديد المسافة الفعلية بالكيلومتر عند إنشاء واستقبال طلبات الدم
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

              <Input
                id="manager-email"
                type="email"
                name="email"
                label="البريد الإلكتروني المهني للمدير"
                autoComplete="email"
                dir="ltr"
                required
                value={managerEmail}
                onChange={(e) => setManagerEmail(e.target.value)}
                placeholder="manager@hospital.dz"
                helperText="سيكون هذا الحساب هو مدير المؤسسة ويستطيع إضافة الطاقم الطبي بعد التوثيق"
                startIcon={<Mail className="w-4 h-4" />}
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
              className="w-full min-h-[48px] text-base font-bold shadow-secondary mt-2"
              icon={<ShieldCheck className="w-5 h-5" />}
            >
              {isSubmitting ? 'جاري تسجيل المؤسسة...' : 'تسجيل المؤسسة وحساب المدير'}
            </Button>
          </form>

          {/* Bottom Login Link */}
          <div className="mt-8 pt-6 border-t border-border-divider text-center text-sm">
            <span className="text-ink-muted">لديك حساب مدير بالفعل؟ </span>
            <Link
              to="/login"
              className="text-secondary-700 hover:text-secondary-800 font-bold transition-colors hover:underline ms-1"
            >
              تسجيل الدخول
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
