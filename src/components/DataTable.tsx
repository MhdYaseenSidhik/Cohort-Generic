import { useState, type ReactNode } from "react";
import { flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type ColumnDef, type SortingState } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronRight } from "lucide-react";

interface Props<T> {
  data: T[];
  columns: ColumnDef<T, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  label: string;
  pageSize?: number;
  empty: ReactNode;
  initialSort?: SortingState;
  renderDetail?: (row: T) => ReactNode;
  rowKey: (row: T) => string;
}

/** TanStack table: sticky header, aria-sort, pagination, optional expandable detail row. */
export function DataTable<T>({ data, columns, label, pageSize = 25, empty, initialSort = [], renderDetail, rowKey }: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [open, setOpen] = useState<string | null>(null);
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  });
  if (data.length === 0) return <>{empty}</>;
  const { pageIndex } = table.getState().pagination;
  const total = data.length;
  const from = pageIndex * pageSize + 1;
  const to = Math.min(total, (pageIndex + 1) * pageSize);
  const colSpan = columns.length + (renderDetail ? 1 : 0);

  return (
    <>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={label}>
        <table className="tbl">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {renderDetail ? <th aria-label="Expand" /> : null}
                {hg.headers.map((h) => {
                  const dir = h.column.getIsSorted();
                  const num = (h.column.columnDef.meta as { num?: boolean } | undefined)?.num;
                  return (
                    <th key={h.id} className={num ? "num" : ""} aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"}>
                      {h.column.getCanSort() ? (
                        <button type="button" className="th-sort" onClick={h.column.getToggleSortingHandler()}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {dir === "asc" ? <ArrowUp size={12} aria-hidden /> : dir === "desc" ? <ArrowDown size={12} aria-hidden /> : <ArrowUpDown size={12} aria-hidden />}
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((r) => {
              const k = rowKey(r.original);
              const isOpen = open === k;
              return (
                <RowGroup key={k}>
                  <tr>
                    {renderDetail ? (
                      <td>
                        <button type="button" className="th-sort" aria-expanded={isOpen} aria-label={`${isOpen ? "Hide" : "Show"} details for ${k}`} onClick={() => setOpen(isOpen ? null : k)}>
                          {isOpen ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
                        </button>
                      </td>
                    ) : null}
                    {r.getVisibleCells().map((c) => (
                      <td key={c.id} className={`${(c.column.columnDef.meta as { num?: boolean; wrap?: boolean } | undefined)?.num ? "num" : ""} ${(c.column.columnDef.meta as { wrap?: boolean } | undefined)?.wrap ? "wrap" : ""}`}>
                        {flexRender(c.column.columnDef.cell, c.getContext())}
                      </td>
                    ))}
                  </tr>
                  {isOpen && renderDetail ? (
                    <tr className="detail">
                      <td colSpan={colSpan}>{renderDetail(r.original)}</td>
                    </tr>
                  ) : null}
                </RowGroup>
              );
            })}
          </tbody>
        </table>
      </div>
      {total > pageSize ? (
        <div className="pager">
          <span>
            {from}–{to} of {total}
          </span>
          <div className="pager__btns">
            <button type="button" className="btn btn--sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
              Previous
            </button>
            <button type="button" className="btn btn--sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              Next
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function RowGroup({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
