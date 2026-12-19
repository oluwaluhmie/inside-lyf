import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Eye, EyeOff, RotateCcw, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { formatStoryDate } from "@/lib/stories";

type CommentStatus = "published" | "flagged" | "deleted";

const STATUS_LABELS: Record<string, string> = { published: "Visible", flagged: "Hidden", deleted: "Removed" };
const STATUS_STYLES: Record<string, string> = {
  published: "bg-green-500/15 text-green-400",
  flagged: "bg-yellow-500/15 text-yellow-400",
  deleted: "bg-red-500/15 text-red-400",
};
const DONE_MESSAGES: Record<CommentStatus, string> = {
  published: "The reflection is visible on the site again.",
  flagged: "The reflection is hidden from the site.",
  deleted: "The reflection has been removed from the site.",
};

export default function CommentManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const commentsQuery = useQuery({
    queryKey: ["admin-comments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comments")
        .select("id, content, author_name, status, created_at, post_id, posts(title)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: CommentStatus }) => {
      const { data, error } = await supabase.from("comments").update({ status }).eq("id", id).select("status").single();
      if (error) throw error;
      if (data.status !== status) throw new Error("You don't have permission to moderate reflections.");
      return status;
    },
    onSuccess: (status) => {
      queryClient.invalidateQueries({ queryKey: ["admin-comments"] });
      queryClient.invalidateQueries({ queryKey: ["story-comments"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-report"] });
      toast({ title: "Reflection updated", description: DONE_MESSAGES[status] });
    },
    onError: (error: Error) => {
      toast({ title: "Couldn't update the reflection", description: error.message, variant: "destructive" });
    },
  });

  const comments = commentsQuery.data ?? [];

  return (
    <div className="bg-card rounded-xl border">
      <div className="p-6 pb-8 border-b">
        <h3 className="text-lg font-semibold mb-2">Comment Management</h3>
        <p className="text-sm text-muted-foreground mt-1">Review and manage user comments across all posts</p>
      </div>
      {commentsQuery.isLoading ? (
        <p className="p-6 text-muted-foreground">Loading comments...</p>
      ) : commentsQuery.isError ? (
        <p className="p-6 text-destructive">We couldn't load the comments. Please refresh the page.</p>
      ) : comments.length === 0 ? (
        <p className="p-6 text-muted-foreground">No comments have been posted yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Post</TableHead>
              <TableHead>Author</TableHead>
              <TableHead>Comment</TableHead>
              <TableHead>Posted</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {comments.map((comment) => {
              const status = comment.status ?? "published";
              const act = (next: CommentStatus) => setStatus.mutate({ id: comment.id, status: next });
              return (
                <TableRow key={comment.id}>
                  <TableCell className="font-medium max-w-xs truncate">{comment.posts?.title ?? "Unknown story"}</TableCell>
                  <TableCell>{comment.author_name || "Community member"}</TableCell>
                  <TableCell className="max-w-md">
                    <p className="line-clamp-2 break-words" title={comment.content}>{comment.content}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatStoryDate(comment.created_at)}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-1 rounded-full text-xs ${STATUS_STYLES[status] ?? "bg-muted text-muted-foreground"}`}>
                      {STATUS_LABELS[status] ?? status}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" asChild>
                        <Link to={`/story/${comment.post_id}`} target="_blank" aria-label="Open the story">
                          <Eye className="w-4 h-4" />
                        </Link>
                      </Button>
                      {status === "published" ? (
                        <Button variant="ghost" size="sm" aria-label="Hide comment" disabled={setStatus.isPending} onClick={() => act("flagged")} className="text-yellow-400 hover:text-yellow-500">
                          <EyeOff className="w-4 h-4" />
                        </Button>
                      ) : (
                        <Button variant="ghost" size="sm" aria-label="Restore comment" disabled={setStatus.isPending} onClick={() => act("published")} className="text-green-400 hover:text-green-500">
                          <RotateCcw className="w-4 h-4" />
                        </Button>
                      )}
                      {status !== "deleted" && (
                        <Button variant="ghost" size="sm" aria-label="Remove comment" disabled={setStatus.isPending} onClick={() => act("deleted")} className="text-red-400 hover:text-red-500">
                          <Trash2 className="w-4 h-4" />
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
