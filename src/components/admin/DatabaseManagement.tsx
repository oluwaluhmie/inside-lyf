import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Database, RefreshCw } from "lucide-react";
import { useDashboardReport } from "@/hooks/useDashboardReport";

interface DatabaseManagementProps { userRole?: string }
const size = (bytes: number) => bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(2)} MB`;

export default function DatabaseManagement(_props: DatabaseManagementProps) {
  const report = useDashboardReport();
  const tables = report.data?.tables ?? [];
  return (
    <div className="bg-card rounded-xl border">
      <div className="p-6 border-b flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2"><Database className="w-5 h-5" /><h3 className="text-lg font-semibold">Database Management</h3></div>
        <Button variant="outline" size="sm" disabled={report.isFetching} onClick={() => report.refetch()}><RefreshCw className="w-4 h-4 mr-2" />Refresh</Button>
      </div>
      <div className="p-6 space-y-6">
        {report.isLoading ? <p>Loading database totals...</p> : report.isError ? <p role="alert" className="text-destructive">Couldn't load database totals. Please try Refresh.</p> : <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              ["Total Records", tables.reduce((n, t) => n + t.records, 0).toLocaleString()],
              ["Table Storage", size(tables.reduce((n, t) => n + t.bytes, 0))],
              ["Last Backup", "Not available"],
              ["Active Connections", "Not available"],
            ].map(([label, value]) => <div key={label} className="p-4 bg-primary/10 rounded-lg"><p className="text-sm text-muted-foreground">{label}</p><p className="text-lg font-bold break-words">{value}</p></div>)}
          </div>
          <p className="text-sm text-muted-foreground">Exact totals for the eight application tables below. Storage includes indexes, not uploaded files. Backup and connection details are available in Supabase, not this report.</p>
          <Table><TableHeader><TableRow><TableHead>Table Name</TableHead><TableHead>Records</TableHead><TableHead>Size</TableHead><TableHead>Last Modified</TableHead></TableRow></TableHeader>
            <TableBody>{tables.map(t => <TableRow key={t.name}><TableCell className="font-medium">{t.name}</TableCell><TableCell>{t.records.toLocaleString()}</TableCell><TableCell>{size(t.bytes)}</TableCell><TableCell>{t.lastModified ? new Date(t.lastModified).toLocaleString() : "No records"}</TableCell></TableRow>)}</TableBody>
          </Table>
          <p className="text-xs text-muted-foreground">Updated {new Date(report.data.generatedAt).toLocaleTimeString()} · Refreshes every minute</p>
        </>}
      </div>
    </div>
  );
}
