import { useState, useRef, useEffect, type FC, type KeyboardEvent } from 'react';
import {
  Building2,
  Hospital,
  Droplet,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Phone,
  MapPin,
  Users,
  ShieldCheck,
  XCircle,
  Loader2,
  Inbox,
  RotateCcw,
  Calendar,
} from 'lucide-react';
import type { OrganizationDetail } from '../../types/auth';
import { Card, Badge, Button } from '../ui';
import { formatStaffCount, formatDate } from '../../lib/formatters';

interface SuperAdminDashboardProps {
  organizations: OrganizationDetail[];
  isLoadingOrgs: boolean;
  actionOrgId: string | null;
  statusMessage?: string | null;
  onToggleVerification: (orgId: string, currentStatus: boolean) => Promise<void>;
  onRefreshOrgs?: () => void;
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

type TabKey = 'pending' | 'verified' | 'all';

interface ConfirmDialogState {
  isOpen: boolean;
  org: OrganizationDetail | null;
  targetStatus: boolean;
}

export const SuperAdminDashboard: FC<SuperAdminDashboardProps> = ({
  organizations,
  isLoadingOrgs,
  actionOrgId,
  statusMessage,
  onToggleVerification,
  onRefreshOrgs,
}) => {
  // Track organizations suspended during this session to reflect the "معلّقة" state
  const [suspendedOrgIds, setSuspendedOrgIds] = useState<Set<string>>(new Set());

  // Statistics derived directly from existing organizations list
  const totalCount = organizations.length;
  const verifiedCount = organizations.filter((o) => o.isVerified).length;
  const pendingCount = organizations.filter((o) => !o.isVerified).length;

  // Active tab selection (Default to pending if items exist, otherwise all)
  const [activeTab, setActiveTab] = useState<TabKey>(pendingCount > 0 ? 'pending' : 'all');

  // Confirmation modal state
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>({
    isOpen: false,
    org: null,
    targetStatus: false,
  });

  // Accessibility refs for focus management
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const confirmButtonRef = useRef<HTMLButtonElement | null>(null);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);
  const tabsListRef = useRef<HTMLDivElement>(null);

  // Tabs definition with unified terminology
  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: 'pending', label: 'قيد التدقيق', count: pendingCount },
    { key: 'verified', label: 'موثقة', count: verifiedCount },
    { key: 'all', label: 'الكل', count: totalCount },
  ];

  // Filter organizations according to active tab
  const filteredOrganizations = organizations.filter((org) => {
    if (activeTab === 'pending') return !org.isVerified;
    if (activeTab === 'verified') return org.isVerified;
    return true;
  });

  // Focus trap and keyboard handling for accessible confirmation dialog
  useEffect(() => {
    if (!confirmDialog.isOpen) return;

    // Focus cancel button on open for safe default action
    cancelButtonRef.current?.focus();

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDialog();
        return;
      }

      if (e.key === 'Tab') {
        const confirmBtn = confirmButtonRef.current;
        const cancelBtn = cancelButtonRef.current;
        if (!confirmBtn || !cancelBtn) return;

        if (e.shiftKey && document.activeElement === confirmBtn) {
          e.preventDefault();
          cancelBtn.focus();
        } else if (!e.shiftKey && document.activeElement === cancelBtn) {
          e.preventDefault();
          confirmBtn.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmDialog.isOpen]);

  const openConfirmDialog = (
    org: OrganizationDetail,
    targetStatus: boolean,
    buttonEl: HTMLButtonElement
  ) => {
    triggerRef.current = buttonEl;
    setConfirmDialog({
      isOpen: true,
      org,
      targetStatus,
    });
  };

  const closeDialog = () => {
    setConfirmDialog({ isOpen: false, org: null, targetStatus: false });
    // Restore focus to triggering button
    setTimeout(() => {
      triggerRef.current?.focus();
    }, 50);
  };

  const handleExecuteAction = async () => {
    if (!confirmDialog.org) return;
    const { org, targetStatus } = confirmDialog;
    closeDialog();
    await onToggleVerification(org.id, org.isVerified);

    // Update suspended set depending on action outcome
    setSuspendedOrgIds((prev) => {
      const next = new Set(prev);
      if (!targetStatus) {
        // Was verified, now suspended
        next.add(org.id);
      } else {
        // Was unverified/suspended, now verified
        next.delete(org.id);
      }
      return next;
    });
  };

  // Keyboard navigation for tablist (RTL arrow keys)
  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex = currentIndex;
    const total = tabs.length;

    // In RTL: ArrowLeft moves to next item, ArrowRight moves to previous item
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIndex = (currentIndex + 1) % total;
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIndex = (currentIndex - 1 + total) % total;
    } else if (e.key === 'Home') {
      e.preventDefault();
      nextIndex = 0;
    } else if (e.key === 'End') {
      e.preventDefault();
      nextIndex = total - 1;
    }

    if (nextIndex !== currentIndex) {
      const nextTab = tabs[nextIndex].key;
      setActiveTab(nextTab);
      const tabButtons = tabsListRef.current?.querySelectorAll<HTMLButtonElement>('button[role="tab"]');
      tabButtons?.[nextIndex]?.focus();
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Statistics Cards (Accurate counts and strictly grounded descriptions) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Organizations */}
        <Card className="p-5 bg-surface border-border-subtle shadow-card flex items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs text-ink-muted font-medium block">إجمالي المؤسسات</span>
            <span className="text-2xl sm:text-3xl font-extrabold text-ink block tracking-tight">
              {totalCount}
            </span>
            <span className="text-[11px] text-ink-helper block">مستشفيات ومراكز حقن الدم</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-surface-muted text-ink-muted flex items-center justify-center shrink-0 border border-border-subtle">
            <Building2 className="w-6 h-6" />
          </div>
        </Card>

        {/* Verified Organizations */}
        <Card className="p-5 bg-surface border-border-subtle shadow-card flex items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs text-ink-muted font-medium block">مؤسسات موثقة</span>
            <span className="text-2xl sm:text-3xl font-extrabold text-secondary-700 block tracking-tight">
              {verifiedCount}
            </span>
            <span className="text-[11px] text-ink-helper block">مؤسسات موثقة على المنصة</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-secondary-50 text-secondary-700 flex items-center justify-center shrink-0 border border-secondary-200">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </Card>

        {/* Pending Verification */}
        <Card className="p-5 bg-surface border-border-subtle shadow-card flex items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs text-ink-muted font-medium block">قيد التدقيق</span>
            <span className="text-2xl sm:text-3xl font-extrabold text-amber-800 block tracking-tight">
              {pendingCount}
            </span>
            <span className="text-[11px] text-ink-helper block">طلبات تسجيل جديدة بانتظار المراجعة</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-800 flex items-center justify-center shrink-0 border border-amber-200">
            <Clock className="w-6 h-6" />
          </div>
        </Card>
      </div>

      {/* 2. Feedback Alert Banner (Role status) */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`p-4 rounded-xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 transition-all duration-200 ${
            statusMessage.includes('خطأ') || statusMessage.includes('فشل')
              ? 'bg-danger-50 border-danger-200 text-danger-800'
              : 'bg-success-50 border-success-200 text-success-800'
          }`}
        >
          {statusMessage.includes('خطأ') || statusMessage.includes('فشل') ? (
            <AlertTriangle className="w-4 h-4 shrink-0 text-danger-600" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-success-600" />
          )}
          <span className="leading-relaxed">{statusMessage}</span>
        </div>
      )}

      {/* 3. Section Card with Accessible Tablist */}
      <Card className="p-5 sm:p-7 bg-surface border-border-subtle shadow-card space-y-6">
        {/* Header & Tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border-divider">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-ink">
              إدارة وتوثيق المؤسسات الصحية
            </h2>
            <p className="text-xs sm:text-sm text-ink-muted mt-0.5 leading-relaxed">
              مراجعة طلبات الانضمام واعتماد المستشفيات ومراكز حقن الدم في شبكة التبرع
            </p>
          </div>

          {/* Accessible Tablist */}
          <div
            ref={tabsListRef}
            role="tablist"
            aria-label="تصنيف المؤسسات الصحية"
            className="inline-flex items-center p-1 rounded-xl bg-app border border-border-subtle self-start md:self-auto shrink-0"
          >
            {tabs.map((tab, idx) => {
              const isSelected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  id={`tab-${tab.key}`}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  aria-controls={`panel-${tab.key}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveTab(tab.key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 focus-visible:ring-offset-1 select-none ${
                    isSelected
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-ink-muted hover:text-ink hover:bg-surface-muted/60'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-full font-bold ${
                      isSelected
                        ? tab.key === 'pending'
                          ? 'bg-amber-100 text-amber-900'
                          : tab.key === 'verified'
                          ? 'bg-secondary-100 text-secondary-800'
                          : 'bg-surface-muted text-ink'
                        : 'bg-border-subtle/80 text-ink-muted'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Tabpanel Content */}
        <div
          role="tabpanel"
          id={`panel-${activeTab}`}
          aria-labelledby={`tab-${activeTab}`}
          className="outline-none"
        >
          {/* A. Loading Skeleton State */}
          {isLoadingOrgs ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="p-5 rounded-2xl bg-surface border border-border-subtle space-y-4 min-h-[190px]"
                >
                  <div className="flex justify-between items-center gap-2">
                    <div className="h-5 bg-surface-muted rounded-lg w-1/4" />
                    <div className="h-5 bg-surface-muted rounded-full w-1/5" />
                  </div>
                  <div className="h-6 bg-surface-muted rounded-lg w-3/4" />
                  <div className="h-4 bg-surface-muted rounded w-1/2" />
                  <div className="h-10 bg-surface-muted rounded-xl w-full mt-2" />
                </div>
              ))}
            </div>
          ) : filteredOrganizations.length === 0 ? (
            /* B. Empty State */
            <div className="p-10 text-center rounded-2xl bg-app border border-dashed border-border-subtle space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-surface text-ink-muted flex items-center justify-center mx-auto border border-border-subtle">
                <Inbox className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-ink">
                {activeTab === 'pending'
                  ? 'لا توجد طلبات مؤسسات قيد التدقيق حالياً.'
                  : activeTab === 'verified'
                  ? 'لا توجد مؤسسات موثقة حتى الآن.'
                  : 'لا توجد مؤسسات صحية مسجلة في هذا القسم.'}
              </h3>
              <p className="text-xs text-ink-helper max-w-sm mx-auto leading-relaxed">
                {activeTab === 'pending'
                  ? 'جميع طلبات تسجيل المؤسسات تمت مراجعتها والبت فيها.'
                  : 'يمكنك توثيق المؤسسات بمجرد مراجعة طلبات انضمامها.'}
              </p>
              {onRefreshOrgs && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRefreshOrgs}
                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                  className="mt-2 text-xs"
                >
                  تحديث القائمة
                </Button>
              )}
            </div>
          ) : (
            /* C. Organizations Grid (Clean white cards) */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {filteredOrganizations.map((org) => {
                const isActionLoading = actionOrgId === org.id;
                const isCTS = org.type === 'CTS';
                const isSuspendedInSession = !org.isVerified && suspendedOrgIds.has(org.id);
                const wilayaName = org.wilaya?.nameAr || ALGERIA_WILAYAS[org.wilayaCode] || 'غير محددة';
                const wilayaText = `${org.wilayaCode} - ${wilayaName}`;

                return (
                  <div
                    key={org.id}
                    className="p-5 sm:p-6 rounded-2xl bg-surface border border-border-subtle hover:border-border-muted shadow-card transition-all duration-200 flex flex-col justify-between gap-5"
                  >
                    {/* Top Row: Type & Verification Badges */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        {/* Type Badge: Soft secondary for hospital, soft primary for CTS (no solid red) */}
                        {isCTS ? (
                          <span className="inline-flex items-center justify-center select-none whitespace-nowrap text-xs px-2.5 py-1 rounded-full gap-1.5 bg-primary-50 text-primary-700 border border-primary-200 font-semibold">
                            <Droplet className="w-3.5 h-3.5 text-primary-700" />
                            <span>مركز حقن الدم</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center select-none whitespace-nowrap text-xs px-2.5 py-1 rounded-full gap-1.5 bg-secondary-50 text-secondary-700 border border-secondary-200 font-semibold">
                            <Hospital className="w-3.5 h-3.5 text-secondary-700" />
                            <span>مستشفى</span>
                          </span>
                        )}

                        {/* Status Badge (Unified terminology: موثقة / معلّقة / قيد التدقيق) */}
                        {org.isVerified ? (
                          <Badge
                            variant="secondary"
                            size="sm"
                            className="bg-secondary-50 text-secondary-700 border border-secondary-200 font-semibold"
                            icon={<CheckCircle2 className="w-3.5 h-3.5 text-secondary-700" />}
                          >
                            موثقة
                          </Badge>
                        ) : isSuspendedInSession ? (
                          <Badge
                            variant="danger"
                            size="sm"
                            className="bg-danger-50 text-danger-700 border border-danger-200 font-semibold"
                            icon={<XCircle className="w-3.5 h-3.5 text-danger-700" />}
                          >
                            معلّقة
                          </Badge>
                        ) : (
                          <Badge
                            variant="warning"
                            size="sm"
                            className="bg-amber-50 text-amber-800 border border-amber-200 font-semibold"
                            icon={<Clock className="w-3.5 h-3.5 text-amber-800" />}
                          >
                            قيد التدقيق
                          </Badge>
                        )}
                      </div>

                      {/* Organization Name: Protected with bdi dir="auto" and line clamping for Latin/mixed names */}
                      <div>
                        <h3
                          className="text-base sm:text-lg font-bold text-ink leading-snug tracking-tight line-clamp-2 text-balance"
                          title={org.name}
                        >
                          <bdi dir="auto">{org.name}</bdi>
                        </h3>
                      </div>

                      {/* Metadata Rows in Arabic */}
                      <div className="space-y-2 pt-2 border-t border-border-divider text-xs text-ink-muted">
                        {/* Wilaya */}
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-primary-600 shrink-0" />
                          <span className="font-medium text-ink">الولاية:</span>
                          <span className="font-semibold text-ink">{wilayaText}</span>
                        </div>

                        {/* Phone */}
                        {org.phone && (
                          <div className="flex items-center gap-2">
                            <Phone className="w-4 h-4 text-secondary-700 shrink-0" />
                            <span className="font-medium text-ink">الهاتف:</span>
                            <span className="font-semibold text-ink">
                              <bdi dir="ltr">{org.phone}</bdi>
                            </span>
                          </div>
                        )}

                        {/* Registration Date (createdAt) */}
                        {org.createdAt && (
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-ink-muted shrink-0" />
                            <span className="font-medium text-ink">تاريخ التسجيل:</span>
                            <span className="font-semibold text-ink">
                              {formatDate(org.createdAt)}
                            </span>
                          </div>
                        )}

                        {/* Staff count with grammatically sound Arabic formatter */}
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-ink-muted shrink-0" />
                          <span className="font-medium text-ink">الطاقم الطبي المسجل:</span>
                          <span className="font-bold text-ink">
                            {formatStaffCount(org._count?.users ?? 0)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Button (Triggers Accessible Modal) */}
                    <div className="pt-3 border-t border-border-divider">
                      {org.isVerified ? (
                        <button
                          type="button"
                          onClick={(e) => openConfirmDialog(org, false, e.currentTarget)}
                          disabled={isActionLoading}
                          className="w-full min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-danger-200 text-danger-700 hover:bg-danger-50 transition-colors duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-500 focus-visible:ring-offset-1 disabled:opacity-60 disabled:cursor-wait"
                        >
                          {isActionLoading ? (
                            <>
                              <Loader2 className="w-4 h-4 text-danger-700 animate-spin" />
                              <span>جارٍ المعالجة...</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-4 h-4 text-danger-700" />
                              <span>تعليق التوثيق</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => openConfirmDialog(org, true, e.currentTarget)}
                          disabled={isActionLoading}
                          className="w-full min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-secondary-700 hover:bg-secondary-800 text-white shadow-sm transition-colors duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 focus-visible:ring-offset-1 disabled:opacity-60 disabled:cursor-wait"
                        >
                          {isActionLoading ? (
                            <>
                              <Loader2 className="w-4 h-4 text-white animate-spin" />
                              <span>جارٍ المعالجة...</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-white" />
                              <span>اعتماد المؤسسة</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {/* 5. Accessible Confirmation Modal (Role dialog, Focus Trap, Escape key) */}
      {confirmDialog.isOpen && confirmDialog.org && (
        <div
          role="presentation"
          className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in-0 duration-150"
          onClick={closeDialog}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-desc"
            className="w-full max-w-md bg-surface border border-border-subtle rounded-2xl p-6 sm:p-7 shadow-elevated space-y-5 animate-in zoom-in-95 duration-150 text-start"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Icon + Title */}
            <div className="flex items-start gap-3">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                  confirmDialog.targetStatus
                    ? 'bg-secondary-50 border-secondary-200 text-secondary-700'
                    : 'bg-danger-50 border-danger-200 text-danger-700'
                }`}
              >
                {confirmDialog.targetStatus ? (
                  <ShieldCheck className="w-6 h-6" />
                ) : (
                  <AlertTriangle className="w-6 h-6" />
                )}
              </div>
              <div className="space-y-1">
                <h3 id="confirm-dialog-title" className="text-base sm:text-lg font-bold text-ink">
                  {confirmDialog.targetStatus
                    ? 'تأكيد اعتماد المؤسسة الصحية'
                    : 'تأكيد تعليق توثيق المؤسسة'}
                </h3>
                <div
                  className="text-xs text-ink-muted font-semibold line-clamp-2 text-balance"
                  title={confirmDialog.org.name}
                >
                  <bdi dir="auto">{confirmDialog.org.name}</bdi>
                </div>
              </div>
            </div>

            {/* Description & Impact Summary */}
            <p id="confirm-dialog-desc" className="text-xs sm:text-sm text-ink-helper leading-relaxed">
              {confirmDialog.targetStatus ? (
                <>
                  سيؤدي اعتماد المؤسسة إلى توثيقها رسميًا في شبكة الدم، وتهيئة سجلات مخزون الفصائل، وتفعيل حسابها.
                </>
              ) : (
                <>
                  سيؤدي تعليق التوثيق إلى إيقاف حالة الاعتماد للمؤسسة مؤقتًا وتحويلها إلى حالة معلّقة، مع الاحتفاظ الكامل بسجلاتها وبياناتها في المنصة.
                </>
              )}
            </p>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border-divider">
              <button
                ref={cancelButtonRef}
                type="button"
                onClick={closeDialog}
                className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-surface border border-border-subtle hover:bg-surface-muted text-ink transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500"
              >
                إلغاء
              </button>

              <button
                ref={confirmButtonRef}
                type="button"
                onClick={handleExecuteAction}
                className={`min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
                  confirmDialog.targetStatus
                    ? 'bg-secondary-700 hover:bg-secondary-800 focus-visible:ring-secondary-500'
                    : 'bg-danger-600 hover:bg-danger-700 focus-visible:ring-danger-500'
                }`}
              >
                {confirmDialog.targetStatus ? 'تأكيد الاعتماد' : 'تأكيد التعليق'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
