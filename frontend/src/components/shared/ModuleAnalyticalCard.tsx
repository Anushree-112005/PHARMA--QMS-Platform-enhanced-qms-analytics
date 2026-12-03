import React, { useState, useId } from 'react';
import { LucideIcon, TrendingUp, BarChart2, Activity, ArrowRight } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell
} from 'recharts';

export type ModuleTheme = 'rose' | 'purple' | 'emerald' | 'blue';

export interface MetricItem {
  label: string;
  value: string | number;
  highlight?: 'normal' | 'danger' | 'warning' | 'success';
  tooltip?: string;
}

export interface ModuleAnalyticalCardProps {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  total: number;
  open: number;
  closed: number;
  additionalMetrics: MetricItem[];
  trendData?: { month: string; count: number }[];
  onNavigate?: () => void;
  navigateLabel?: string;
  statusBadge?: string;
  theme?: ModuleTheme;
}

interface ModuleThemeConfig {
  accentLine: string;
  iconBg: string;
  iconColor: string;
  iconBorder: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  chartStroke: string;
  chartFillGradientStart: string;
  chartFillGradientEnd: string;
  barColor: string;
  barActiveColor: string;
}

const THEME_CONFIGS: Record<ModuleTheme, ModuleThemeConfig> = {
  rose: {
    accentLine: 'from-rose-500 via-rose-400 to-amber-400',
    iconBg: 'bg-rose-50',
    iconColor: 'text-rose-600',
    iconBorder: 'border-rose-200/80',
    badgeBg: 'bg-rose-50/80',
    badgeText: 'text-rose-700',
    badgeBorder: 'border-rose-200',
    chartStroke: '#e11d48',
    chartFillGradientStart: '#f43f5e',
    chartFillGradientEnd: '#fff1f2',
    barColor: '#fda4af',
    barActiveColor: '#e11d48'
  },
  purple: {
    accentLine: 'from-violet-600 via-purple-500 to-indigo-400',
    iconBg: 'bg-purple-50',
    iconColor: 'text-purple-600',
    iconBorder: 'border-purple-200/80',
    badgeBg: 'bg-purple-50/80',
    badgeText: 'text-purple-700',
    badgeBorder: 'border-purple-200',
    chartStroke: '#8b5cf6',
    chartFillGradientStart: '#a855f7',
    chartFillGradientEnd: '#faf5ff',
    barColor: '#d8b4fe',
    barActiveColor: '#7c3aed'
  },
  emerald: {
    accentLine: 'from-emerald-500 via-teal-500 to-cyan-400',
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    iconBorder: 'border-emerald-200/80',
    badgeBg: 'bg-emerald-50/80',
    badgeText: 'text-emerald-700',
    badgeBorder: 'border-emerald-200',
    chartStroke: '#10b981',
    chartFillGradientStart: '#34d399',
    chartFillGradientEnd: '#ecfdf5',
    barColor: '#a7f3d0',
    barActiveColor: '#059669'
  },
  blue: {
    accentLine: 'from-blue-600 via-cyan-500 to-sky-400',
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-600',
    iconBorder: 'border-blue-200/80',
    badgeBg: 'bg-blue-50/80',
    badgeText: 'text-blue-700',
    badgeBorder: 'border-blue-200',
    chartStroke: '#2563eb',
    chartFillGradientStart: '#38bdf8',
    chartFillGradientEnd: '#f0f9ff',
    barColor: '#93c5fd',
    barActiveColor: '#1d4ed8'
  }
};

export const ModuleAnalyticalCard: React.FC<ModuleAnalyticalCardProps> = ({
  title,
  subtitle,
  icon: Icon,
  total,
  open,
  closed,
  additionalMetrics,
  trendData = [],
  onNavigate,
  navigateLabel,
  statusBadge,
  theme
}) => {
  const [chartMode, setChartMode] = useState<'area' | 'bar'>('area');
  const gradientId = useId().replace(/:/g, '_');

  // Auto-detect theme if not explicitly passed
  const activeTheme: ModuleTheme =
    theme ||
    (title.toLowerCase().includes('deviation')
      ? 'rose'
      : title.toLowerCase().includes('investigation') || title.toLowerCase().includes('rca')
      ? 'purple'
      : title.toLowerCase().includes('capa')
      ? 'emerald'
      : 'blue');

  const themeConfig = THEME_CONFIGS[activeTheme];

  // Closure and resolution statistics
  const closureRate = total > 0 ? Math.round((closed / total) * 100) : 100;
  const openRate = total > 0 ? 100 - closureRate : 0;

  // Trend data statistics
  const totalTrendVolume = trendData.reduce((acc, curr) => acc + (curr.count || 0), 0);
  const peakItem = trendData.length > 0
    ? trendData.reduce((max, curr) => (curr.count > max.count ? curr : max), trendData[0])
    : null;
  const avgMonthly = trendData.length > 0
    ? (totalTrendVolume / trendData.length).toFixed(1)
    : '0';

  const getHighlightClass = (type?: string) => {
    switch (type) {
      case 'danger':
        return 'bg-rose-50/80 border-rose-200/90 text-rose-700';
      case 'warning':
        return 'bg-amber-50/80 border-amber-200/90 text-amber-800';
      case 'success':
        return 'bg-emerald-50/80 border-emerald-200/90 text-emerald-800';
      default:
        return 'bg-slate-50 border-slate-200/80 text-slate-800';
    }
  };

  // Custom Chart Tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const val = payload[0].value ?? 0;
      const pct = totalTrendVolume > 0 ? ((val / totalTrendVolume) * 100).toFixed(1) : 0;
      return (
        <div className="bg-slate-900/95 backdrop-blur-xs text-white px-3 py-2 rounded-lg shadow-xl text-xs border border-slate-700/80 pointer-events-none z-50">
          <div className="font-semibold text-slate-300 text-[11px] tracking-wide uppercase">{label}</div>
          <div className="flex items-center gap-2 mt-1">
            <span className="font-bold text-white text-xs font-mono">{val} records</span>
            {totalTrendVolume > 0 && <span className="text-slate-400 text-[10px]">({pct}% of total)</span>}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="group relative bg-white border border-slate-200/90 hover:border-slate-300 rounded-2xl shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden">
      {/* Top Accent Gradient Line */}
      <div className={`h-1 w-full bg-gradient-to-r ${themeConfig.accentLine}`} />

      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        {/* 1. Header Section - Clean & Distinguishable, No Repetitive Button */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`p-2.5 rounded-xl border shrink-0 ${themeConfig.iconBg} ${themeConfig.iconColor} ${themeConfig.iconBorder} shadow-2xs`}
            >
              <Icon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 tracking-tight truncate" title={title}>
                {title}
              </h3>
              {subtitle && (
                <p className="text-xs text-slate-500 font-medium truncate" title={subtitle}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {statusBadge && (
              <span
                className={`text-[11px] font-mono px-2.5 py-0.5 rounded-md border font-semibold ${themeConfig.badgeBg} ${themeConfig.badgeText} ${themeConfig.badgeBorder}`}
              >
                {statusBadge}
              </span>
            )}

            {onNavigate && (
              <button
                type="button"
                onClick={onNavigate}
                title={`Open full ${title} module`}
                className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors px-2.5 py-1 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 cursor-pointer shadow-2xs"
              >
                <span>{navigateLabel || 'View Module'}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            )}
          </div>
        </div>

        {/* 2. Middle Section: Side-by-side KPI & Operational Attributes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-3.5 border-t border-slate-100">
          {/* Left Column: Total Volume & Status Breakdown */}
          <div className="bg-slate-50/70 rounded-xl p-3.5 border border-slate-200/70 flex flex-col justify-between space-y-2.5">
            <div className="flex items-baseline justify-between">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 tracking-tight font-mono">
                  {total}
                </span>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Total Records
                </span>
              </div>

              <div
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1.5 ${
                  closureRate >= 80
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : closureRate >= 60
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
                title={`Resolution status: ${closed} of ${total} records finalized`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    closureRate >= 80 ? 'bg-emerald-500' : closureRate >= 60 ? 'bg-blue-500' : 'bg-amber-500'
                  }`}
                />
                <span>{closureRate}% Resolved</span>
              </div>
            </div>

            {/* Segmented Status Track Bar */}
            <div
              className="w-full h-2 rounded-full bg-slate-200/70 overflow-hidden flex"
              title={`Closed: ${closed} (${closureRate}%) | Open: ${open} (${openRate}%)`}
            >
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${closureRate}%` }}
              />
              <div
                className="h-full bg-amber-400 transition-all duration-500"
                style={{ width: `${openRate}%` }}
              />
            </div>

            {/* Split Counts Row: Open vs Closed */}
            <div className="flex items-center justify-between text-xs px-0.5">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span className="text-slate-600 text-xs font-medium">Open:</span>
                <span className="font-mono font-bold text-slate-900 text-xs">{open}</span>
                {open > 0 && (
                  <span className="text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                    Active
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-slate-600 text-xs font-medium">Closed:</span>
                <span className="font-mono font-bold text-slate-900 text-xs">{closed}</span>
              </div>
            </div>
          </div>

          {/* Right Column: Operational Attributes 2x2 Grid (Generous width, no overlap!) */}
          <div className="grid grid-cols-2 gap-2">
            {additionalMetrics.map((m, idx) => (
              <div
                key={idx}
                title={m.tooltip || `${m.label}: ${m.value}`}
                className={`p-2.5 rounded-xl border flex flex-col justify-between transition-colors ${getHighlightClass(
                  m.highlight
                )}`}
              >
                <span className="text-[11px] text-slate-500 font-medium truncate block">
                  {m.label}
                </span>
                <span className="font-mono text-sm font-bold truncate block mt-1">
                  {m.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Bottom Section: Full-Width Monthly Volume Trend */}
        <div className="pt-3.5 border-t border-slate-100 flex flex-col">
          {/* Graph Header with View Toggle & Metric Callouts */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-slate-400" />
              <span className="text-xs text-slate-700 uppercase font-bold tracking-wider">
                Monthly Activity Trend
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>
                  Peak: <strong className="font-mono text-slate-900">{peakItem ? `${peakItem.month} (${peakItem.count})` : '0'}</strong>
                </span>
                <span className="text-slate-300">|</span>
                <span>
                  Avg: <strong className="font-mono text-slate-900">{avgMonthly}/mo</strong>
                </span>
              </div>

              {/* Mode Toggle: Area vs Bar */}
              <div className="flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setChartMode('area')}
                  title="View continuous trend line"
                  className={`px-1.5 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                    chartMode === 'area'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <TrendingUp className="w-3 h-3" />
                  <span>Area</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('bar')}
                  title="View monthly distribution bars"
                  className={`px-1.5 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                    chartMode === 'bar'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <BarChart2 className="w-3 h-3" />
                  <span>Bars</span>
                </button>
              </div>
            </div>
          </div>

          {/* Chart Canvas */}
          <div className="h-24 w-full pt-1">
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                {chartMode === 'area' ? (
                  <AreaChart
                    data={trendData}
                    margin={{ top: 6, right: 8, left: 8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={`gradient-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor={themeConfig.chartFillGradientStart}
                          stopOpacity={0.4}
                        />
                        <stop
                          offset="95%"
                          stopColor={themeConfig.chartFillGradientEnd}
                          stopOpacity={0.0}
                        />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="month"
                      axisLine={{ stroke: '#e2e8f0' }}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: '#64748b', fontWeight: 500 }}
                      interval={0}
                      tickFormatter={(m: string) => (m.length > 3 ? m.slice(0, 3) : m)}
                    />
                    <YAxis hide domain={[0, 'auto']} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke={themeConfig.chartStroke}
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill={`url(#gradient-${gradientId})`}
                      activeDot={{
                        r: 4.5,
                        fill: themeConfig.chartStroke,
                        stroke: '#ffffff',
                        strokeWidth: 2
                      }}
                    />
                  </AreaChart>
                ) : (
                  <BarChart
                    data={trendData}
                    margin={{ top: 6, right: 8, left: 8, bottom: 0 }}
                  >
                    <XAxis
                      dataKey="month"
                      axisLine={{ stroke: '#e2e8f0' }}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: '#64748b', fontWeight: 500 }}
                      interval={0}
                      tickFormatter={(m: string) => (m.length > 3 ? m.slice(0, 3) : m)}
                    />
                    <YAxis hide domain={[0, 'auto']} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {trendData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={
                            peakItem && entry.count === peakItem.count && peakItem.count > 0
                              ? themeConfig.barActiveColor
                              : themeConfig.barColor
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                )}
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 bg-slate-50/50 rounded-lg border border-dashed border-slate-200">
                No trend activity recorded
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
