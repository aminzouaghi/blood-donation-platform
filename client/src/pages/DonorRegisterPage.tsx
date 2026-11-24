import { useState, useEffect, type FC, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Droplet,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Phone,
  MapPin,
  LocateFixed,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  UserPlus,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BloodType, Wilaya } from '../types/auth';
import { apiFetch } from '../lib/api';
import { toArabicError } from '../lib/errors';
import { Button, Input, Alert, BloodTypePicker, Card, CardContent, PasswordRequirements } from '../components/ui';

export const DonorRegisterPage: FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [bloodType, setBloodType] = useState<BloodType>('O_POS');
  const [wilayaCode, setWilayaCode] = useState<number | ''>('');
  const [wilayas, setWilayas] = useState<Wilaya[]>([]);
  const [phone, setPhone] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);

  // Geolocation state
  const [geoState, setGeoState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [geoMessage, setGeoMessage] = useState<string>('');
  const [isManualCoordsOpen, setIsManualCoordsOpen] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { registerDonor } = useAuth();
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
      setGeoMessage('خاصية تحديد الموقع الجغرافي غير مدعومة في متصفحك. يرجى إدخال الإحداثيات يدوياً أو اختيار ولايتك.');
      setIsManualCoordsOpen(true);
      return;
    }

    setGeoState('loading');
    setGeoMessage('جاري تحديد الإحداثيات الجغرافية عبر الأقمار الصناعية...');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Save original full-precision coordinates directly
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setGeoState('success');
      },
      (err) => {
        setGeoState('error');
        let msg = 'تعذر الوصول للإحداثيات التلقائية؛ يرجى فتح قسم "إدخال الإحداثيات يدوياً" أدناه وإدخالها.';
        if (err.code === err.PERMISSION_DENIED) {
          msg = 'تم رفض إذن الوصول للموقع. يمكنك السماح به من شريط العنوان أو استخدام قسم "إدخال الإحداثيات يدوياً" أدناه.';
        } else if (err.code === err.TIMEOUT) {
          msg = 'استغرق تحديد الموقع وقتاً طويلاً. يرجى إعادة المحاولة أو إدخال الإحداثيات يدوياً.';
        }
        setGeoMessage(msg);
        setIsManualCoordsOpen(true);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Password rules validation
  const hasMinLength = password.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(password) || /[\u0600-\u06FF]/.test(password);
  const hasNumber = /[0-9]/.test(password);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!wilayaCode || Number(wilayaCode) === 0) {
      setError('يرجى اختيار الولاية من القائمة.');
      return;
    }

    if (!phone.trim()) {
      setError('يرجى إدخال رقم الهاتف النقال.');
      return;
    }

    // Coordinates are required by the system to locate nearest emergency requests
    if (lat === null || lng === null || isNaN(Number(lat)) || isNaN(Number(lng))) {
      setError('الموقع الجغرافي إلزامي لتحديد نطاق الإشعارات؛ يرجى الضغط على "استخدم موقعي الحالي" أو إدخال الإحداثيات يدوياً.');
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

    if (!hasMinLength || !hasLetter || !hasNumber) {
      setError('يرجى استيفاء شروط كلمة المرور (8 أحرف على الأقل تحتوي حروفاً وأرقاماً).');
      return;
    }

    setIsSubmitting(true);

    try {
      await registerDonor({
        email,
        password,
        bloodType,
        wilayaCode: Number(wilayaCode),
        phone,
        lat: parsedLat,
        lng: parsedLng,
      });

      navigate('/dashboard');
    } catch (err: any) {
      setError(toArabicError(err, 'حدث خطأ أثناء تسجيل حساب المتبرع.'));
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
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-primary-50 border border-primary-200/60 shadow-sm mb-4 mt-1">
              <Droplet className="w-6 h-6 text-primary-600 fill-primary-600" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mb-2">
              تسجيل متبرع جديد
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed max-w-md mx-auto text-balance">
              انضم لشبكة التبرع بالدم وساهم في إنقاذ الأرواح في ولايتك والولايات المجاورة
            </p>
          </div>

          {/* Error Summary Banner with accessibility live region */}
          {error && (
            <Alert variant="danger" role="alert" aria-live="polite" className="mb-6">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-7">
            {/* 1. Account Details Section */}
            <div className="space-y-4">
              <div className="pb-2 border-b border-border-divider">
                <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-primary-600" />
                  بيانات الحساب الأساسية
                </h3>
              </div>

              <Input
                id="donor-email"
                type="email"
                name="email"
                label="البريد الإلكتروني"
                autoComplete="email"
                dir="ltr"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="donor@example.dz"
                startIcon={<Mail className="w-4 h-4" />}
              />

              <div>
                <Input
                  id="donor-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  label="كلمة المرور"
                  autoComplete="new-password"
                  dir="ltr"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  startIcon={<Lock className="w-4 h-4" />}
                  endIcon={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      className="p-1.5 rounded-lg hover:bg-surface-muted text-ink-muted hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  }
                />

                <PasswordRequirements password={password} />
              </div>
            </div>

            {/* 2. Medical Info Section: Blood Type */}
            <div className="space-y-4 pt-2">
              <div className="pb-2 border-b border-border-divider">
                <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-primary-600" />
                  المعلومات الطبية
                </h3>
              </div>

              <BloodTypePicker
                value={bloodType}
                onChange={setBloodType}
                required
              />
            </div>

            {/* 3. Location & Contact Section */}
            <div className="space-y-4 pt-2">
              <div className="pb-2 border-b border-border-divider">
                <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-primary-600" />
                  بيانات الاتصال والموقع
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="donor-phone"
                  type="tel"
                  inputMode="tel"
                  label="رقم الهاتف النقال"
                  required
                  pattern="^(0|\+213)[5-7][0-9]{8}$"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0550112233"
                  helperText="لا يظهر للمستشفى إلا بعد قبولك للطلب"
                  startIcon={<Phone className="w-4 h-4" />}
                />

                {/* Wilaya Select */}
                <div className="w-full flex flex-col gap-1.5">
                  <label
                    htmlFor="donor-wilaya"
                    className="text-sm font-semibold text-ink flex items-center justify-between"
                  >
                    <span>
                      الولاية
                      <span className="text-primary-600 ms-1 font-bold">*</span>
                    </span>
                  </label>

                  <div className="relative flex items-center">
                    <div className="absolute start-3.5 pointer-events-none text-ink-muted flex items-center justify-center">
                      <MapPin className="w-4 h-4" />
                    </div>

                    <select
                      id="donor-wilaya"
                      required
                      value={wilayaCode}
                      onChange={(e) => setWilayaCode(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full min-h-[44px] ps-10 pe-10 py-2.5 text-sm rounded-xl bg-surface text-ink border border-border-subtle focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all duration-150 appearance-none cursor-pointer"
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
              </div>

              {/* Geographic Coordinates Card */}
              <div className="p-4 rounded-2xl bg-app border border-border-subtle space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-ink mb-0.5">
                      الموقع الجغرافي للتنبيه الذكي
                    </h4>
                    <p className="text-xs text-ink-helper leading-relaxed">
                      يُستعمل لتحديد نطاق الإشعارات حسب المسافة الفعلية بالكيلومتر
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={handleDetectLocation}
                    isLoading={geoState === 'loading'}
                    icon={<LocateFixed className="w-4 h-4 text-primary-600 shrink-0" />}
                    className="shrink-0 min-h-[44px] px-4 text-sm font-semibold bg-surface border-border-subtle hover:border-primary-300 shadow-sm"
                  >
                    استخدم موقعي الحالي
                  </Button>
                </div>

                {/* Geolocation feedback message */}
                {geoState === 'success' && lat !== null && lng !== null ? (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl text-xs font-medium bg-success-50 text-success-800 border border-success-200">
                    <CheckCircle2 className="w-4 h-4 text-success-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">
                      تم تحديد موقعك بدقة بنجاح (خط العرض <bdi dir="ltr">{lat.toFixed(4)}</bdi> · خط الطول <bdi dir="ltr">{lng.toFixed(4)}</bdi>)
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
                    className="flex items-center justify-between w-full text-xs font-bold text-ink-helper hover:text-ink transition-colors py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded"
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
                        <label htmlFor="manual-lat" className="text-xs font-medium text-ink-helper mb-1 block">
                          خط العرض (Latitude)
                        </label>
                        <input
                          id="manual-lat"
                          type="number"
                          step="any"
                          min={-90}
                          max={90}
                          value={lat ?? ''}
                          onChange={(e) => {
                            const val = e.target.value === '' ? null : parseFloat(e.target.value.replace(',', '.'));
                            setLat(val === null || isNaN(val) ? null : val);
                          }}
                          placeholder="36.3650"
                          className="w-full min-h-[40px] px-3 py-2 text-xs rounded-xl bg-surface text-ink border border-border-subtle focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20 outline-none"
                        />
                      </div>

                      <div>
                        <label htmlFor="manual-lng" className="text-xs font-medium text-ink-helper mb-1 block">
                          خط الطول (Longitude)
                        </label>
                        <input
                          id="manual-lng"
                          type="number"
                          step="any"
                          min={-180}
                          max={180}
                          value={lng ?? ''}
                          onChange={(e) => {
                            const val = e.target.value === '' ? null : parseFloat(e.target.value.replace(',', '.'));
                            setLng(val === null || isNaN(val) ? null : val);
                          }}
                          placeholder="6.6147"
                          className="w-full min-h-[40px] px-3 py-2 text-xs rounded-xl bg-surface text-ink border border-border-subtle focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20 outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              className="w-full min-h-[48px] text-base font-bold shadow-primary mt-2"
              icon={<UserPlus className="w-5 h-5" />}
            >
              {isSubmitting ? 'جاري إنشاء الحساب...' : 'تسجيل الملف'}
            </Button>
          </form>

          {/* Bottom Login Link */}
          <div className="mt-8 pt-6 border-t border-border-divider text-center text-sm">
            <span className="text-ink-muted">لديك حساب بالفعل؟ </span>
            <Link
              to="/login"
              className="text-primary-600 hover:text-primary-700 font-bold transition-colors hover:underline ms-1"
            >
              تسجيل الدخول
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
