import React from 'react';

interface StatusChipProps {
  status: string;
  size?: 'sm' | 'md';
}

export const StatusChip: React.FC<StatusChipProps> = ({ status, size = 'md' }) => {
  const s = status ? status.toUpperCase() : 'UNKNOWN';

  let colorClasses = "bg-slate-100 text-slate-700 border-slate-200";

  if (['ALERT', 'OOS', 'CRITICAL', 'OVERDUE', 'STOCKOUT_RISK', 'FAILED'].includes(s)) {
    colorClasses = "bg-red-50 text-red-700 border-red-200 font-semibold";
  } else if (['WATCH', 'REVIEW', 'MAJOR', 'AT_RISK', 'EXPIRING_SOON', 'PARTIAL', 'PAUSED'].includes(s)) {
    colorClasses = "bg-amber-50 text-amber-700 border-amber-200 font-medium";
  } else if (['STABLE', 'PASS', 'VALIDATED', 'ACTIVE', 'COMPLETE', 'APPROVED', 'HEALTHY', 'COMPLETED'].includes(s)) {
    colorClasses = "bg-emerald-50 text-emerald-700 border-emerald-200 font-medium";
  } else if (['IN_PROCESS', 'RUNNING', 'PROCESSING'].includes(s)) {
    colorClasses = "bg-indigo-50 text-indigo-700 border-indigo-200";
  } else if (['OPEN', 'MINOR', 'QUEUED'].includes(s)) {
    colorClasses = "bg-blue-50 text-blue-700 border-blue-200";
  }

  const sizeClasses = size === 'sm' ? "text-[11px] px-2 py-0.5" : "text-xs px-2.5 py-1";

  return (
    <span className={`inline-flex items-center rounded-full border tracking-wide uppercase ${sizeClasses} ${colorClasses}`}>
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-current opacity-70"></span>
      {status}
    </span>
  );
};
