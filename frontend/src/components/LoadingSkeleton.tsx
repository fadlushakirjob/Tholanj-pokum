import React from 'react';

export const LoadingSkeleton: React.FC<{ className?: string; count?: number }> = ({
  className = 'h-28 w-full',
  count = 1,
}) => {
  return (
    <>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`animate-pulse rounded-2xl bg-slate-200 dark:bg-charcoal-800/80 border border-slate-200/70 dark:border-charcoal-700/50 ${className}`}
        />
      ))}
    </>
  );
};
