import type { UiNode } from "@mosaic/renderer";

export function DataTable({ node }: { node: Extract<UiNode, { type: "table" }> }) {
  return (
    <div className="border-border rounded-control overflow-x-auto border">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-surface-warm">
          <tr>
            {node.columns.map((column, index) => (
              // oxlint-disable-next-line react/no-array-index-key
              <th key={index} scope="col" className="px-3 py-2 text-left text-xs font-semibold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {node.rows.map((cells, r) => (
            // oxlint-disable-next-line react/no-array-index-key
            <tr key={r} className="border-border border-t">
              {cells.map((cell, c) => (
                // oxlint-disable-next-line react/no-array-index-key
                <td key={c} className="px-3 py-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
