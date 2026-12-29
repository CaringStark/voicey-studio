import React, { useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { FloatingMenuPortal } from './FloatingMenuPortal';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  icon?: React.ReactNode;
}

interface CustomSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  size?: 'sm' | 'md';
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select option...',
  className = '',
  size = 'md',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const selectedOption = options.find((o) => o.value === value);

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`voicey-glass-pill w-full flex items-center justify-between gap-2 rounded-xl text-(--color-text) text-xs font-medium transition-all outline-none cursor-pointer ${
          size === 'sm' ? 'px-3 py-2' : 'px-3.5 py-2.5'
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          {selectedOption?.icon}
          <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-(--color-text-secondary) shrink-0 transition-transform ${
            isOpen ? 'rotate-180 text-(--color-system-blue)' : ''
          }`}
        />
      </button>

      <FloatingMenuPortal
        open={isOpen}
        anchorRef={triggerRef}
        onClose={() => setIsOpen(false)}
        matchTriggerWidth
        minWidth={190}
      >
        <div role="listbox" className="space-y-0.5">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full rounded-xl flex items-center justify-between px-3 py-2 text-xs text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'voicey-segment-active text-(--color-text) font-semibold'
                    : 'text-(--color-text-secondary) hover:bg-(--color-surface-muted)/50 hover:text-(--color-text)'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {opt.icon}
                  <div className="truncate">
                    <span>{opt.label}</span>
                    {opt.sublabel && (
                      <span className="block text-[10px] text-(--color-text-tertiary) font-normal">
                        {opt.sublabel}
                      </span>
                    )}
                  </div>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />}
              </button>
            );
          })}
        </div>
      </FloatingMenuPortal>
    </div>
  );
};
