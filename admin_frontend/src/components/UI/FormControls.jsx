import React, { useState, useRef } from 'react';
import { cn } from '../../utils/helpers';
import { useClickOutside } from '../../hooks/useHooks';

export function Tooltip({ children, content, position = 'top' }) {
  const [isVisible, setIsVisible] = useState(false);

  const positions = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2'
  };

  return (
    <div className="relative inline-flex">
      <div
        onMouseEnter={() => setIsVisible(true)}
        onMouseLeave={() => setIsVisible(false)}
        onFocus={() => setIsVisible(true)}
        onBlur={() => setIsVisible(false)}
      >
        {children}
      </div>
      {isVisible && (
        <div
          role="tooltip"
          className={cn(
            'absolute z-50 px-2 py-1 text-xs text-white bg-neutral-900 rounded whitespace-nowrap pointer-events-none',
            positions[position]
          )}
        >
          {content}
        </div>
      )}
    </div>
  );
}

export function Select({ 
  label, 
  options, 
  value, 
  onChange, 
  placeholder = 'Select...',
  className 
}) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef();

  useClickOutside(ref, () => setIsOpen(false));

  const selectedOption = options.find(opt => opt.value === value);

  return (
    <div className={cn('relative', className)} ref={ref}>
      {label && (
        <label className="block text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
          {label}
        </label>
      )}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3 border border-neutral-200 dark:border-neutral-700 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 text-left flex items-center justify-between hover:border-primary-300 dark:hover:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all"
      >
        <span className={cn(!selectedOption && 'text-neutral-500 dark:text-neutral-400')}>
          {selectedOption?.label || placeholder}
        </span>
        <svg className={cn('w-5 h-5 transition-transform text-neutral-500 dark:text-neutral-400', isOpen && 'rotate-180')} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute z-10 w-full mt-2 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-lg max-h-60 overflow-auto">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
              className={cn(
                'w-full px-4 py-3 text-left hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors text-neutral-900 dark:text-neutral-100',
                option.value === value && 'bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400'
              )}
            >
              <div className="font-semibold">{option.label}</div>
              {option.description && (
                <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">{option.description}</div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Toggle({ label, checked, onChange, disabled = false }) {
  return (
    <label className="flex items-center gap-3 cursor-pointer">
      <div className="relative">
        <input
          type="checkbox"
          className="sr-only"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
        />
        <div className={cn(
          'w-12 h-6 rounded-full transition-all duration-200',
          checked ? 'bg-gradient-to-r from-primary-500 to-accent-500' : 'bg-neutral-300 dark:bg-neutral-600',
          disabled && 'opacity-50 cursor-not-allowed'
        )}>
          <div className={cn(
            'w-5 h-5 bg-white rounded-full shadow-md transform transition-transform duration-200',
            'absolute top-0.5',
            checked ? 'translate-x-6' : 'translate-x-0.5'
          )} />
        </div>
      </div>
      {label && <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{label}</span>}
    </label>
  );
}

export function Slider({ label, value, onChange, min = 0, max = 100, step = 1, markers = [] }) {
  const percentage = ((value - min) / (max - min)) * 100;
  
  return (
    <div className="space-y-3">
      {label && (
        <div className="flex justify-between items-center">
          <label className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">{label}</label>
          <span className="text-sm font-bold text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/30 px-3 py-1 rounded-lg">{value}</span>
        </div>
      )}
      <div className="relative">
        <div className="absolute inset-0 h-2 bg-neutral-200 dark:bg-neutral-700 rounded-full">
          <div 
            className="h-full bg-gradient-to-r from-primary-500 to-accent-500 rounded-full transition-all duration-200"
            style={{ width: `${percentage}%` }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="relative w-full h-2 bg-transparent appearance-none cursor-pointer slider z-10"
        />
      </div>
      {markers.length > 0 && (
        <div className="flex justify-between text-xs font-medium text-neutral-500 dark:text-neutral-400 px-1">
          {markers.map((marker, i) => (
            <span key={i}>{marker}</span>
          ))}
        </div>
      )}
    </div>
  );
}
