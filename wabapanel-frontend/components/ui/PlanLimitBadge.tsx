'use client';
import React from 'react';

// Shown next to items that exist but are beyond the current plan's limit, so
// they stay visible while not being usable until the plan is renewed/upgraded.
export default function PlanLimitBadge() {
  return (
    <span
      title="Beyond your plan limit — renew or upgrade to use this item again"
      className="ml-2 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
    >
      Plan limit
    </span>
  );
}
