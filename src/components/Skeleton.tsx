import React from 'react';

interface SkeletonCardListProps {
  count?: number;
  compact?: boolean;
}

export const SkeletonCardList: React.FC<SkeletonCardListProps> = ({
  count = 3,
  compact = false,
}) => (
  <div className="flex flex-col gap-gutter-sm" aria-label="Loading">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className={`ssrl-skeleton rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface ${
          compact ? 'p-gutter-sm' : 'p-gutter-md'
        } flex items-center justify-between gap-gutter-md`}
      >
        <div className="flex flex-col gap-2 flex-1 min-w-0">
          <div className="h-4 w-32 rounded bg-light-surface-container dark:bg-dark-surface-container" />
          <div className="h-3 w-48 max-w-full rounded bg-light-surface-container dark:bg-dark-surface-container" />
        </div>
        <div className="h-5 w-20 rounded bg-light-surface-container dark:bg-dark-surface-container shrink-0" />
      </div>
    ))}
  </div>
);

export const SkeletonTableRows: React.FC<{ count?: number; cols?: number }> = ({
  count = 4,
  cols = 6,
}) => (
  <div
    className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md flex flex-col gap-gutter-sm"
    aria-label="Loading rows"
  >
    {Array.from({ length: count }).map((_, r) => (
      <div key={r} className="ssrl-skeleton grid gap-gutter-sm" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((__, c) => (
          <div
            key={c}
            className="h-4 rounded bg-light-surface-container dark:bg-dark-surface-container"
          />
        ))}
      </div>
    ))}
  </div>
);
