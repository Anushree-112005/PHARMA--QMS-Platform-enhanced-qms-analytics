import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '../lib/api';

export interface GlobalFilterState {
  year: number | 'ALL';
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'ALL';
  month: number | 'ALL';
  department: string | 'ALL';
}

export interface AvailableFilterOptions {
  years: number[];
  quarters: ('Q1' | 'Q2' | 'Q3' | 'Q4')[];
  months: { number: number; name: string }[];
  departments: string[];
}

interface GlobalFilterContextType {
  filters: GlobalFilterState;
  setYear: (year: number | 'ALL') => void;
  setQuarter: (quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'ALL') => void;
  setMonth: (month: number | 'ALL') => void;
  setDepartment: (dept: string | 'ALL') => void;
  clearFilters: () => void;
  getFilterQueryParams: () => Record<string, any>;
  isFilterActive: boolean;
  availableOptions: AvailableFilterOptions;
  setAvailableOptions: (options: AvailableFilterOptions) => void;
  allowedMonthsForSelectedQuarter: number[];
}

const ALL_MONTHS = [
  { number: 1, name: 'Jan' }, { number: 2, name: 'Feb' }, { number: 3, name: 'Mar' },
  { number: 4, name: 'Apr' }, { number: 5, name: 'May' }, { number: 6, name: 'Jun' },
  { number: 7, name: 'Jul' }, { number: 8, name: 'Aug' }, { number: 9, name: 'Sep' },
  { number: 10, name: 'Oct' }, { number: 11, name: 'Nov' }, { number: 12, name: 'Dec' }
];

const QUARTER_MONTH_MAP: Record<string, number[]> = {
  Q1: [1, 2, 3],
  Q2: [4, 5, 6],
  Q3: [7, 8, 9],
  Q4: [10, 11, 12]
};

const DEFAULT_OPTIONS: AvailableFilterOptions = {
  years: [2026, 2025, 2024],
  quarters: ['Q1', 'Q2', 'Q3', 'Q4'],
  months: ALL_MONTHS,
  departments: [
    'Manufacturing',
    'Quality Assurance',
    'Quality Control',
    'Engineering',
    'API Synthesis',
    'Packaging'
  ]
};

const GlobalFilterContext = createContext<GlobalFilterContextType | undefined>(undefined);

export const GlobalFilterProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [filters, setFilters] = useState<GlobalFilterState>({
    year: 'ALL',
    quarter: 'ALL',
    month: 'ALL',
    department: 'ALL'
  });

  const [availableOptions, setAvailableOptions] = useState<AvailableFilterOptions>(DEFAULT_OPTIONS);

  // Compute allowed months based on selected quarter
  const allowedMonthsForSelectedQuarter: number[] =
    filters.quarter !== 'ALL' && QUARTER_MONTH_MAP[filters.quarter]
      ? QUARTER_MONTH_MAP[filters.quarter]
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  // Filter dependency logic: Year change
  const setYear = (newYear: number | 'ALL') => {
    setFilters(prev => ({
      ...prev,
      year: newYear
    }));
  };

  // Filter dependency logic: Quarter change (restricts month to that quarter)
  const setQuarter = (newQuarter: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'ALL') => {
    setFilters(prev => {
      let updatedMonth = prev.month;
      if (newQuarter !== 'ALL') {
        const validMonths = QUARTER_MONTH_MAP[newQuarter] || [];
        // If current selected month is not in this quarter, reset month to 'ALL'
        if (prev.month !== 'ALL' && !validMonths.includes(prev.month as number)) {
          updatedMonth = 'ALL';
        }
      }
      return {
        ...prev,
        quarter: newQuarter,
        month: updatedMonth
      };
    });
  };

  // Filter dependency logic: Month change (automatically aligns quarter to that month)
  const setMonth = (newMonth: number | 'ALL') => {
    setFilters(prev => {
      let updatedQuarter = prev.quarter;
      if (newMonth !== 'ALL') {
        const m = Number(newMonth);
        if ([1, 2, 3].includes(m)) updatedQuarter = 'Q1';
        else if ([4, 5, 6].includes(m)) updatedQuarter = 'Q2';
        else if ([7, 8, 9].includes(m)) updatedQuarter = 'Q3';
        else if ([10, 11, 12].includes(m)) updatedQuarter = 'Q4';
      }
      return {
        ...prev,
        month: newMonth,
        quarter: updatedQuarter
      };
    });
  };

  const setDepartment = (newDept: string | 'ALL') => {
    setFilters(prev => ({
      ...prev,
      department: newDept
    }));
  };

  const clearFilters = () => {
    setFilters({
      year: 'ALL',
      quarter: 'ALL',
      month: 'ALL',
      department: 'ALL'
    });
  };

  const isFilterActive =
    filters.year !== 'ALL' ||
    filters.quarter !== 'ALL' ||
    filters.month !== 'ALL' ||
    filters.department !== 'ALL';

  const getFilterQueryParams = (): Record<string, any> => {
    const params: Record<string, any> = {};
    if (filters.year !== 'ALL') params.year = Number(filters.year);
    if (filters.quarter !== 'ALL') params.quarter = filters.quarter;
    if (filters.month !== 'ALL') params.month = Number(filters.month);
    if (filters.department !== 'ALL') params.department = filters.department;
    return params;
  };

  return (
    <GlobalFilterContext.Provider
      value={{
        filters,
        setYear,
        setQuarter,
        setMonth,
        setDepartment,
        clearFilters,
        getFilterQueryParams,
        isFilterActive,
        availableOptions,
        setAvailableOptions,
        allowedMonthsForSelectedQuarter
      }}
    >
      {children}
    </GlobalFilterContext.Provider>
  );
};

export const useGlobalFilters = (): GlobalFilterContextType => {
  const context = useContext(GlobalFilterContext);
  if (!context) {
    throw new Error('useGlobalFilters must be used within a GlobalFilterProvider');
  }
  return context;
};

