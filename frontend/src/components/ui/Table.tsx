import * as React from "react";

import { cn } from "@/lib/utils";

export interface TableProps extends React.HTMLAttributes<HTMLTableElement> {
  children: React.ReactNode;
}

export const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className, ...props }, ref) => (
    <div className="w-full overflow-auto rounded-md border border-slate-200">
      <table
        ref={ref}
        className={cn("w-full text-sm", className)}
        {...props}
      />
    </div>
  )
);
Table.displayName = "Table";

export const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead
    ref={ref}
    className={cn("[&_th]:border-b [&_th]:bg-slate-50 [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-slate-600 [&_th]:p-4", className)}
    {...props}
  />
));
TableHeader.displayName = "TableHeader";

export const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody
    ref={ref}
    className={cn("[&_tr]:border-b [&_tr]:last:border-0", className)}
    {...props}
  />
));
TableBody.displayName = "TableBody";

export const TableRow = React.forwardRef<
  HTMLTableRowElement,
  React.HTMLAttributes<HTMLTableRowElement>
>(({ className, ...props }, ref) => (
  <tr
    ref={ref}
    className={cn("border-b border-slate-100 hover:bg-slate-50", className)}
    {...props}
  />
));
TableRow.displayName = "TableRow";

export const TableCell = React.forwardRef<
  HTMLTableDataCellElement,
  React.HTMLAttributes<HTMLTableDataCellElement> & { colSpan?: number }
>(({ className, colSpan, ...props }, ref) => (
  <td
    ref={ref}
    colSpan={colSpan}
    className={cn("p-4 align-top text-slate-700", className)}
    {...props}
  />
));
TableCell.displayName = "TableCell";

export const TableHead = React.forwardRef<
  HTMLTableHeaderCellElement,
  React.HTMLAttributes<HTMLTableHeaderCellElement>
>(({ className, ...props }, ref) => (
  <th
    ref={ref}
    className={cn("p-4 font-semibold text-slate-600", className)}
    {...props}
  />
));
TableHead.displayName = "TableHead";
