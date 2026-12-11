import { useState, useEffect, type FC, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MapPin,
  Phone,
  ShieldCheck,
  Pencil,
  LocateFixed,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  Mail,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import type { DonorProfile, Wilaya } from '../../types/auth';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';
import { toArabicError } from '../../lib/errors';
import { Alert, Button, Card, Input, WilayaSelect } from '../ui';
import { ChangePasswordSection } from './ChangePasswordSection';

interface DonorProfileCardProps {
  donor: DonorProfile;
  wilayaDisplay: string;
  algeriaWilayas: Record<number, string>;
}

const ALGERIAN_MOBILE_REGEX = /^(?:\+213|00213|0)(5|6|7)[0-9]{8}$/;

export const DonorProfileCard: FC<DonorProfileCardProps> = ({
  donor,
  wilayaDisplay,
  algeriaWilayas,
}) => {
  const { updateDonorProfile, deleteDonorAccount } = useAuth();
  const navigate = useNavigate();

  const [isEditing, setIsEditing] = useState(false);
  const [wilayas, setWilayas] = useState<Wilaya[]>(() =>
    Object.entries(algeriaWilayas).map(([code, nameAr]) => ({
      code: Number(code),
      name: nameAr,
      nameAr,
    }))
  );

  const [wilayaCode, setWilayaCode] = useState<number | ''>(donor.wilayaCode);
  const [phone, setPhone] = useState(donor.phone);
  const [lat, setLat] = useState<number | null>(donor.lat ?? null);
  const [lng, setLng] = useState<number | null>(donor.lng ?? null);

  const [geoState, setGeoState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [geoMessage, setGeoMessage] = useState('');
  const [isManualCoordsOpen, setIsManualCoordsOpen] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isTogglingEmailAlerts, setIsTogglingEmailAlerts] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDeleteAccount = async () => {
    setDeleteError(null);
    setIsDeletingAccount(true);
    try {
      const res = await deleteDonorAccount();
      navigate('/login', {
        replace: true,
        state: {
          accountDeletedSuccess: true,
          permanentDeleteAt: res.permanentDeleteAt,
        },
      });
    } catch (err: any) {
      setDeleteError(toArabicError(err, 'تعذر حذف الحساب. يرجى المحاولة لاحقاً.'));
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const emailAlertsEnabled = donor.emailAlertsEnabled ?? true;

  const handleToggleEmailAlerts = async () => {
    if (isTogglingEmailAlerts) return;
    setError(null);
    setSuccessMsg(null);
    setIsTogglingEmailAlerts(true);
    const nextValue = !emailAlertsEnabled;
    try {
      await updateDonorProfile({ emailAlertsEnabled: nextValue });
      setSuccessMsg(
        nextValue
          ? 'تم تفعيل تنبيهات طلبات الدم عبر البريد الإلكتروني.'
          : 'تم إيقاف تنبيهات طلبات الدم عبر البريد الإلكتروني.'
      );
    } catch (err: any) {
      setError(toArabicError(err, 'تعذر تحديث تفضيل تنبيهات البريد الإلكتروني.'));
    } finally {
      setIsTogglingEmailAlerts(false);
    }
  };

  useEffect(() => {
    apiFetch<{ wilayas: Wilaya[] }>('/wilayas')
      .then((res) => {
        if (res.wilayas && res.wilayas.length > 0) {
          setWilayas(res.wilayas);
        }
      })
      .catch(() => {
        // Fallback already initialized from algeriaWilayas
      });
  }, []);

  const resetFormFromDonor = () => {
    setWilayaCode(donor.wilayaCode);
    setPhone(donor.phone);
    setLat(donor.lat ?? null);
    setLng(donor.lng ?? null);
    setGeoState('idle');
    setGeoMessage('');
    setIsManualCoordsOpen(false);
    setError(null);
  };

  const handleStartEdit = () => {
    resetFormFromDonor();
    setSuccessMsg(null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    resetFormFromDonor();
    setIsEditing(false);
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGeoState('error');
      setGeoMessage('خاصية تحديد الموقع الجغرافي غير مدعومة في متصفحك. يمكنك إدخال الإحداثيات يدوياً.');
      setIsManualCoordsOpen(true);
      return;
    }

    setGeoState('loading');
    setGeoMessage('جاري تحديد موقعك الحالي...');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setGeoState('success');
        setGeoMessage('تم تحديث الإحداثيات الجغرافية بنجاح.');
      },
      () => {
        setGeoState('error');
        setGeoMessage('تعذر الوصول للموقع تلقائياً؛ يمكنك إدخال الإحداثيات يدوياً أدناه.');
        setIsManualCoordsOpen(true);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!wilayaCode || Number(wilayaCode) < 1 || Number(wilayaCode) > 58) {
      setError('يرجى اختيار الولاية من القائمة.');
      return;
    }

    const trimmedPhone = phone.trim();
    if (!ALGERIAN_MOBILE_REGEX.test(trimmedPhone)) {
      setError('رقم هاتف نقال جزائري غير صالح (مثال: 0550112233 أو +213550112233).');
      return;
    }

    const payload: {
      wilayaCode: number;
      phone: string;
      lat?: number;
      lng?: number;
    } = {
      wilayaCode: Number(wilayaCode),
      phone: trimmedPhone,
    };

    if (lat !== null || lng !== null) {
      if (lat === null || lng === null || isNaN(Number(lat)) || isNaN(Number(lng))) {
        setError('يرجى إدخال كل من خط العرض وخط الطول أو تركهما كما هما.');
        return;
      }
      if (lat < 18 || lat > 38) {
        setError('خط العرض يجب أن يكون ضمن النطاق الجغرافي للجزائر (بين 18 و 38).');
        setIsManualCoordsOpen(true);
        return;
      }
      if (lng < -9 || lng > 12) {
        setError('خط الطول يجب أن يكون ضمن النطاق الجغرافي للجزائر (بين -9 و 12).');
        setIsManualCoordsOpen(true);
        return;
      }
      payload.lat = Number(lat);
      payload.lng = Number(lng);
    }

    setIsSaving(true);
    try {
      await updateDonorProfile(payload);
      setIsEditing(false);
      setSuccessMsg('تم تحديث معلومات ملفك الشخصي بنجاح.');
    } catch (err: any) {
      setError(toArabicError(err, 'حدث خطأ أثناء حفظ التعديلات.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="p-6 sm:p-7 bg-surface border-border-subtle shadow-card flex flex-col justify-between gap-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-border-divider">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-secondary-700" />
            <h3 className="text-base font-bold text-ink">الملف الشخصي والخصوصية</h3>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-secondary-700 bg-secondary-50 font-bold px-2.5 py-0.5 rounded-full border border-secondary-100">
              خصوصية محمية
            </span>

            {!isEditing && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleStartEdit}
                icon={<Pencil className="w-3.5 h-3.5" />}
              >
                تعديل المعلومات
              </Button>
            )}
          </div>
        </div>

        {successMsg && (
          <Alert variant="success" role="status" className="mb-4">
            {successMsg}
          </Alert>
        )}

        {error && (
          <Alert variant="danger" role="alert" className="mb-4">
            {error}
          </Alert>
        )}

        {!isEditing ? (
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

            {/* Geolocation Coordinates */}
            <div className="p-3 rounded-xl bg-app border border-border-subtle text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-ink-helper shrink-0" />
                  الموقع الجغرافي المسجل:
                </span>
                {donor.lat !== undefined && donor.lng !== undefined ? (
                  <span className="font-bold text-ink">
                    خط العرض <bdi dir="ltr">{donor.lat.toFixed(4)}</bdi> · خط الطول{' '}
                    <bdi dir="ltr">{donor.lng.toFixed(4)}</bdi>
                  </span>
                ) : (
                  <span className="text-ink-helper">غير مسجل بدقة (يُعتمد على الولاية)</span>
                )}
              </div>
              <p className="text-[11px] text-ink-helper">
                يُستعمل لتحديد موقعك الجغرافي وحساب المسافة بالكيلومتر.
              </p>
            </div>

            {/* Email Alerts Opt-in / Opt-out */}
            <div className="p-3.5 rounded-xl bg-app border border-border-subtle flex items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <Mail className="w-4 h-4 text-primary-600 shrink-0" />
                  <span>تنبيهات البريد الإلكتروني لطلبات الدم</span>
                </div>
                <p className="text-[11px] text-ink-helper leading-relaxed">
                  استلام رسالة بريدية عند وجود طلب دم متوافق مع فصيلتك وموقعك عندما تكون جاهزاً ومؤهلاً زمنياً.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={emailAlertsEnabled}
                aria-label="تفعيل أو إيقاف تنبيهات البريد الإلكتروني لطلبات الدم"
                disabled={isTogglingEmailAlerts}
                onClick={handleToggleEmailAlerts}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-60 ${
                  emailAlertsEnabled ? 'bg-primary-700' : 'bg-slate-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                    emailAlertsEnabled ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="w-full flex flex-col gap-1.5">
                <label
                  htmlFor="profile-wilaya"
                  className="text-sm font-semibold text-ink"
                >
                  الولاية <span className="text-primary-600 font-bold">*</span>
                </label>
                <WilayaSelect
                  id="profile-wilaya"
                  options={wilayas}
                  value={wilayaCode}
                  onChange={setWilayaCode}
                  required
                />
              </div>

              <Input
                id="profile-phone"
                type="tel"
                inputMode="tel"
                label="رقم الهاتف النقال"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0550112233"
                startIcon={<Phone className="w-4 h-4" />}
              />
            </div>

            <div className="p-4 rounded-2xl bg-app border border-border-subtle space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-ink">الموقع الجغرافي</h4>
                  <p className="text-xs text-ink-helper">
                    {lat !== null && lng !== null
                      ? `الإحداثيات الحالية: ${lat.toFixed(4)} , ${lng.toFixed(4)}`
                      : 'لم يتم تحديد إحداثيات بعد'}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={geoState === 'loading'}
                  onClick={handleDetectLocation}
                  icon={<LocateFixed className="w-4 h-4 text-primary-600" />}
                >
                  تحديث موقعي الحالي
                </Button>
              </div>

              {geoMessage && (
                <p
                  className={`text-xs ${
                    geoState === 'success'
                      ? 'text-emerald-700'
                      : geoState === 'error'
                        ? 'text-danger-700'
                        : 'text-ink-muted'
                  }`}
                >
                  {geoMessage}
                </p>
              )}

              <button
                type="button"
                onClick={() => setIsManualCoordsOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
              >
                {isManualCoordsOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                تعديل الإحداثيات يدوياً
              </button>

              {isManualCoordsOpen && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label
                      htmlFor="profile-lat"
                      className="text-xs font-medium text-ink-helper mb-1 block"
                    >
                      خط العرض (Latitude)
                    </label>
                    <input
                      id="profile-lat"
                      type="number"
                      step="any"
                      value={lat ?? ''}
                      onChange={(e) => {
                        const val =
                          e.target.value === ''
                            ? null
                            : parseFloat(e.target.value.replace(',', '.'));
                        setLat(val === null || isNaN(val) ? null : val);
                      }}
                      className="w-full min-h-[40px] px-3 py-2 text-xs rounded-xl bg-surface text-ink border border-border-subtle focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20 outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-lng"
                      className="text-xs font-medium text-ink-helper mb-1 block"
                    >
                      خط الطول (Longitude)
                    </label>
                    <input
                      id="profile-lng"
                      type="number"
                      step="any"
                      value={lng ?? ''}
                      onChange={(e) => {
                        const val =
                          e.target.value === ''
                            ? null
                            : parseFloat(e.target.value.replace(',', '.'));
                        setLng(val === null || isNaN(val) ? null : val);
                      }}
                      className="w-full min-h-[40px] px-3 py-2 text-xs rounded-xl bg-surface text-ink border border-border-subtle focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20 outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={isSaving}
                onClick={handleCancelEdit}
                icon={<X className="w-4 h-4" />}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSaving}
                icon={<Check className="w-4 h-4" />}
              >
                {isSaving ? 'جاري الحفظ...' : 'حفظ التعديلات'}
              </Button>
            </div>
          </form>
        )}
      </div>

      <div className="pt-4 border-t border-border-divider text-xs text-ink-helper">
        رقم هاتفك وموقعك يُستعملان لتنسيق التبرع فقط.
      </div>

      <ChangePasswordSection variant="embedded" />

      {/* Danger Zone: Soft-delete account with 30-day recovery window */}
      <div className="pt-4 border-t border-border-divider space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-danger-700">حذف الحساب</h4>
            <p className="text-xs text-ink-muted">
              يمكنك استعادة حسابك خلال 30 يوماً قبل الحذف النهائي من قاعدة البيانات.
            </p>
          </div>
          {!showDeleteConfirm && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDeleteError(null);
                setShowDeleteConfirm(true);
              }}
              className="border-danger-200 text-danger-700 hover:bg-danger-50 hover:border-danger-300 shrink-0"
              icon={<Trash2 className="w-3.5 h-3.5" />}
            >
              حذف حسابي
            </Button>
          )}
        </div>

        {showDeleteConfirm && (
          <div className="p-4 rounded-xl bg-danger-50/70 border border-danger-200 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-danger-700 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs text-danger-900 leading-relaxed">
                <p className="font-bold">هل أنت متأكد من رغبتك في حذف حسابك؟</p>
                <p>
                  سيتم تعطيل حسابك وإيقاف استقبال تنبيهات التبرع فوراً. إذا غيرت رأيك خلال{' '}
                  <strong>30 يوماً</strong>، يمكنك استعادة حسابك بمجرد تسجيل الدخول بنفس البريد
                  وكلمة المرور. بعد مرور 30 يوماً سيتم حذف الحساب وجميع بياناته نهائياً.
                </p>
              </div>
            </div>

            {deleteError && (
              <Alert variant="danger" role="alert">
                {deleteError}
              </Alert>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeletingAccount}
                onClick={() => setShowDeleteConfirm(false)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={isDeletingAccount}
                onClick={handleConfirmDeleteAccount}
                icon={<Trash2 className="w-3.5 h-3.5" />}
              >
                {isDeletingAccount ? 'جاري الحذف...' : 'تأكيد حذف الحساب'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
};
