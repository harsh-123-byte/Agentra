"use client";

import type { ReactNode } from "react";

export interface TabDefinition {
  id: string;
  label: string;
  count?: number;
}

export function Tabs({
  tabs,
  activeTab,
  onChange,
  ariaLabel = "Section tabs",
}: {
  tabs: TabDefinition[];
  activeTab: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex overflow-x-auto border-b border-border"
    >
      {tabs.map((tab) => {
        const selected = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={`shrink-0 px-4 py-2.5 text-sm font-medium transition ${
              selected ? "text-foreground" : "text-muted hover:text-foreground"
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined ? (
              <span className="ml-1.5 rounded bg-surface-muted px-1.5 py-0.5 text-[11px] text-muted tabular-nums">
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({
  tabId,
  activeTab,
  children,
}: {
  tabId: string;
  activeTab: string;
  children: ReactNode;
}) {
  const isActive = tabId === activeTab;
  return (
    <div
      role="tabpanel"
      aria-labelledby={`tab-${tabId}`}
      hidden={!isActive}
      className={isActive ? "pt-5" : ""}
    >
      {isActive ? children : null}
    </div>
  );
}
