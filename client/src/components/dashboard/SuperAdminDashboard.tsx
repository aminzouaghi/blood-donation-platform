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
  Mail,
  Archive,
  PauseCircle,
  Boxes,
  X,
} from 'lucide-react';
import type { OrganizationDetail } from '../../types/auth';
import type { StockItem, StockThresholds } from '../../types/stock';
import { Card, Badge, Button, ModalPortal } from '../ui';
import { StockReadOnlyTable } from '../stock';
import { AdminAnalyticsSection } from './AdminAnalyticsSection';
import { AdminBloodRequestsPanel } from './AdminBloodRequestsPanel';
import { fetchStock } from '../../lib/stockApi';
import { formatAccountCount, formatDate } from '../../lib/formatters';
import { getOrgStatus } from '../../lib/organization';
import { ALGERIA_WILAYAS } from '../../lib/wilayas';
import { toArabicError } from '../../lib/errors';

export type SuperAdminPage = 'overview' | 'organizations' | 'blood-requests';

interface SuperAdminDashboardProps {
  organizations: OrganizationDetail[];
  archivedOrganizations?: OrganizationDetail[];
  isLoadingOrgs: boolean;
  actionOrgId: string | null;
  statusMessage?: string | null;
  activePage?: SuperAdminPage;
  onToggleVerification: (orgId: string, currentStatus: boolean) => Promise<void>;
  onArchiveOrganization: (orgId: string, reason?: string) => Promise<void>;
  onRestoreOrganization: (orgId: string) => Promise<void>;
  onRefreshOrgs?: () => void;
  onNavigatePage?: (page: SuperAdminPage) => void;
}

type TabKey = 'pending' | 'verified' | 'all' | 'archived';

type ActionType = 'verify' | 'suspend' | 'reject' | 'archive' | 'restore';

interface ConfirmDialogState {
  isOpen: boolean;
  org: OrganizationDetail | null;
  actionType: ActionType;
  reason: string;
  confirmNameInput: string;
  error: string | null;
  isSubmitting: boolean;
}

export const SuperAdminDashboard: FC<SuperAdminDashboardProps> = ({
  organizations,
  archivedOrganizations = [],
  isLoadingOrgs,
  actionOrgId,
  statusMessage,
  activePage = 'overview',
  onToggleVerification,
  onArchiveOrganization,
  onRestoreOrganization,
  onRefreshOrgs,
  onNavigatePage,
}) => {
  // Track organizations suspended during this session to reflect the "معلّقة" state
  const [suspendedOrgIds, setSuspendedOrgIds] = useState<Set<string>>(new Set());

  // Statistics derived directly from unarchived organizations list
  const totalCount = organizations.length;
  const verifiedCount = organizations.filter((o) => o.isVerified).length;
  const pendingCount = organizations.filter((o) => !o.isVerified).length;
  const archivedCount = archivedOrganizations.length;

  // Active tab selection (Default to pending if items exist, otherwise all)
  const [activeTab, setActiveTab] = useState<TabKey>(pendingCount > 0 ? 'pending' : 'all');

  // Confirmation modal state
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>({
    isOpen: false,
    org: null,
    actionType: 'verify',
    reason: '',
    confirmNameInput: '',
    error: null,
    isSubmitting: false,
  });

  // Accessibility refs for focus management
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const confirmButtonRef = useRef<HTMLButtonElement | null>(null);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);
  const tabsListRef = useRef<HTMLDivElement>(null);

  // Read-only stock modal state (for verified & suspended orgs)
  const [stockModalOrg, setStockModalOrg] = useState<OrganizationDetail | null>(null);
  const [stockModalItems, setStockModalItems] = useState<StockItem[]>([]);
  const [stockModalThresholds, setStockModalThresholds] = useState<StockThresholds>({
    critical: 2,
    low: 5,
  });
  const [stockModalStaleDays, setStockModalStaleDays] = useState<number>(7);
  const [isLoadingStockModal, setIsLoadingStockModal] = useState<boolean>(false);
  const [stockModalError, setStockModalError] = useState<string | null>(null);
  const stockModalRef = useRef<HTMLDivElement>(null);
  const stockModalCloseRef = useRef<HTMLButtonElement>(null);
  const stockTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Tabs definition with unified terminology and counts
  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: 'pending', label: 'قيد التدقيق', count: pendingCount },
    { key: 'verified', label: 'موثقة', count: verifiedCount },
    { key: 'all', label: 'الكل', count: totalCount },
    { key: 'archived', label: 'الأرشيف', count: archivedCount },
  ];

  // Tab "الكل" ordering: قيد التدقيق أولًا، ثم الموثقة، ثم المعلّقة، وداخل كل مجموعة الأحدث أولًا
  const sortedAllOrganizations = [...organizations].sort((a, b) => {
    const getPriority = (org: OrganizationDetail) => {
      const status = getOrgStatus(org);
      if (status === 'suspended' || suspendedOrgIds.has(org.id)) return 3; // معلّقة
      if (status === 'verified') return 2; // موثقة
      return 1; // قيد التدقيق
    };
    const prioA = getPriority(a);
    const prioB = getPriority(b);
    if (prioA !== prioB) return prioA - prioB;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  // Filter organizations according to active tab
  const filteredOrganizations = (() => {
    if (activeTab === 'pending') {
      return organizations
        .filter((org) => !org.isVerified)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    if (activeTab === 'verified') {
      return organizations
        .filter((org) => org.isVerified)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    if (activeTab === 'archived') {
      return [...archivedOrganizations].sort((a, b) => {
        const timeA = new Date(a.archivedAt || a.createdAt).getTime();
        const timeB = new Date(b.archivedAt || b.createdAt).getTime();
        return timeB - timeA;
      });
    }
    return sortedAllOrganizations;
  })();

  // Focus management and keyboard handling for accessible confirmation dialog
  useEffect(() => {
    if (!confirmDialog.isOpen) return;

    // Initial focus: Cancel for destructive/cautious actions; Confirm for affirmative verification/restore
    if (confirmDialog.actionType === 'verify' || confirmDialog.actionType === 'restore') {
      confirmButtonRef.current?.focus();
    } else {
      cancelButtonRef.current?.focus();
    }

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
  }, [confirmDialog.isOpen, confirmDialog.actionType]);

  const openConfirmDialog = (
    org: OrganizationDetail,
    actionType: ActionType,
    buttonEl: HTMLButtonElement
  ) => {
    triggerRef.current = buttonEl;
    setConfirmDialog({
      isOpen: true,
      org,
      actionType,
      reason: '',
      confirmNameInput: '',
      error: null,
      isSubmitting: false,
    });
  };

  const closeDialog = () => {
    setConfirmDialog({
      isOpen: false,
      org: null,
      actionType: 'verify',
      reason: '',
      confirmNameInput: '',
      error: null,
      isSubmitting: false,
    });
    setTimeout(() => {
      triggerRef.current?.focus();
    }, 50);
  };

  const loadOrgStockForModal = async (orgId: string) => {
    setIsLoadingStockModal(true);
    setStockModalError(null);
    try {
      const res = await fetchStock(orgId);
      setStockModalItems(res.stock || []);
      setStockModalThresholds(res.thresholds || { critical: 2, low: 5 });
      setStockModalStaleDays(res.staleDays ?? 7);
    } catch (err: any) {
      if (err?.handled) return;
      setStockModalError(
        toArabicError(err, 'تعذر تحميل بيانات المخزون، يرجى المحاولة مجددًا.')
      );
    } finally {
      setIsLoadingStockModal(false);
    }
  };

  const openStockModal = (
    org: OrganizationDetail,
    buttonEl: HTMLButtonElement
  ) => {
    stockTriggerRef.current = buttonEl;
    setStockModalOrg(org);
    setStockModalItems([]);
    setStockModalError(null);
    loadOrgStockForModal(org.id);
  };

  const closeStockModal = () => {
    setStockModalOrg(null);
    setTimeout(() => {
      stockTriggerRef.current?.focus();
    }, 50);
  };

  useEffect(() => {
    if (!stockModalOrg) return;

    stockModalCloseRef.current?.focus();

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeStockModal();
        return;
      }

      if (e.key === 'Tab' && stockModalRef.current) {
        const focusables = Array.from(
          stockModalRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stockModalOrg]);

  const handleExecuteAction = async () => {
    if (!confirmDialog.org || confirmDialog.isSubmitting) return;
    const { org, actionType, reason, confirmNameInput } = confirmDialog;

    // Validate name match for archive
    if (actionType === 'archive' && confirmNameInput.trim() !== org.name.trim()) {
      setConfirmDialog((prev) => ({
        ...prev,
        error: 'يجب كتابة اسم المؤسسة بدقة لتأكيد الأرشفة.',
      }));
      return;
    }

    setConfirmDialog((prev) => ({ ...prev, isSubmitting: true, error: null }));

    try {
      if (actionType === 'verify') {
        await onToggleVerification(org.id, false);
        setSuspendedOrgIds((prev) => {
          const next = new Set(prev);
          next.delete(org.id);
          return next;
        });
        closeDialog();
      } else if (actionType === 'suspend') {
        await onToggleVerification(org.id, true);
        setSuspendedOrgIds((prev) => {
          const next = new Set(prev);
          next.add(org.id);
          return next;
        });
        closeDialog();
      } else if (actionType === 'reject' || actionType === 'archive') {
        await onArchiveOrganization(org.id, reason.trim() || undefined);
        closeDialog();
      } else if (actionType === 'restore') {
        await onRestoreOrganization(org.id);
        setSuspendedOrgIds((prev) => {
          const next = new Set(prev);
          next.delete(org.id);
          return next;
        });
        closeDialog();
      }
    } catch (err: any) {
      // Keep dialog open on error (e.g. 409 active requests) and display message inside dialog
      if (!err?.handled) {
        const errorMsg = toArabicError(err, 'حدث خطأ أثناء تنفيذ الإجراء.');
        setConfirmDialog((prev) => ({
          ...prev,
          isSubmitting: false,
          error: errorMsg,
        }));
      }
    }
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

  const isArchiveConfirmDisabled =
    confirmDialog.actionType === 'archive' &&
    confirmDialog.confirmNameInput.trim() !== (confirmDialog.org?.name.trim() || '');

  return (
    <div className="space-y-6">
      {/* Page: Overview (KPIs + Analytics & Charts) */}
      {activePage === 'overview' && (
        <>
          {/* 1. Statistics Cards (Accurate counts of unarchived institutions) */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {/* Total Organizations */}
        <Card className="p-2.5 sm:p-5 bg-surface border-border-subtle shadow-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
          <div className="space-y-0.5 sm:space-y-1">
            <span className="text-[11px] sm:text-xs text-ink-muted font-medium block truncate">إجمالي المؤسسات</span>
            <span className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-ink block tracking-tight">
              {totalCount}
            </span>
            <span className="text-[10px] sm:text-[11px] text-ink-helper hidden sm:block">مستشفيات ومراكز نشطة</span>
          </div>
          <div className="hidden sm:flex w-10 h-10 lg:w-12 lg:h-12 rounded-2xl bg-surface-muted text-ink-muted items-center justify-center shrink-0 border border-border-subtle">
            <Building2 className="w-5 h-5 lg:w-6 lg:h-6" />
          </div>
        </Card>

        {/* Verified Organizations */}
        <Card className="p-2.5 sm:p-5 bg-surface border-border-subtle shadow-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
          <div className="space-y-0.5 sm:space-y-1">
            <span className="text-[11px] sm:text-xs text-ink-muted font-medium block truncate">مؤسسات موثقة</span>
            <span className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-secondary-700 block tracking-tight">
              {verifiedCount}
            </span>
            <span className="text-[10px] sm:text-[11px] text-ink-helper hidden sm:block">مؤسسات موثقة على المنصة</span>
          </div>
          <div className="hidden sm:flex w-10 h-10 lg:w-12 lg:h-12 rounded-2xl bg-secondary-50 text-secondary-700 items-center justify-center shrink-0 border border-secondary-200">
            <CheckCircle2 className="w-5 h-5 lg:w-6 lg:h-6" />
          </div>
        </Card>

        {/* Pending Verification */}
        <Card className="p-2.5 sm:p-5 bg-surface border-border-subtle shadow-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
          <div className="space-y-0.5 sm:space-y-1">
            <span className="text-[11px] sm:text-xs text-ink-muted font-medium block truncate">قيد التدقيق</span>
            <span className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-amber-800 block tracking-tight">
              {pendingCount}
            </span>
            <span className="text-[10px] sm:text-[11px] text-ink-helper hidden sm:block">مؤسسات بانتظار مراجعتك</span>
          </div>
          <div className="hidden sm:flex w-10 h-10 lg:w-12 lg:h-12 rounded-2xl bg-amber-50 text-amber-800 items-center justify-center shrink-0 border border-amber-200">
            <Clock className="w-5 h-5 lg:w-6 lg:h-6" />
          </div>
        </Card>
      </div>

          {/* 1b. Analytics & Charts Section */}
          <AdminAnalyticsSection />

          {/* Quick action banner when organizations are pending */}
          {pendingCount > 0 && onNavigatePage && (
            <Card className="p-4 sm:p-5 bg-amber-50/70 border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs sm:text-sm text-amber-900">
                <Clock className="w-5 h-5 text-amber-700 shrink-0" />
                <span>
                  يوجد <strong>{pendingCount}</strong> مؤسسة صحية بانتظار المراجعة والتوثيق.
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onNavigatePage('organizations')}
                className="bg-surface border-amber-300 text-amber-900 hover:bg-amber-100 shrink-0"
              >
                الانتقال إلى إدارة المؤسسات
              </Button>
            </Card>
          )}
        </>
      )}

      {/* 2. Feedback Alert Banner (Role status) */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`p-4 rounded-xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 transition-all duration-200 ${
            statusMessage.includes('خطأ') || statusMessage.includes('فشل') || statusMessage.includes('رفض')
              ? 'bg-danger-50 border-danger-200 text-danger-800'
              : 'bg-success-50 border-success-200 text-success-800'
          }`}
        >
          {statusMessage.includes('خطأ') || statusMessage.includes('فشل') || statusMessage.includes('رفض') ? (
            <AlertTriangle className="w-4 h-4 shrink-0 text-danger-600" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-success-600" />
          )}
          <span className="leading-relaxed">{statusMessage}</span>
        </div>
      )}

      {/* 3. Section Card with Accessible Tablist (Page: organizations) */}
      {activePage === 'organizations' && (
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

          {/* Accessible Tablist (2x2 grid on mobile, flex on desktop) */}
          <div
            ref={tabsListRef}
            role="tablist"
            aria-label="تصنيف المؤسسات الصحية"
            className="grid grid-cols-2 sm:flex sm:flex-row gap-1.5 p-1 rounded-xl bg-app border border-border-subtle w-full sm:w-auto shrink-0"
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
                  className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-bold transition-all duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 focus-visible:ring-offset-1 select-none whitespace-nowrap ${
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
                          : tab.key === 'archived'
                          ? 'bg-slate-200 text-slate-800'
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
                  : activeTab === 'archived'
                  ? 'لا توجد مؤسسات مؤرشفة حالياً.'
                  : 'لا توجد مؤسسات صحية مسجلة في هذا القسم.'}
              </h3>
              <p className="text-xs text-ink-helper max-w-sm mx-auto leading-relaxed">
                {activeTab === 'pending'
                  ? 'جميع طلبات تسجيل المؤسسات تمت مراجعتها والبت فيها.'
                  : activeTab === 'archived'
                  ? 'سجلات المؤسسات المرفوضة أو المؤرشفة ستظهر هنا مع إمكانية استعادتها.'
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
            /* C. Organizations Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {filteredOrganizations.map((org) => {
                const isActionLoading = actionOrgId === org.id;
                const status = getOrgStatus(org);
                const isCTS = org.type === 'CTS';
                const isArchived = status === 'archived';
                const isVerified = status === 'verified';
                const isSuspended = status === 'suspended' || (!org.isVerified && !isArchived && suspendedOrgIds.has(org.id));
                const isPending = !isArchived && !isVerified && !isSuspended;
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
                        {/* Type Badge: Soft secondary for hospital, soft primary for CTS */}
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

                        {/* Status Badge */}
                        {isArchived ? (
                          <span className="inline-flex items-center justify-center select-none whitespace-nowrap text-xs px-2.5 py-1 rounded-full gap-1.5 bg-slate-100 text-slate-700 border border-slate-300 font-semibold">
                            <Archive className="w-3.5 h-3.5 text-slate-600" />
                            <span>مؤرشفة</span>
                          </span>
                        ) : isVerified ? (
                          <Badge
                            variant="secondary"
                            size="sm"
                            className="bg-secondary-50 text-secondary-700 border border-secondary-200 font-semibold"
                            icon={<CheckCircle2 className="w-3.5 h-3.5 text-secondary-700" />}
                          >
                            موثقة
                          </Badge>
                        ) : isSuspended ? (
                          <span className="inline-flex items-center justify-center select-none whitespace-nowrap text-xs px-2.5 py-1 rounded-full gap-1.5 bg-red-50 text-red-700 border border-red-200 font-semibold">
                            <PauseCircle className="w-3.5 h-3.5 text-red-700" />
                            <span>معلّقة</span>
                          </span>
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

                      {/* Organization Name: Protected with bdi dir="auto" */}
                      <div className="min-w-0">
                        <h3
                          className="text-base sm:text-lg font-bold text-ink leading-snug tracking-tight line-clamp-2 text-balance break-words [overflow-wrap:anywhere]"
                          title={org.name}
                        >
                          <bdi dir="auto" className="inline-block max-w-full break-words [overflow-wrap:anywhere]">{org.name}</bdi>
                        </h3>
                      </div>

                      {/* Metadata Rows in Arabic */}
                      <div className="space-y-2 pt-2 border-t border-border-divider text-xs text-ink-muted">
                        {/* Wilaya */}
                        <div className="flex items-center gap-2 min-w-0">
                          <MapPin className="w-4 h-4 text-primary-600 shrink-0" />
                          <span className="font-medium text-ink shrink-0">الولاية:</span>
                          <span className="font-semibold text-ink min-w-0 truncate">{wilayaText}</span>
                        </div>

                        {/* Phone */}
                        {org.phone && (
                          <div className="flex items-center gap-2 min-w-0">
                            <Phone className="w-4 h-4 text-secondary-700 shrink-0" />
                            <span className="font-medium text-ink shrink-0">الهاتف:</span>
                            <span className="font-semibold text-ink min-w-0 break-words [overflow-wrap:anywhere]">
                              <bdi dir="ltr" className="inline-block max-w-full break-words [overflow-wrap:anywhere]">{org.phone}</bdi>
                            </span>
                          </div>
                        )}

                        {/* Registration Date (createdAt) */}
                        {org.createdAt && (
                          <div className="flex items-center gap-2 min-w-0">
                            <Calendar className="w-4 h-4 text-ink-muted shrink-0" />
                            <span className="font-medium text-ink shrink-0">تاريخ التسجيل:</span>
                            <span className="font-semibold text-ink">
                              {formatDate(org.createdAt)}
                            </span>
                          </div>
                        )}

                        {/* Manager Email (Super Admin Only) */}
                        {org.managerEmail && (
                          <div className="flex items-center gap-2 min-w-0">
                            <Mail className="w-4 h-4 text-secondary-700 shrink-0" />
                            <span className="font-medium text-ink shrink-0">بريد المدير:</span>
                            <span className="font-semibold text-ink min-w-0 break-words [overflow-wrap:anywhere]">
                              <bdi dir="ltr" className="inline-block max-w-full break-words [overflow-wrap:anywhere]">{org.managerEmail}</bdi>
                            </span>
                          </div>
                        )}

                        {/* Archive details (if archived) */}
                        {isArchived && org.archivedAt && (
                          <div className="flex items-center gap-2 min-w-0">
                            <Archive className="w-4 h-4 text-slate-500 shrink-0" />
                            <span className="font-medium text-slate-600 shrink-0">تاريخ الأرشفة:</span>
                            <span className="font-semibold text-slate-800">
                              {formatDate(org.archivedAt)}
                            </span>
                          </div>
                        )}

                        {isArchived && org.archiveReason && org.archiveReason.trim().length > 0 && (
                          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1 mt-1 min-w-0">
                            <span className="font-semibold block text-slate-800 shrink-0">سبب الأرشفة:</span>
                            <p className="leading-relaxed leading-normal text-slate-700 break-words [overflow-wrap:anywhere]">{org.archiveReason}</p>
                          </div>
                        )}

                        {/* Account count with grammatically sound Arabic formatter */}
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-ink-muted shrink-0" />
                          <span className="font-medium text-ink">حسابات المؤسسة:</span>
                          <span className="font-bold text-ink">
                            {formatAccountCount(org._count?.users ?? 0)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Section */}
                    <div className="pt-3 border-t border-border-divider flex flex-col gap-2">
                      {isArchived ? (
                        /* Archived Org Action: Restore */
                        <button
                          type="button"
                          onClick={(e) => openConfirmDialog(org, 'restore', e.currentTarget)}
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
                              <RotateCcw className="w-4 h-4 text-white" />
                              <span>استعادة المؤسسة</span>
                            </>
                          )}
                        </button>
                      ) : isPending ? (
                        /* Pending Org Actions: Approve + Reject */
                        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                          <button
                            type="button"
                            onClick={(e) => openConfirmDialog(org, 'verify', e.currentTarget)}
                            disabled={isActionLoading}
                            className="flex-1 min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-secondary-700 hover:bg-secondary-800 text-white shadow-sm transition-colors duration-150 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 focus-visible:ring-offset-1 disabled:opacity-60 disabled:cursor-wait"
                          >
                            {isActionLoading ? (
                              <Loader2 className="w-4 h-4 text-white animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 text-white" />
                            )}
                            <span>اعتماد المؤسسة</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => openConfirmDialog(org, 'reject', e.currentTarget)}
                            disabled={isActionLoading}
                            className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-danger-200 text-danger-700 hover:bg-danger-50 transition-colors duration-150 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-500 focus-visible:ring-offset-1 disabled:opacity-60 disabled:cursor-wait"
                          >
                            <XCircle className="w-4 h-4 text-danger-700" />
                            <span>رفض الطلب</span>
                          </button>
                        </div>
                      ) : isSuspended ? (
                        /* Suspended Org Actions: View Stock (read-only) + Re-approve + Archive link */
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={(e) => openStockModal(org, e.currentTarget)}
                            disabled={isActionLoading}
                            className="w-full min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-surface border border-border-subtle text-ink hover:bg-app transition-colors duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 focus-visible:ring-offset-1 disabled:opacity-60"
                          >
                            <Boxes className="w-4 h-4 text-secondary-700" />
                            <span>عرض المخزون</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => openConfirmDialog(org, 'verify', e.currentTarget)}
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
                                <span>إعادة اعتماد المؤسسة</span>
                              </>
                            )}
                          </button>

                          {/* Secondary link for Archive (فهي ليست طلبًا جديدًا) */}
                          <div className="text-center pt-1">
                            <button
                              type="button"
                              onClick={(e) => openConfirmDialog(org, 'archive', e.currentTarget)}
                              disabled={isActionLoading}
                              className="text-xs text-ink-muted hover:text-danger-700 transition-colors inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-danger-500 rounded px-1 py-0.5"
                            >
                              <Archive className="w-3.5 h-3.5" />
                              <span>أرشفة المؤسسة</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* Verified Org Actions: View Stock (read-only) + Suspend + Archive */
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={(e) => openStockModal(org, e.currentTarget)}
                            disabled={isActionLoading}
                            className="w-full min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-surface border border-border-subtle text-ink hover:bg-app transition-colors duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 focus-visible:ring-offset-1 disabled:opacity-60"
                          >
                            <Boxes className="w-4 h-4 text-secondary-700" />
                            <span>عرض المخزون</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => openConfirmDialog(org, 'suspend', e.currentTarget)}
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
                                <PauseCircle className="w-4 h-4 text-danger-700" />
                                <span>تعليق التوثيق</span>
                              </>
                            )}
                          </button>

                          {/* Secondary less prominent link for Archive */}
                          <div className="text-center pt-1">
                            <button
                              type="button"
                              onClick={(e) => openConfirmDialog(org, 'archive', e.currentTarget)}
                              disabled={isActionLoading}
                              className="text-xs text-ink-muted hover:text-danger-700 transition-colors inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-danger-500 rounded px-1 py-0.5"
                            >
                              <Archive className="w-3.5 h-3.5" />
                              <span>أرشفة المؤسسة</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>
      )}

      {/* 4. Super Admin Read-Only Blood Requests Monitoring (Page: blood-requests) */}
      {activePage === 'blood-requests' && <AdminBloodRequestsPanel />}

      {/* 5. Accessible Confirmation Modal */}
      {confirmDialog.isOpen && confirmDialog.org && (
        <ModalPortal>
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
              className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface border border-border-subtle rounded-2xl p-5 sm:p-7 shadow-elevated space-y-4 sm:space-y-5 animate-in zoom-in-95 duration-150 text-start scrollbar-thin"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header Icon + Title */}
              <div className="flex items-start gap-3">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                    confirmDialog.actionType === 'verify' || confirmDialog.actionType === 'restore'
                      ? 'bg-secondary-50 border-secondary-200 text-secondary-700'
                      : 'bg-danger-50 border-danger-200 text-danger-700'
                  }`}
                >
                  {confirmDialog.actionType === 'verify' ? (
                    <ShieldCheck className="w-6 h-6" />
                  ) : confirmDialog.actionType === 'restore' ? (
                    <RotateCcw className="w-6 h-6" />
                  ) : confirmDialog.actionType === 'reject' ? (
                    <XCircle className="w-6 h-6" />
                  ) : (
                    <AlertTriangle className="w-6 h-6" />
                  )}
                </div>
                <div className="space-y-1">
                  <h3 id="confirm-dialog-title" className="text-base sm:text-lg font-bold text-ink">
                    {confirmDialog.actionType === 'verify'
                      ? confirmDialog.org?.suspendedAt || suspendedOrgIds.has(confirmDialog.org?.id || '')
                        ? 'تأكيد إعادة اعتماد المؤسسة الصحية'
                        : 'تأكيد اعتماد المؤسسة الصحية'
                      : confirmDialog.actionType === 'suspend'
                      ? 'تأكيد تعليق توثيق المؤسسة'
                      : confirmDialog.actionType === 'reject'
                      ? 'تأكيد رفض طلب المؤسسة'
                      : confirmDialog.actionType === 'archive'
                      ? 'تأكيد أرشفة المؤسسة الصحية'
                      : 'تأكيد استعادة المؤسسة'}
                  </h3>
                  <div
                    className="text-xs text-ink-muted font-semibold line-clamp-2 text-balance min-w-0 break-words [overflow-wrap:anywhere]"
                    title={confirmDialog.org.name}
                  >
                    <bdi dir="auto" className="inline-block max-w-full break-words [overflow-wrap:anywhere]">{confirmDialog.org.name}</bdi>
                  </div>
                </div>
              </div>

              {/* In-Dialog Error Banner (e.g. 409 active requests) */}
              {confirmDialog.error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-danger-50 border border-danger-200 text-danger-800 text-xs font-semibold flex items-center gap-2 leading-relaxed"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 text-danger-600" />
                  <span>{confirmDialog.error}</span>
                </div>
              )}

              {/* Light Gray Summary Card */}
              <div className="p-3.5 rounded-xl bg-surface-muted border border-border-subtle space-y-1.5 text-xs text-ink-muted">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink shrink-0">النوع:</span>
                  <span className="font-semibold text-ink">
                    {confirmDialog.org.type === 'CTS' ? 'مركز حقن الدم' : 'مستشفى'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="font-medium text-ink shrink-0">الولاية:</span>
                  <span className="font-semibold text-ink min-w-0 truncate text-end">
                    {confirmDialog.org.wilayaCode} -{' '}
                    {confirmDialog.org.wilaya?.nameAr ||
                      ALGERIA_WILAYAS[confirmDialog.org.wilayaCode] ||
                      'غير محددة'}
                  </span>
                </div>
                {confirmDialog.org.phone && (
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="font-medium text-ink shrink-0">الهاتف:</span>
                    <span className="font-semibold text-ink min-w-0 break-words [overflow-wrap:anywhere] text-end">
                      <bdi dir="ltr" className="inline-block max-w-full break-words [overflow-wrap:anywhere]">{confirmDialog.org.phone}</bdi>
                    </span>
                  </div>
                )}
                {confirmDialog.org.createdAt && (
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="font-medium text-ink shrink-0">تاريخ التسجيل:</span>
                    <span className="font-semibold text-ink">
                      {formatDate(confirmDialog.org.createdAt)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="font-medium text-ink shrink-0">بريد المدير:</span>
                  <span className="font-semibold text-ink min-w-0 break-words [overflow-wrap:anywhere] text-end">
                    {confirmDialog.org.managerEmail ? (
                      <bdi dir="ltr" className="inline-block max-w-full break-words [overflow-wrap:anywhere]">{confirmDialog.org.managerEmail}</bdi>
                    ) : (
                      <span className="text-ink-helper font-normal">غير متوفر</span>
                    )}
                  </span>
                </div>
              </div>

              {/* Description & Impact Summary */}
              <p id="confirm-dialog-desc" className="text-xs sm:text-sm text-ink-helper leading-relaxed">
                {confirmDialog.actionType === 'verify' ? (
                  confirmDialog.org?.suspendedAt || suspendedOrgIds.has(confirmDialog.org?.id || '') ? (
                    <>
                      سيؤدي إعادة اعتماد المؤسسة إلى استئناف توثيقها في شبكة الدم، وتمكينها مجددًا من ميزات المنصة المخصصة للمؤسسات الموثقة.
                    </>
                  ) : (
                    <>
                      سيؤدي اعتماد المؤسسة إلى توثيقها في شبكة الدم، وتمكينها من ميزات المنصة المخصصة للمؤسسات الموثقة.
                    </>
                  )
                ) : confirmDialog.actionType === 'suspend' ? (
                  <>
                    سيؤدي تعليق التوثيق إلى إيقاف حالة الاعتماد للمؤسسة مؤقتًا وتحويلها إلى حالة معلّقة، مع الاحتفاظ الكامل بسجلاتها وبياناتها في المنصة.
                  </>
                ) : confirmDialog.actionType === 'reject' ? (
                  <>
                    سيؤدي رفض الطلب إلى أرشفة المؤسسة وحجب تسجيل دخول مديرها وطاقمها، مع الاحتفاظ بكافة بياناتها دون حذف نهائي.
                  </>
                ) : confirmDialog.actionType === 'archive' ? (
                  <>
                    سيؤدي هذا الإجراء إلى أرشفة المؤسسة وإيقاف نشاطها وحجب وصول مسؤوليها. لن يتم حذف أي بيانات أو سجلات تاريخية للمؤسسة.
                  </>
                ) : (
                  <>
                    سيؤدي هذا الإجراء إلى استعادة المؤسسة من الأرشيف وإعادتها لحالة قيد التدقيق، ليتسنى مراجعتها وتوثيقها مجددًا.
                  </>
                )}
              </p>

              {/* Reason input for reject and archive */}
              {(confirmDialog.actionType === 'reject' || confirmDialog.actionType === 'archive') && (
                <div className="space-y-1.5">
                  <label htmlFor="archive-reason-input" className="text-xs font-medium text-ink block">
                    السبب (اختياري):
                  </label>
                  <textarea
                    id="archive-reason-input"
                    maxLength={300}
                    rows={2}
                    value={confirmDialog.reason}
                    onChange={(e) =>
                      setConfirmDialog((prev) => ({ ...prev, reason: e.target.value }))
                    }
                    placeholder="أدخل سبب الرفض أو الأرشفة هنا (300 حرف كحد أقصى)..."
                    className="w-full p-2.5 rounded-xl bg-app border border-border-subtle focus:border-secondary-500 focus:ring-1 focus:ring-secondary-500 text-xs text-ink resize-none outline-none transition-all placeholder:text-ink-helper"
                  />
                  <div className="text-[11px] text-ink-helper text-end">
                    {confirmDialog.reason.length} / 300
                  </div>
                </div>
              )}

              {/* Strict Organization Name Input ONLY for Archive */}
              {confirmDialog.actionType === 'archive' && (
                <div className="space-y-1.5 pt-2 border-t border-border-divider">
                  <label htmlFor="confirm-org-name-input" className="text-xs font-semibold text-danger-800 block break-words [overflow-wrap:anywhere]">
                    لتأكيد الأرشفة، يرجى كتابة اسم المؤسسة: "<bdi dir="ltr" className="inline-block max-w-full font-bold underline break-words [overflow-wrap:anywhere]">{confirmDialog.org.name}</bdi>"
                  </label>
                  <input
                    id="confirm-org-name-input"
                    type="text"
                    dir="auto"
                    value={confirmDialog.confirmNameInput}
                    onChange={(e) =>
                      setConfirmDialog((prev) => ({ ...prev, confirmNameInput: e.target.value }))
                    }
                    placeholder={confirmDialog.org.name}
                    className="w-full px-3 py-2 rounded-xl bg-surface border border-danger-300 focus:border-danger-500 focus:ring-1 focus:ring-danger-500 text-xs text-ink outline-none"
                  />
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-border-divider">
                <button
                  ref={cancelButtonRef}
                  type="button"
                  onClick={closeDialog}
                  disabled={confirmDialog.isSubmitting}
                  className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-surface border border-border-subtle hover:bg-surface-muted text-ink transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 disabled:opacity-60"
                >
                  إلغاء
                </button>

                <button
                  ref={confirmButtonRef}
                  type="button"
                  onClick={handleExecuteAction}
                  disabled={confirmDialog.isSubmitting || isArchiveConfirmDisabled}
                  className={`min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors duration-150 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed ${
                    confirmDialog.actionType === 'verify' || confirmDialog.actionType === 'restore'
                      ? 'bg-secondary-700 hover:bg-secondary-800 focus-visible:ring-secondary-500'
                      : 'bg-danger-600 hover:bg-danger-700 focus-visible:ring-danger-500'
                  }`}
                >
                  {confirmDialog.isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 text-white animate-spin" />
                      <span>جارٍ المعالجة...</span>
                    </>
                  ) : confirmDialog.actionType === 'verify' ? (
                    confirmDialog.org?.suspendedAt || suspendedOrgIds.has(confirmDialog.org?.id || '')
                      ? 'تأكيد إعادة الاعتماد'
                      : 'تأكيد الاعتماد'
                  ) : confirmDialog.actionType === 'suspend' ? (
                    'تأكيد التعليق'
                  ) : confirmDialog.actionType === 'reject' ? (
                    'تأكيد الرفض'
                  ) : confirmDialog.actionType === 'archive' ? (
                    'تأكيد الأرشفة'
                  ) : (
                    'تأكيد الاستعادة'
                  )}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* 6. Read-Only Stock Modal for Super Admin (Verified & Suspended Orgs) */}
      {stockModalOrg && (
        <ModalPortal>
          <div
            role="presentation"
            className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={closeStockModal}
          >
            <div
              ref={stockModalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-stock-modal-title"
              className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-surface border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-elevated space-y-5 text-start"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-border-divider">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Boxes className="w-5 h-5 text-secondary-700 shrink-0" />
                    <h3 id="admin-stock-modal-title" className="text-base sm:text-lg font-bold text-ink">
                      مخزون الدم — عرض للقراءة فقط
                    </h3>
                    {getOrgStatus(stockModalOrg) === 'suspended' || suspendedOrgIds.has(stockModalOrg.id) ? (
                      <Badge variant="danger" size="sm">
                        معلّقة
                      </Badge>
                    ) : (
                      <Badge variant="secondary" size="sm">
                        موثقة
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-ink-muted break-words [overflow-wrap:anywhere]">
                    <bdi dir="auto">{stockModalOrg.name}</bdi>
                  </p>
                </div>

                <button
                  ref={stockModalCloseRef}
                  type="button"
                  onClick={closeStockModal}
                  aria-label="إغلاق نافذة المخزون"
                  className="min-h-[44px] min-w-[44px] rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-500 shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <StockReadOnlyTable
                stock={stockModalItems}
                thresholds={stockModalThresholds}
                staleDays={stockModalStaleDays}
                isLoading={isLoadingStockModal}
                error={stockModalError}
                onRetry={() => loadOrgStockForModal(stockModalOrg.id)}
                noticeText="هذا العرض مخصص للاطلاع فقط من قِبل المشرف العام ولا يتيح تعديل الأرصدة."
              />

              <div className="flex justify-end pt-2 border-t border-border-divider">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeStockModal}
                  className="min-h-[44px]"
                >
                  إغلاق
                </Button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
