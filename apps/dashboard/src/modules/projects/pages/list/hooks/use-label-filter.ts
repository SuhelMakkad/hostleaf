'use client';

import { useQueryState } from 'nuqs';

// Sentinel for the "no label filter" option. Real options are the label ids
// sourced from label.list.
export const ALL_LABELS = 'all';

/** Owns the projects-list `label` URL query param via nuqs. */
export function useLabelFilter() {
  const [label, setLabel] = useQueryState('label', { defaultValue: ALL_LABELS });

  return { label, setLabel, isLabelFiltered: label !== ALL_LABELS };
}
