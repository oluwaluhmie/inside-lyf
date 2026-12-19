import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Eye, CheckCircle, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { AdminRole } from "@/types/adminRoles";
import { authorLabel, formatStoryDate } from "@/lib/stories";

interface PostManagementProps {
  userRole: AdminRole;
  assignedSegments?: string[];
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  published: "Published",
  rejected: "Rejected",
};

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-yellow-500/15 text-yellow-400",
  published: "bg-green-500/15 text-green-400",
  rejected: "bg-red-500/15 text-red-400",
};

// Stories waiting for a decision come first.
const STATUS_ORDER: Record<string, number> = { pending: 0, published: 1, rejected: 2 };

export default function PostManagement(_props: PostManagementProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const postsQuery = useQuery({
    queryKey: ["admin-posts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("posts")
        .select("id, title, author_name, is_anonymous, status, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).sort(
        (a, b) => (STATUS_ORDER[a.status ?? ""] ?? 3) - (STATUS_ORDER[b.status ?? ""] ?? 3),
      );
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "published" | "rejected" }) => {
      const { data, error } = await supabase
        .from("posts")
        .update({ status })
        .eq("id", id)
        .select("status")
        .single();
      if (error) throw error;
      if (data.status !== status) throw new Error("You don't have permission to review stories.");
      return status;
    },
    onSuccess: (status) => {
      queryClient.invalidateQueries({ queryKey: ["admin-posts"] });
      queryClient.invalidateQueries({ queryKey: ["stories"] });
      queryClient.invalidateQueries({ queryKey: ["story"] });
      toast(
        status === "published"
          ? { title: "Story approved", description: "The story is now live on the site." }
          : { title: "Story rejected", description: "The story is not shown on the site.", variant: "destructive" },
      );
    },
    onError: (error: Error) => {
      toast({ title: "Couldn't update the story", description: error.message, variant: "destructive" });
    },
  });

  const posts = postsQuery.data ?? [];
  const pendingCount = posts.filter((post) => post.status === "pending").length;

  return (
    <div className="bg-card rounded-xl border">
      <div className="p-6 pb-8 border-b">
        <h3 className="text-lg font-semibold mb-2">Post Management</h3>
        <p className="text-sm text-muted-foreground">
          Stories go live only after you approve them.
          {pendingCount > 0 && ` ${pendingCount} waiting for review.`}
        </p>
      </div>
      {postsQuery.isLoading ? (
        <p className="p-6 text-muted-foreground">Loading stories...</p>
      ) : postsQuery.isError ? (
        <p className="p-6 text-destructive">We couldn't load the stories. Please refresh the page.</p>
      ) : posts.length === 0 ? (
        <p className="p-6 text-muted-foreground">No stories have been submitted yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Author</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {posts.map((post) => {
              const status = post.status ?? "pending";
              return (
                <TableRow key={post.id}>
                  <TableCell className="font-medium">{post.title}</TableCell>
                  <TableCell>{authorLabel(post.author_name, post.is_anonymous)}</TableCell>
                  <TableCell>{formatStoryDate(post.created_at)}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-1 rounded-full text-xs ${STATUS_STYLES[status] ?? "bg-orange-500/15 text-orange-400"}`}>
                      {STATUS_LABELS[status] ?? status}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" asChild>
                        <Link to={`/story/${post.id}`} target="_blank" aria-label={`Read ${post.title}`}>
                          <Eye className="w-4 h-4" />
                        </Link>
                      </Button>
                      {status !== "published" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Approve ${post.title}`}
                          disabled={setStatus.isPending}
                          onClick={() => setStatus.mutate({ id: post.id, status: "published" })}
                          className="text-green-400 hover:text-green-700"
                        >
                          <CheckCircle className="w-4 h-4" />
                        </Button>
                      )}
                      {status !== "rejected" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Reject ${post.title}`}
                          disabled={setStatus.isPending}
                          onClick={() => setStatus.mutate({ id: post.id, status: "rejected" })}
                          className="text-red-400 hover:text-red-700"
                        >
                          <XCircle className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
