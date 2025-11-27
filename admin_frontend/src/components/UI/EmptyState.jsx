import React from 'react';

export function EmptyState({ 
  icon, 
  title, 
  description, 
  action 
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      {icon && (
        <div className="w-16 h-16 mb-4 text-neutral-400">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-neutral-900 mb-2">
        {title}
      </h3>
      {description && (
        <p className="text-neutral-600 mb-6 max-w-sm">
          {description}
        </p>
      )}
      {action && (
        <div className="flex gap-3">
          {action}
        </div>
      )}
    </div>
  );
}
