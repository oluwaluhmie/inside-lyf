import { Users, MessageSquare, BarChart3 } from "lucide-react";
import { useDashboardReport } from "@/hooks/useDashboardReport";

export default function StatsOverview() {
  const report = useDashboardReport();
  if (report.isLoading) return <p className="text-muted-foreground">Loading live totals...</p>;
  if (report.isError) return <p role="alert" className="text-destructive">Couldn't load live totals. Please refresh.</p>;
  const totals = report.data.overview;
  const cards = [
    { label: "Total Users", value: totals.totalUsers, icon: Users, note: "Registered accounts" },
    { label: "Active Users", value: totals.activeUsers, icon: Users, note: "Posted or commented in the last 30 days" },
    { label: "Total Posts", value: totals.totalPosts, icon: MessageSquare, note: "All submitted stories, including pending" },
    { label: "Total Comments", value: totals.totalComments, icon: BarChart3, note: "All saved reflections" },
  ];
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {cards.map(({ label, value, icon: Icon, note }) => (
        <div key={label} className="bg-card rounded-xl border p-6">
          <div className="flex items-center justify-between gap-3">
            <div><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-bold">{value.toLocaleString()}</p></div>
            <Icon className="w-8 h-8 shrink-0 text-primary" />
          </div>
          <p className="text-xs text-muted-foreground mt-3">{note}</p>
        </div>
      ))}
    </div>
  );
}
