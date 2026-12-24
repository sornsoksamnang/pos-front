"use client";

import { useState } from "react";
import { Badge, EmptyRow, ErrorNote, Page, PageHeader, Pager, Table } from "@/components/ui";
import { activity } from "@/lib/endpoints";
import { formatDateTime } from "@/lib/format";
import { useResource } from "@/lib/use-resource";

export function ActivityLog() {
  const [page, setPage] = useState(1);
  const list = useResource(`activity-${page}`, () => activity.list(page));
  return (
    <Page>
      <PageHeader
        title="Activity log"
        description="Refunds, voids, approved discounts, and changes to prices, stock, settings and staff."
      />
      <ErrorNote>{list.error}</ErrorNote>
      <Table
        head={
          <>
            <th>Date</th>
            <th>Name</th>
            <th>Action</th>
            <th>Details</th>
          </>
        }
      >
        {list.data?.list.map((entry) => (
          <tr key={entry.id}>
            <td className="whitespace-nowrap text-muted">{formatDateTime(entry.createdAt)}</td>
            <td className="font-medium">{entry.username ?? "–"}</td>
            <td>
              <Badge>{entry.action.replaceAll("_", " ").toLowerCase()}</Badge>
            </td>
            <td>{entry.detail}</td>
          </tr>
        ))}
        {list.data?.list.length === 0 ? <EmptyRow colSpan={4}>Nothing yet.</EmptyRow> : null}
      </Table>
      {list.data ? <Pager page={page} totalPages={list.data.pagination.totalPages} onChange={setPage} /> : null}
    </Page>
  );
}
