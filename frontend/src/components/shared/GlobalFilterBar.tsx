import React from 'react';
import {
  Filter,
  RotateCcw,
  Calendar,
  Building2,
  CheckCircle2,
  SlidersHorizontal,
  Clock
} from 'lucide-react';
import { useGlobalFilters } from '../../context/GlobalFilterContext';
import { FilterDropdown, FilterOption } from './FilterDropdown';

interface GlobalFilterBarProps {
  lastRefresh?: string;
  onRefresh?: () => void;
  loading?: boolean;
}

export const GlobalFilterBar: React.FC<GlobalFilterBarProps> = ({
  lastRefresh,
  onRefresh,
  loading = false
}) => {
  const {
    filters,
    setYear,
    setQuarter,
    setMonth,
    setDepartment,
    clearFilters,
    isFilterActive,
    availableOptions,
    allowedMonthsForSelectedQuarter
  } = useGlobalFilters();

  // Option lists for Custom FilterDropdowns
  const yearOptions: FilterOption[] = [
    { value: 'ALL', label: 'All Years' },
    ...availableOptions.years.map((y) => ({
      value: y,
      label: String(y)
    }))
  ];

  const quarterOptions: FilterOption[] = [
    { value: 'ALL', label: 'All Quarters (Full Year)' },
    { value: 'Q1', label: 'Q1 (Jan - Mar)' },
    { value: 'Q2', label: 'Q2 (Apr - Jun)' },
    { value: 'Q3', label: 'Q3 (Jul - Sep)' },
    { value: 'Q4', label: 'Q4 (Oct - Dec)' }
  ];

  const monthOptions: FilterOption[] = [
    { value: 'ALL', label: 'All Months' },
    ...availableOptions.months.map((m) => {
      const isAllowed = allowedMonthsForSelectedQuarter.includes(m.number);
      return {
        value: m.number,
        label: m.name,
        disabled: !isAllowed,
        disabledReason: !isAllowed ? '(Outside Quarter)' : undefined
      };
    })
  ];

  const departmentOptions: FilterOption[] = [
    { value: 'ALL', label: 'All Departments' },
    ...availableOptions.departments.map((d) => ({
      value: d,
      label: d
    }))
  ];

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs space-y-3.5">
      {/* Top row: label + active status + clear filters + refresh */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 text-xs">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/60">
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </span>
          <span className="font-bold text-slate-800">Global QMS Analytics Filters</span>
          {isFilterActive ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              Active Filters Applied
            </span>
          ) : (
            <span className="text-[11px] text-slate-400 font-medium">All Quality Records</span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {lastRefresh && (
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-400 font-mono">
              <Clock className="w-3 h-3 text-slate-400" />
              <span>Refreshed: {new Date(lastRefresh).toLocaleTimeString()}</span>
            </div>
          )}

          {isFilterActive && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
              title="Reset all filters to All"
            >
              <RotateCcw className="w-3 h-3" />
              Clear Filters
            </button>
          )}

          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={loading}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          )}
        </div>
      </div>

      {/* Filter controls row with rock-solid Light Theme Custom Dropdowns */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {/* Year Dropdown */}
        <FilterDropdown
          label="Year"
          icon={<Calendar className="w-3 h-3 text-blue-600" />}
          value={filters.year}
          options={yearOptions}
          onChange={(val) => setYear(val)}
        />

        {/* Quarter Dropdown */}
        <FilterDropdown
          label="Quarter"
          value={filters.quarter}
          options={quarterOptions}
          onChange={(val) => setQuarter(val)}
        />

        {/* Month Dropdown */}
        <FilterDropdown
          label="Month"
          subLabel={
            filters.quarter !== 'ALL' ? (
              <span className="text-blue-600 font-mono font-bold">({filters.quarter})</span>
            ) : undefined
          }
          value={filters.month}
          options={monthOptions}
          onChange={(val) => setMonth(val)}
        />

        {/* Department Dropdown */}
        <FilterDropdown
          label="Department"
          icon={<Building2 className="w-3 h-3 text-blue-600" />}
          value={filters.department}
          options={departmentOptions}
          onChange={(val) => setDepartment(val)}
        />
      </div>
    </div>
  );
};
