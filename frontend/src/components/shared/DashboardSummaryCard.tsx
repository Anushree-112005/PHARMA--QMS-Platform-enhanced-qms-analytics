import React from 'react';
import { LucideIcon } from 'lucide-react';

interface DashboardSummaryCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  badge?: string;
  badgeType?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  onClick?: () => void;
}

export const DashboardSummaryCard: React.FC<DashboardSummaryCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  badge,
  badgeType = 'neutral',
  onClick
}) => {
  const badgeClasses = {
    neutral: 'bg-slate-100 text-slate-700 border-slate-200',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    info: 'bg-blue-50 text-blue-700 border-blue-200'
  };

  const valStr = value !== undefined && value !== null ? String(value) : '—';
  const isLongValue = valStr.length > 8;
  const isMediumValue = valStr.length > 5;

  return (
    <div
      onClick={onClick}
      className={`p-4 rounded-xl border bg-white border-slate-200/90 shadow-xs transition-all overflow-hidden flex flex-col justify-between ${
        onClick ? 'cursor-pointer hover:border-slate-300 hover:shadow-sm' : ''
      }`}
    >
      <div>
        <div className="flex items-center justify-between mb-2 gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 tracking-wide uppercase truncate" title={title}>
            {title}
          </span>
          <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-200/80 text-blue-600 shrink-0">
            <Icon className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-1.5 mt-1 min-w-0">
          <span
            title={valStr}
            className={`font-extrabold text-slate-900 tracking-tight truncate min-w-0 ${
              isLongValue
                ? 'text-base font-sans font-bold'
                : isMediumValue
                ? 'text-xl font-mono'
                : 'text-2xl font-mono'
            }`}
          >
            {valStr}
          </span>
          {badge && (
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${badgeClasses[badgeType]}`}
            >
              {badge}
            </span>
          )}
        </div>
      </div>

      {subtitle && (
        <span className="text-[11px] text-slate-500 mt-2 block truncate" title={subtitle}>
          {subtitle}
        </span>
      )}
    </div>
  );
};
