import type { FC } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Archive,
  CheckCircle2,
  CircleDot,
  Clock,
  Info,
  XCircle,
} from 'lucide-react';
import type { RequestStatus, UrgencyLevel } from '../../types/bloodRequest';
import { getRequestStatusLabel, getUrgencyLabel } from '../../lib/bloodRequestLabels';

export const UrgencyBadge: FC<{ urgency: UrgencyLevel }> = ({ urgency }) => {
  const config: Record<
    UrgencyLevel,
    { className: string; icon: JSX.Element }
  > = {
    CRITICAL: {
      className: 'bg-danger-50 text-danger-700 border-danger-200',
      icon: <AlertOctagon className="w-3.5 h-3.5 text-danger-700 shrink-0" />,
    },
    HIGH: {
      className: 'bg-primary-50 text-primary-700 border-primary-200',
      icon: <AlertTriangle className="w-3.5 h-3.5 text-primary-700 shrink-0" />,
    },
    MEDIUM: {
      className: 'bg-warning-50 text-warning-800 border-warning-200',
      icon: <Clock className="w-3.5 h-3.5 text-warning-800 shrink-0" />,
    },
    LOW: {
      className: 'bg-info-50 text-info-700 border-info-200',
      icon: <Info className="w-3.5 h-3.5 text-info-700 shrink-0" />,
    },
  };

  const current = config[urgency];
  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap select-none ${current.className}`}
    >
      {current.icon}
      <span>{getUrgencyLabel(urgency)}</span>
    </span>
  );
};

export const RequestStatusBadge: FC<{ status: RequestStatus }> = ({ status }) => {
  const config: Record<
    RequestStatus,
    { className: string; icon: JSX.Element }
  > = {
    OPEN: {
      className: 'bg-secondary-50 text-secondary-700 border-secondary-200',
      icon: <CircleDot className="w-3.5 h-3.5 text-secondary-700 shrink-0" />,
    },
    CANCELLED: {
      className: 'bg-slate-100 text-slate-700 border-slate-200',
      icon: <XCircle className="w-3.5 h-3.5 text-slate-700 shrink-0" />,
    },
    FULFILLED: {
      className: 'bg-success-50 text-success-700 border-success-200',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-success-700 shrink-0" />,
    },
    CLOSED: {
      className: 'bg-slate-100 text-slate-700 border-slate-200',
      icon: <Archive className="w-3.5 h-3.5 text-slate-700 shrink-0" />,
    },
  };

  const current = config[status];
  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap select-none ${current.className}`}
    >
      {current.icon}
      <span>{getRequestStatusLabel(status)}</span>
    </span>
  );
};
