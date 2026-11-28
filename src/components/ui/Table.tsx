import type { ReactNode } from "react";

export function DataTable({
  caption,
  headers,
  children,
}: {
  caption: string;
  headers: string[];
  children: ReactNode;
}) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption}
      className="agentra-table-wrap rounded-2xl border border-border bg-surface"
    >
      <table className="w-full border-collapse text-left text-sm">
        <caption className="visually-hidden">{caption}</caption>
        <thead className="border-b border-border bg-surface-muted/50 text-xs font-medium text-muted">
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col" className="px-4 py-3 whitespace-nowrap">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}
