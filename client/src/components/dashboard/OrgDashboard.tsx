import { useState, useEffect, useRef, type FC, type FormEvent } from 'react';
import {
  Hospital,
  Droplet,
  Phone,
  MapPin,
  Users,
  CheckCircle2,
  Clock,
  AlertCircle,
  Eye,
  EyeOff,
  UserPlus,
  Loader2,
  RefreshCw,
  Lock,
  Boxes,
  BellRing,
  FileText,
  ArrowLeft,
} from 'lucide-react';
import type { User, StaffMember } from '../../types/auth';
import type { StockItem, StockThresholds } from '../../types/stock';
import { apiFetch } from '../../lib/api';
import { fetchStock } from '../../lib/stockApi';
import { toArabicError } from '../../lib/errors';
import { formatAccountCount, formatDate } from '../../lib/formatters';
import { formatWilayaWithCode } from '../../lib/wilayas';
import { getOrgStatus } from '../../lib/organization';
import { Card, CardContent, Badge, Button, Input, Alert, PasswordRequirements } from '../ui';
import { StockPanel, StockReadOnlyTable } from '../stock';
import { OrgAnalyticsSection } from './OrgAnalyticsSection';
import { ChangePasswordSection } from './ChangePasswordSection';
import { BloodRequestPanel } from '../bloodRequest';
import { OrgAlertsPanel } from '../orgAlerts';

export type OrgPage = 'overview' | 'stock' | 'requests' | 'alerts' | 'staff';

interface OrgDashboardProps {
  user: User;
  activePage?: OrgPage;
  onNavigatePage?: (page: OrgPage) => void;
}

export const OrgDashboard: FC<OrgDashboardProps> = ({
  user,
  activePage = 'overview',
  onNavigatePage,
}) => {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [isLoadingStaff, setIsLoadingStaff] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [staffSuccess, setStaffSuccess] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  // حالة مخزون المؤسسة المعلّقة (للقراءة فقط)
  const [suspendedStock, setSuspendedStock] = useState<StockItem[]>([]);
  const [suspendedThresholds, setSuspendedThresholds] = useState<StockThresholds>({
    critical: 2,
    low: 5,
  });
  const [suspendedStaleDays, setSuspendedStaleDays] = useState<number>(7);
  const [isLoadingSuspendedStock, setIsLoadingSuspendedStock] = useState(false);
  const [suspendedStockError, setSuspendedStockError] = useState<string | null>(null);

  const isOrgManager = user.role === 'ORG_MANAGER';
  const org = user.organization;
  const orgStatus = org ? getOrgStatus(org) : null;

  // جلب قائمة الحسابات للمدير فقط
  const loadStaff = async () => {
    if (!org?.id || !isOrgManager) return;
    setIsLoadingStaff(true);
    setLoadError(null);
    try {
      const res = await apiFetch<{ staff: StaffMember[] }>(`/organizations/${org.id}/staff`);
      setStaffList(res.staff || []);
    } catch (err: any) {
      if (err?.handled) return;
      setLoadError(toArabicError(err, 'فشل تحميل قائمة الحسابات، يرجى المحاولة مجددًا.'));
    } finally {
      setIsLoadingStaff(false);
    }
  };

  // جلب المخزون للقراءة فقط للمؤسسة المعلّقة
  const loadSuspendedStock = async () => {
    if (!org?.id || orgStatus !== 'suspended') return;
    setIsLoadingSuspendedStock(true);
    setSuspendedStockError(null);
    try {
      const res = await fetchStock(org.id);
      setSuspendedStock(res.stock || []);
      setSuspendedThresholds(res.thresholds || { critical: 2, low: 5 });
      setSuspendedStaleDays(res.staleDays ?? 7);
    } catch (err: any) {
      if (err?.handled) return;
      setSuspendedStockError(
        toArabicError(err, 'تعذر تحميل بيانات المخزون، يرجى المحاولة مجددًا.')
      );
    } finally {
      setIsLoadingSuspendedStock(false);
    }
  };

  useEffect(() => {
    if (isOrgManager && org?.id) {
      loadStaff();
    }
  }, [isOrgManager, org?.id]);

  useEffect(() => {
    if (org?.id && orgStatus === 'suspended') {
      loadSuspendedStock();
    }
  }, [org?.id, orgStatus]);

  if (!org || !orgStatus) return null;

  // إضافة حساب طاقم طبي (للمدير فقط)
  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!org.id || !isOrgManager) return;
    setStaffError(null);
    setStaffSuccess(null);
    setIsAddingStaff(true);

    try {
      const res = await apiFetch<{ staff: StaffMember; message: string }>(
        `/organizations/${org.id}/staff`,
        {
          method: 'POST',
          body: JSON.stringify({
            email: newStaffEmail.trim(),
            password: newStaffPassword,
          }),
        }
      );

      setStaffList((prev) => [...prev, res.staff]);
      setStaffSuccess(`تمت إضافة الحساب (${res.staff.email}) بنجاح.`);
      setNewStaffEmail('');
      setNewStaffPassword('');
      setShowPassword(false);
      emailInputRef.current?.focus();
    } catch (err: any) {
      if (err?.handled) return;
      setStaffError(toArabicError(err, 'فشل إضافة الحساب، يرجى المحاولة مجددًا.'));
    } finally {
      setIsAddingStaff(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. شريط حالة التوثيق الدائم (role="status") */}
      <div role="status" aria-live="polite">
        {orgStatus === 'pending' && (
          <div className="p-4 sm:p-5 rounded-2xl bg-warning-50 border border-warning-200 text-warning-800 flex items-start gap-3.5">
            <Clock className="w-5 h-5 text-warning-500 shrink-0 mt-0.5" />
            <p className="text-sm font-medium leading-relaxed">
              مؤسستك قيد التدقيق من إدارة المنصة. يمكنك تجهيز فريقك الآن، وتتاح ميزات المؤسسات الموثقة بعد الاعتماد.
            </p>
          </div>
        )}

        {orgStatus === 'suspended' && (
          <div className="p-4 sm:p-5 rounded-2xl bg-danger-50 border border-danger-200 text-danger-700 flex items-start gap-3.5">
            <AlertCircle className="w-5 h-5 text-danger-500 shrink-0 mt-0.5" />
            <p className="text-sm font-medium leading-relaxed">
              تم تعليق توثيق مؤسستك مؤقتًا من إدارة المنصة، ولا تتاح ميزات المؤسسات الموثقة حتى تُعاد مراجعتها. للاستفسار تواصل مع إدارة المنصة.
            </p>
          </div>
        )}

        {orgStatus === 'verified' && (
          <div className="p-4 sm:p-5 rounded-2xl bg-secondary-50 border border-secondary-200 text-secondary-800 flex items-start gap-3.5">
            <CheckCircle2 className="w-5 h-5 text-secondary-600 shrink-0 mt-0.5" />
            <p className="text-sm font-medium leading-relaxed">
              مؤسستك موثقة على المنصة.
            </p>
          </div>
        )}
      </div>

      {/* 1.5. مخزون المؤسسة المعلّقة للقراءة فقط (يظهر في صفحة مخزون الدم) */}
      {activePage === 'stock' && orgStatus === 'suspended' && (
        <Card className="bg-surface border-border-subtle shadow-card rounded-2xl overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-border-divider flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Boxes className="w-5 h-5 text-ink-muted shrink-0" />
              <h3 className="text-lg font-bold text-ink">مخزون الدم المسجّل</h3>
            </div>
            <Badge variant="neutral" size="sm" icon={<Lock className="w-3 h-3" />}>
              للقراءة فقط
            </Badge>
          </div>
          <CardContent className="p-5 sm:p-6">
            <StockReadOnlyTable
              stock={suspendedStock}
              thresholds={suspendedThresholds}
              staleDays={suspendedStaleDays}
              isLoading={isLoadingSuspendedStock}
              error={suspendedStockError}
              onRetry={loadSuspendedStock}
              noticeText="المخزون للقراءة فقط حتى تُعاد مراجعة توثيق مؤسستك."
            />
          </CardContent>
        </Card>
      )}

      {/* 2. نظرة عامة: بطاقة معلومات المؤسسة + الوصول السريع */}
      {activePage === 'overview' && (
        <>
          <Card className="p-5 sm:p-6 bg-surface border-border-subtle shadow-card rounded-2xl">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-border-divider">
              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-bold text-ink min-w-0 break-words [overflow-wrap:anywhere]">
                    <bdi dir="auto">{org.name}</bdi>
                  </h2>
                  <Badge
                    variant="neutral"
                    icon={
                      org.type === 'HOSPITAL' ? (
                        <Hospital className="w-3.5 h-3.5" />
                      ) : (
                        <Droplet className="w-3.5 h-3.5" />
                      )
                    }
                  >
                    {org.type === 'HOSPITAL' ? 'مستشفى' : 'مركز حقن الدم'}
                  </Badge>
                </div>
                <p className="text-xs sm:text-sm text-ink-helper">
                  معلومات المنشأة الصحية المسجلة في النظام
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-app border border-border-subtle min-w-0">
                <div className="w-9 h-9 rounded-lg bg-surface flex items-center justify-center text-ink-muted shrink-0 border border-border-subtle">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs text-ink-helper">الولاية</span>
                  <span className="text-sm font-semibold text-ink min-w-0 break-words">
                    {formatWilayaWithCode(org.wilayaCode)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-app border border-border-subtle min-w-0">
                <div className="w-9 h-9 rounded-lg bg-surface flex items-center justify-center text-ink-muted shrink-0 border border-border-subtle">
                  <Phone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs text-ink-helper">رقم الهاتف</span>
                  {org.phone ? (
                    <bdi dir="ltr" className="block text-sm font-semibold text-ink">
                      {org.phone}
                    </bdi>
                  ) : (
                    <span className="text-sm text-ink-helper">غير محدد</span>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {(orgStatus === 'verified' || orgStatus === 'suspended') && (
            <OrgAnalyticsSection
              organizationId={org.id}
              onNavigateStock={
                onNavigatePage ? () => onNavigatePage('stock') : undefined
              }
              onNavigateRequests={
                onNavigatePage ? () => onNavigatePage('requests') : undefined
              }
            />
          )}

          <ChangePasswordSection variant="card" />

          {(orgStatus === 'verified' || orgStatus === 'suspended') && onNavigatePage && (
            <div className="space-y-3">
              <h3 className="text-base font-bold text-ink">أقسام المنشأة الصحية</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => onNavigatePage('stock')}
                  className="text-start w-full p-5 rounded-2xl bg-surface border border-border-subtle shadow-card hover:shadow-elevated hover:border-primary-200 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 group"
                >
                  <div className="flex items-center justify-between gap-3 mb-2.5">
                    <div className="w-10 h-10 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-700 shrink-0">
                      <Boxes className="w-5 h-5" />
                    </div>
                    <ArrowLeft className="w-4 h-4 text-ink-helper group-hover:text-primary-600 transition-colors" />
                  </div>
                  <h4 className="text-sm font-bold text-ink mb-1">مخزون الدم</h4>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {orgStatus === 'suspended'
                      ? 'استعراض أرصدة الفصائل الثماني المسجلة للقراءة فقط.'
                      : 'متابعة وتحديث أرصدة الفصائل الثماني داخل المنشأة.'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigatePage('requests')}
                  className="text-start w-full p-5 rounded-2xl bg-surface border border-border-subtle shadow-card hover:shadow-elevated hover:border-primary-200 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 group"
                >
                  <div className="flex items-center justify-between gap-3 mb-2.5">
                    <div className="w-10 h-10 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-700 shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <ArrowLeft className="w-4 h-4 text-ink-helper group-hover:text-primary-600 transition-colors" />
                  </div>
                  <h4 className="text-sm font-bold text-ink mb-1">طلبات الدم</h4>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    تسجيل ومتابعة طلبات الاستغاثة واستجابات المتبرعين والمؤسسات.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigatePage('alerts')}
                  className="text-start w-full p-5 rounded-2xl bg-surface border border-border-subtle shadow-card hover:shadow-elevated hover:border-primary-200 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 group"
                >
                  <div className="flex items-center justify-between gap-3 mb-2.5">
                    <div className="w-10 h-10 rounded-xl bg-secondary-50 border border-secondary-100 flex items-center justify-center text-secondary-700 shrink-0">
                      <BellRing className="w-5 h-5" />
                    </div>
                    <ArrowLeft className="w-4 h-4 text-ink-helper group-hover:text-primary-600 transition-colors" />
                  </div>
                  <h4 className="text-sm font-bold text-ink mb-1">التنبيهات الواردة</h4>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    مراجعة طلبات الدم الواردة من المؤسسات الأخرى وتقديم عروض الإمداد.
                  </p>
                </button>

                {isOrgManager && (
                  <button
                    type="button"
                    onClick={() => onNavigatePage('staff')}
                    className="text-start w-full p-5 rounded-2xl bg-surface border border-border-subtle shadow-card hover:shadow-elevated hover:border-primary-200 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 group"
                  >
                    <div className="flex items-center justify-between gap-3 mb-2.5">
                      <div className="w-10 h-10 rounded-xl bg-secondary-50 border border-secondary-100 flex items-center justify-center text-secondary-700 shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <ArrowLeft className="w-4 h-4 text-ink-helper group-hover:text-primary-600 transition-colors" />
                    </div>
                    <h4 className="text-sm font-bold text-ink mb-1">فريق العمل</h4>
                    <p className="text-xs text-ink-muted leading-relaxed">
                      إدارة وإضافة حسابات الطاقم الطبي المصرح لهم بالدخول للمنشأة.
                    </p>
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* 3. صفحات: مخزون الدم، طلبات الدم، التنبيهات */}
      {activePage === 'stock' && orgStatus === 'verified' && !org.archivedAt && (
        <StockPanel organizationId={org.id} userRole={user.role} />
      )}

      {activePage === 'requests' && orgStatus === 'verified' && !org.archivedAt && (
        <BloodRequestPanel canCreate={true} />
      )}

      {activePage === 'requests' && orgStatus === 'suspended' && (
        <BloodRequestPanel canCreate={false} isSuspended={true} />
      )}

      {activePage === 'alerts' && orgStatus === 'verified' && !org.archivedAt && (
        <OrgAlertsPanel />
      )}

      {activePage === 'alerts' && orgStatus === 'suspended' && (
        <OrgAlertsPanel isSuspended={true} />
      )}

      {/* تنبيه الميزة المقفلة عند فتح تبويب مقفل لمؤسسة قيد التدقيق */}
      {orgStatus === 'pending' &&
        (activePage === 'stock' || activePage === 'requests' || activePage === 'alerts') && (
          <Card className="p-6 sm:p-8 bg-surface-muted/60 border border-dashed border-border-subtle rounded-2xl text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-surface border border-border-subtle flex items-center justify-center text-secondary-700 mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-ink">
              {activePage === 'stock'
                ? 'إدارة مخزون الفصائل'
                : activePage === 'requests'
                ? 'طلبات الدم'
                : 'التنبيهات الواردة'}
            </h3>
            <p className="text-xs sm:text-sm text-ink-muted max-w-md mx-auto leading-relaxed">
              مؤسستك قيد التدقيق من إدارة المنصة. تتاح هذه الميزة فور اعتماد مؤسستك.
            </p>
          </Card>
        )}

      {/* بطاقات الميزات المقفلة تظهر للمؤسسة قيد التدقيق في نظرة عامة */}
      {activePage === 'overview' && orgStatus === 'pending' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-ink">
              خدمات المنشأة الصحية
            </h3>
            <span className="text-xs font-medium text-ink-helper">
              تتاح بعد اعتماد مؤسستك
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="p-5 rounded-2xl border transition-all bg-surface-muted/60 border-dashed border-border-subtle opacity-80">
              <div className="flex items-start justify-between gap-3 mb-2.5">
                <div className="w-10 h-10 rounded-xl bg-surface border border-border-subtle flex items-center justify-center text-secondary-700 shrink-0">
                  <Boxes className="w-5 h-5" />
                </div>
                <Badge variant="neutral" size="sm" icon={<Lock className="w-3 h-3" />}>
                  تتاح بعد اعتماد مؤسستك
                </Badge>
              </div>
              <h4 className="text-sm font-bold text-ink mb-1">
                إدارة مخزون الفصائل
              </h4>
              <p className="text-xs text-ink-muted leading-relaxed">
                متابعة وتحديث أرصدة الفصائل الثماني داخل المنشأة.
              </p>
            </Card>

            <Card className="p-5 rounded-2xl border transition-all bg-surface-muted/60 border-dashed border-border-subtle opacity-80">
              <div className="flex items-start justify-between gap-3 mb-2.5">
                <div className="w-10 h-10 rounded-xl bg-surface border border-border-subtle flex items-center justify-center text-secondary-700 shrink-0">
                  <BellRing className="w-5 h-5" />
                </div>
                <Badge variant="neutral" size="sm" icon={<Lock className="w-3 h-3" />}>
                  تتاح بعد اعتماد مؤسستك
                </Badge>
              </div>
              <h4 className="text-sm font-bold text-ink mb-1">
                طلبات الدم
              </h4>
              <p className="text-xs text-ink-muted leading-relaxed">
                تسجيل ومتابعة طلبات الدم الخاصة بالمنشأة الصحية.
              </p>
            </Card>
          </div>
        </div>
      )}

      {/* 4. إدارة الطاقم (مخصصة للمدير وحده) */}
      {activePage === 'staff' && isOrgManager && (
        <Card className="bg-surface border-border-subtle shadow-card rounded-2xl overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-border-divider">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-lg font-bold text-ink flex items-center gap-2">
                    <Users className="w-5 h-5 text-secondary-700 shrink-0" />
                    <span>حسابات المؤسسة</span>
                  </h3>
                  <Badge variant="neutral" size="sm">
                    {formatAccountCount(staffList.length)}
                  </Badge>
                </div>
                <p className="text-xs sm:text-sm text-ink-helper mt-1">
                  إدارة أعضاء الطاقم الطبي المصرح لهم بالدخول واستخدام ميزات المنشأة
                </p>
              </div>
            </div>
          </div>

          <CardContent className="p-5 sm:p-6 space-y-6">
            {/* رسائل التنبيه والنجاح */}
            {staffSuccess && (
              <Alert variant="success">
                {staffSuccess}
              </Alert>
            )}

            {staffError && (
              <Alert variant="danger">
                {staffError}
              </Alert>
            )}

            {/* نموذج إضافة موظف */}
            <form
              onSubmit={handleAddStaff}
              autoComplete="off"
              className="bg-app border border-border-subtle rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-secondary-700 shrink-0" />
                <h4 className="text-sm font-bold text-ink">
                  إضافة عضو طاقم طبي جديد
                </h4>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* البريد الإلكتروني للموظف */}
                <div className="min-w-0">
                  <Input
                    ref={emailInputRef}
                    id="staff-email"
                    type="email"
                    name="staffEmail"
                    autoComplete="off"
                    dir="ltr"
                    required
                    label="البريد الإلكتروني"
                    placeholder="doctor@hospital.dz"
                    value={newStaffEmail}
                    onChange={(e) => setNewStaffEmail(e.target.value)}
                  />
                </div>

                {/* كلمة المرور مع زر الإظهار وشروطها */}
                <div className="min-w-0">
                  <Input
                    id="staff-password"
                    type={showPassword ? 'text' : 'password'}
                    name="staffPassword"
                    autoComplete="new-password"
                    dir="ltr"
                    required
                    minLength={8}
                    label="كلمة المرور"
                    placeholder="••••••••"
                    value={newStaffPassword}
                    onChange={(e) => setNewStaffPassword(e.target.value)}
                    endIcon={
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="p-1.5 text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 rounded-lg transition-colors"
                        aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    }
                  />
                  {newStaffPassword.length > 0 && (
                    <PasswordRequirements password={newStaffPassword} />
                  )}
                </div>
              </div>

              {/* صف الزر والملاحظة التوضيحية */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <Button
                  type="submit"
                  variant="secondary"
                  isLoading={isAddingStaff}
                  className="w-full sm:w-auto whitespace-nowrap min-h-[44px]"
                  icon={<UserPlus className="w-4 h-4" />}
                >
                  {isAddingStaff ? 'جاري الإضافة...' : 'إضافة الحساب'}
                </Button>
                <span className="text-xs text-ink-helper">
                  الدور محدد تلقائيًا: طاقم طبي
                </span>
              </div>
            </form>

            {/* حالة التحميل أو الخطأ أو قائمة الحسابات */}
            {isLoadingStaff ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-ink-helper">
                <Loader2 className="w-6 h-6 animate-spin text-secondary-700" />
                <p className="text-sm">جاري تحميل قائمة الحسابات...</p>
              </div>
            ) : loadError ? (
              <Alert variant="danger" title="تعذر تحميل قائمة الحسابات">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
                  <p className="text-xs">{loadError}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={loadStaff}
                    icon={<RefreshCw className="w-3.5 h-3.5" />}
                  >
                    إعادة المحاولة
                  </Button>
                </div>
              </Alert>
            ) : staffList.length === 0 ? (
              <div className="py-12 text-center text-ink-muted text-sm bg-app rounded-2xl border border-border-subtle">
                لا توجد حسابات مسجلة في هذه المؤسسة بعد.
              </div>
            ) : (
              <div>
                {/* عرض الجدول للشاشات المتوسطة والكبيرة */}
                <div className="hidden md:block border border-border-subtle rounded-2xl overflow-hidden">
                  <table className="w-full text-right text-sm border-collapse">
                    <thead className="bg-surface-muted/60 border-b border-border-subtle text-xs font-semibold text-ink-muted">
                      <tr>
                        <th className="py-3 px-4">البريد الإلكتروني</th>
                        <th className="py-3 px-4">الدور الوظيفي</th>
                        <th className="py-3 px-4">تاريخ الإضافة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-divider bg-surface">
                      {staffList.map((s) => (
                        <tr key={s.id} className="hover:bg-app/50 transition-colors">
                          <td className="py-3.5 px-4 font-medium text-ink min-w-0 break-words [overflow-wrap:anywhere]">
                            <bdi dir="ltr">{s.email}</bdi>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <Badge variant="neutral">
                              {s.role === 'ORG_MANAGER' ? 'مدير المؤسسة' : 'طاقم طبي'}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-ink-helper whitespace-nowrap">
                            {formatDate(s.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* عرض البطاقات للهواتف والشاشات الصغيرة */}
                <div className="block md:hidden space-y-3">
                  {staffList.map((s) => (
                    <div
                      key={s.id}
                      className="p-4 rounded-xl bg-surface border border-border-subtle space-y-2.5 shadow-sm min-w-0"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs text-ink-helper">البريد الإلكتروني</span>
                        <Badge variant="neutral" size="sm">
                          {s.role === 'ORG_MANAGER' ? 'مدير المؤسسة' : 'طاقم طبي'}
                        </Badge>
                      </div>

                      <div className="text-sm font-semibold text-ink min-w-0 break-words [overflow-wrap:anywhere]">
                        <bdi dir="ltr">{s.email}</bdi>
                      </div>

                      <div className="pt-2 border-t border-border-divider flex items-center justify-between text-xs text-ink-helper">
                        <span>تاريخ الإضافة:</span>
                        <span>{formatDate(s.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
