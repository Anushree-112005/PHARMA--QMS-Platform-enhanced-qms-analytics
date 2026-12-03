import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface FilterOption {
  value: string | number;
  label: string;
  disabled?: boolean;
  disabledReason?: string;
}

interface FilterDropdownProps {
  label: string;
  icon?: React.ReactNode;
  value: string | number;
  options: FilterOption[];
  onChange: (value: any) => void;
  subLabel?: React.ReactNode;
}

export const FilterDropdown: React.FC<FilterDropdownProps> = ({
  label,
  icon,
  value,
  options,
  onChange,
  subLabel
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Find active option label
  const activeOption = options.find((opt) => opt.value === value);
  const displayLabel = activeOption ? activeOption.label : 'Select';

  return (
    <div className="relative" ref={dropdownRef}>
      <div className="flex items-center justify-between mb-1">
        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
          {icon}
          <span>{label}</span>
        </label>
        {subLabel && <div className="text-[10px]">{subLabel}</div>}
      </div>

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full px-2.5 py-1.5 bg-white border rounded-lg text-xs font-medium text-left flex items-center justify-between transition-all shadow-2xs cursor-pointer ${
          isOpen
            ? 'border-blue-500 ring-2 ring-blue-500/20 text-blue-900 bg-blue-50/20'
            : 'border-slate-200 hover:border-slate-300 text-slate-800'
        }`}
      >
        <span className="truncate pr-2 font-medium">{displayLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-blue-600' : ''
          }`}
        />
      </button>

      {/* Floating Menu */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-full min-w-[190px] max-h-64 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-1 divide-y divide-slate-50 animate-in fade-in zoom-in-95 duration-100">
          <div className="space-y-0.5">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              const isDisabled = !!opt.disabled;

              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    if (!isDisabled) {
                      onChange(opt.value);
                      setIsOpen(false);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-left ${
                    isDisabled
                      ? 'text-slate-300 bg-slate-50/40 cursor-not-allowed'
                      : isSelected
                      ? 'bg-blue-50 text-blue-700 font-bold'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="truncate">{opt.label}</span>
                    {isDisabled && opt.disabledReason && (
                      <span className="text-[9px] font-normal text-slate-400">
                        {opt.disabledReason}
                      </span>
                    )}
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0 ml-1.5" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

