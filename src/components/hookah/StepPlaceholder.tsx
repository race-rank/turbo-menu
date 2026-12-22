import React from 'react';

/**
 * Stands in for a builder step until a hookah is picked. The steps always
 * render, so picking a hookah never inserts blocks above the flavours.
 */
export const StepPlaceholder: React.FC<{ children?: React.ReactNode }> = ({ children = 'Pick a hookah first' }) => (
  <div aria-disabled="true" className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-5 text-center">
    <p className="text-sm text-turbo-muted">{children}</p>
  </div>
);
