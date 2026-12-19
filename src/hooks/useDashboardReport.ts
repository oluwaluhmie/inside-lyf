import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface DashboardReport {
  overview: { totalUsers: number; activeUsers: number; totalPosts: number; totalComments: number };
  generatedAt: string;
  since: string;
  metrics?: { engagement: number; activeUsers: number; contentCreated: number; newUsers: number };
  activity?: { month: string; users: number; posts: number; comments: number }[];
  engagementData?: { name: string; value: number }[];
  topContent?: { id: string; title: string; author: string; views: number; likes: number; comments: number }[];
  tables?: { name: string; records: number; bytes: number; lastModified: string | null }[];
}

export function useDashboardReport(range = "6months") {
  return useQuery({
    queryKey: ["dashboard-report", range],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_dashboard_report", { report_range: range });
      if (error) throw error;
      return data as unknown as DashboardReport;
    },
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}
