import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from "recharts";
import { Download, RefreshCw } from "lucide-react";
import { useDashboardReport } from "@/hooks/useDashboardReport";

const COLORS = ["hsl(var(--primary))", "hsl(var(--secondary))", "hsl(var(--foreground))"];
const TOOLTIP = { backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" };

export default function Analytics() {
  const [timeRange, setTimeRange] = useState("6months");
  const [selectedMetric, setSelectedMetric] = useState("all");
  const report = useDashboardReport(timeRange);
  const activity = report.data?.activity ?? [];
  const engagement = report.data?.engagementData ?? [];
  const topContent = report.data?.topContent ?? [];
  const metrics = report.data?.metrics;
  const series = selectedMetric === "users" ? ["users"] : selectedMetric === "content" ? ["posts", "comments"] : selectedMetric === "engagement" ? ["comments"] : ["users", "posts", "comments"];
  const exportData = () => {
    if (!report.data) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...report.data, timeRange }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `insidelyf-analytics-${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="flex flex-wrap gap-3">
          <Select value={timeRange} onValueChange={setTimeRange}><SelectTrigger className="w-40" aria-label="Reporting period"><SelectValue /></SelectTrigger><SelectContent>
            <SelectItem value="7days">Last 7 days</SelectItem><SelectItem value="30days">Last 30 days</SelectItem><SelectItem value="3months">Last 3 months</SelectItem><SelectItem value="6months">Last 6 months</SelectItem><SelectItem value="1year">Last year</SelectItem>
          </SelectContent></Select>
          <Select value={selectedMetric} onValueChange={setSelectedMetric}><SelectTrigger className="w-40" aria-label="Chart metrics"><SelectValue /></SelectTrigger><SelectContent>
            <SelectItem value="all">All Metrics</SelectItem><SelectItem value="users">User Growth</SelectItem><SelectItem value="content">Content Metrics</SelectItem><SelectItem value="engagement">Engagement</SelectItem>
          </SelectContent></Select>
        </div>
        <div className="flex gap-2"><Button variant="outline" disabled={report.isFetching} onClick={() => report.refetch()}><RefreshCw className="w-4 h-4 mr-2" />Refresh</Button><Button onClick={exportData} variant="outline" disabled={!report.data || report.isError}><Download className="w-4 h-4 mr-2" />Export Data</Button></div>
      </div>
      {report.isLoading ? <p>Loading analytics...</p> : report.isError ? <p role="alert" className="text-destructive">Couldn't load analytics. Please try Refresh.</p> : metrics && <>
        <p className="text-sm text-muted-foreground">Live saved records for the selected period. Active users are people who posted or commented. Sample stories are excluded.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[["Total Engagement", metrics.engagement, "Stored story likes plus reflections"], ["Active Users", metrics.activeUsers, "Distinct people who posted or commented"], ["Content Created", metrics.contentCreated, "Stories and reflections submitted"], ["New Users", metrics.newUsers, "Accounts registered in this period"]].map(([label, value, note]) => <Card key={label}><CardHeader><CardTitle className="text-sm">{label}</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{Number(value).toLocaleString()}</div><p className="text-xs text-muted-foreground">{note}</p></CardContent></Card>)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card><CardHeader><CardTitle>Community Activity</CardTitle><CardDescription>New accounts, stories and reflections over time</CardDescription></CardHeader><CardContent>
            <ResponsiveContainer width="100%" height={300}><LineChart data={activity}><CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" /><XAxis dataKey="month" /><YAxis allowDecimals={false} /><Tooltip contentStyle={TOOLTIP} />{series.map((key) => <Line key={key} type="monotone" dataKey={key} stroke={COLORS[["users", "posts", "comments"].indexOf(key)]} strokeWidth={2} />)}</LineChart></ResponsiveContainer>
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Thread Engagement</CardTitle><CardDescription>Submitted stories by community in this period</CardDescription></CardHeader><CardContent>
            {engagement.length ? <ResponsiveContainer width="100%" height={300}><PieChart><Pie data={engagement} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>{engagement.map((entry, i) => <Cell key={entry.name} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip contentStyle={TOOLTIP} /></PieChart></ResponsiveContainer> : <p className="text-muted-foreground py-12 text-center">No stories submitted in this period.</p>}
          </CardContent></Card>
        </div>
        <Card><CardHeader><CardTitle>Top Performing Content</CardTitle><CardDescription>Stories ranked by stored likes and reflections; views show stored counts only</CardDescription></CardHeader><CardContent><div className="space-y-4">
          {!topContent.length && <p className="text-muted-foreground">No stories submitted in this period.</p>}
          {topContent.map(c => <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4 border rounded-lg"><div className="min-w-0"><h4 className="font-medium break-words">{c.title}</h4><p className="text-sm text-muted-foreground">by {c.author}</p></div><p className="text-sm text-muted-foreground">{c.views} views · {c.likes} likes · {c.comments} reflections</p></div>)}
        </div></CardContent></Card>
        <Card><CardHeader><CardTitle>Usage Patterns</CardTitle><CardDescription>Activity breakdown for the selected period</CardDescription></CardHeader><CardContent>
          <ResponsiveContainer width="100%" height={300}><BarChart data={activity}><CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" /><XAxis dataKey="month" /><YAxis allowDecimals={false} /><Tooltip contentStyle={TOOLTIP} />{series.map(key => <Bar key={key} dataKey={key} fill={COLORS[["users", "posts", "comments"].indexOf(key)]} />)}</BarChart></ResponsiveContainer>
        </CardContent></Card>
        <p className="text-xs text-muted-foreground">Updated {new Date(report.data.generatedAt).toLocaleTimeString()} · Refreshes every minute. Session duration is not collected.</p>
      </>}
    </div>
  );
}
