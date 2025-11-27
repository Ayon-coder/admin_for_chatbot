import React, { forwardRef } from 'react';
import { cn } from '../../utils/helpers';

export const Input = forwardRef(({ 
  label,
  error,
  helperText,
  fullWidth = true,
  className,
  ...props 
}, ref) => {
  return (
    <div className={cn('flex flex-col gap-1', fullWidth && 'w-full')}>
      {label && (
        <label className="text-sm font-medium text-neutral-700">
          {label}
        </label>
      )}
      <input
        ref={ref}
        className={cn(
          'px-3 py-2 border border-neutral-200 rounded-lg',
          'focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent',
          'disabled:bg-neutral-100 disabled:cursor-not-allowed',
          'transition-all duration-fast',
          error && 'border-danger focus:ring-danger',
          className
        )}
        {...props}
      />
      {error && (
        <span className="text-sm text-danger flex items-center gap-1">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {error}
        </span>
      )}
      {helperText && !error && (
        <span className="text-sm text-neutral-500">{helperText}</span>
      )}
    </div>
  );
});

Input.displayName = 'Input';
