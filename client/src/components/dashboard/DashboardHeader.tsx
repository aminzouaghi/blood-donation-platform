import type { FC } from 'react';
import { User as UserIcon, Shield, Building2, Stethoscope, Droplet } from 'lucide-react';
import type { User, Role } from '../../types/auth';
import { Card, Badge } from '../ui';

interface DashboardHeaderProps {
  user: User;
}

const ROLE_INFO: Record<
  Role,
  {
    label: string;
    variant: 'primary' | 'secondary' | 'info' | 'danger';
    subtitle: string;
    icon: typeof UserIcon;
  }
> = {
  DONOR: {
    label: 'متبرع',
    variant: 'primary',
    subtitle: 'شكرًا لانضمامك، جاهزيتك للتبرع قد تنقذ حياة في حالات الطوارئ',
    icon: Droplet,
  },
  SUPER_ADMIN: {
    label: 'مشرف عام',
    variant: 'danger',
    subtitle: 'إدارة وتوثيق المؤسسات الصحية ومتابعة شبكة التبرع الوطنية',
    icon: Shield,
  },
  ORG_MANAGER: {
    label: 'مدير مؤسسة',
    variant: 'secondary',
    subtitle: 'إدارة شؤون المنشأة الصحية والطاقم الطبي وتنسيق الإمداد',
    icon: Building2,
  },
  ORG_STAFF: {
    label: 'طاقم طبي',
    variant: 'info',
    subtitle: 'متابعة نداءات الدم وإدارة مخزون الفصائل في المنشأة',
    icon: Stethoscope,
  },
};

export const DashboardHeader: FC<DashboardHeaderProps> = ({ user }) => {
  const roleConfig = ROLE_INFO[user.role] || {
    label: user.role,
    variant: 'primary' as const,
    subtitle: 'مرحباً بك في شبكة الدم',
    icon: UserIcon,
  };

  const Icon = roleConfig.icon;
  // Brief display name from email (e.g. "karim.donor" from "karim.donor@example.com")
  const displayName = user.email.split('@')[0];

  return (
    <Card className="p-5 sm:p-6 bg-surface border-border-subtle shadow-card rounded-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-surface-muted border border-border-subtle flex items-center justify-center text-ink shrink-0 shadow-sm">
            <Icon className="w-6 h-6 text-primary-600" />
          </div>

          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
                مرحباً بك، {displayName}
              </h1>
              <Badge variant={roleConfig.variant} size="md">
                {roleConfig.label}
              </Badge>
            </div>

            <p className="text-xs sm:text-sm text-ink-helper mt-1 leading-relaxed">
              {roleConfig.subtitle}
            </p>
          </div>
        </div>

        <div className="text-xs text-ink-helper font-medium bg-app px-3.5 py-1.5 rounded-xl border border-border-subtle self-start sm:self-auto">
          <span className="text-ink-muted ms-1 font-semibold">الحساب:</span>
          <bdi dir="ltr">{user.email}</bdi>
        </div>
      </div>
    </Card>
  );
};
