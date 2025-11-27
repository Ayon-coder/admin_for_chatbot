import React from 'react';
import { cn } from '../../utils/helpers';

export function Badge({ children, variant = 'default', className }) {
  const variants = {
    default: 'bg-neutral-200 text-neutral-800',
    success: 'bg-green-100 text-green-800',
    warning: 'bg-yellow-100 text-yellow-800',
    danger: 'bg-red-100 text-red-800',
    primary: 'bg-blue-100 text-blue-800'
  };

  return (
    <span className={cn(
      'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium',
      variants[variant],
      className
    )}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  const configs = {
    embedded: { color: 'success', label: 'Embedded', dot: 'bg-success' },
    pending: { color: 'warning', label: 'Pending', dot: 'bg-warning' },
    error: { color: 'danger', label: 'Error', dot: 'bg-danger' }
  };

  const config = configs[status] || configs.embedded;

  return (
    <Badge variant={config.color} className="gap-1.5">
      <span className={cn('w-1.5 h-1.5 rounded-full', config.dot)} />
      {config.label}
    </Badge>
  );
}
