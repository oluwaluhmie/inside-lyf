import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Edit, Users, MessageSquare, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface CircleManagementProps {
  userRole: string;
}

interface CircleForm {
  id: string | null;
  name: string;
  description: string;
  isPrivate: boolean;
}

const EMPTY_FORM: CircleForm = { id: null, name: "", description: "", isPrivate: false };
const NAME_MAX = 80;
const DESCRIPTION_MAX = 300;

export default function CircleManagement({ userRole }: CircleManagementProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CircleForm | null>(null);
  const canEdit = userRole === "super_admin" || userRole === "admin";

  const circlesQuery = useQuery({
    queryKey: ["admin-circles"],
    queryFn: async () => {
      const [circles, posts] = await Promise.all([
        supabase.from("communities").select("id, name, description, is_private, member_count, created_at").order("name"),
        supabase.from("posts").select("community_id").not("community_id", "is", null),
      ]);
      if (circles.error) throw circles.error;
      if (posts.error) throw posts.error;
      const postCounts = new Map<string, number>();
      for (const post of posts.data ?? []) {
        postCounts.set(post.community_id!, (postCounts.get(post.community_id!) ?? 0) + 1);
      }
      return (circles.data ?? []).map((circle) => ({
        ...circle,
        members: circle.member_count ?? 0,
        posts: postCounts.get(circle.id) ?? 0,
      }));
    },
  });

  const saveCircle = useMutation({
    mutationFn: async (values: CircleForm) => {
      if (!user) throw new Error("Please sign in again.");
      const name = values.name.trim();
      const description = values.description.trim();
      if (!name || !description) throw new Error("Please fill in the name and description.");
      const fields = { name, description, is_private: values.isPrivate };
      if (values.id) {
        const { data, error } = await supabase.from("communities").update(fields).eq("id", values.id).select("id");
        if (error) throw error;
        if (!data?.length) throw new Error("You don't have permission to edit this circle.");
      } else {
        const { error } = await supabase.from("communities").insert({ ...fields, created_by: user.id });
        if (error) throw error;
      }
      return { name, isNew: !values.id };
    },
    onSuccess: ({ name, isNew }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-circles"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-report"] });
      setForm(null);
      toast({ title: isNew ? "Circle Created" : "Circle Updated", description: `${name} has been saved.` });
    },
    onError: (error: Error) => {
      toast({ title: "Couldn't save the circle", description: error.message, variant: "destructive" });
    },
  });

  const circles = circlesQuery.data ?? [];
  const totalMembers = circles.reduce((sum, circle) => sum + circle.members, 0);
  const totalPosts = circles.reduce((sum, circle) => sum + circle.posts, 0);
  const stats = [
    { title: "Total Circles", value: circles.length, note: `${circles.filter((c) => !c.is_private).length} public`, icon: Shield },
    { title: "Total Members", value: totalMembers, note: "Across all circles", icon: Users },
    { title: "Total Posts", value: totalPosts, note: "All circle content", icon: MessageSquare },
    { title: "Avg Members", value: circles.length ? Math.round(totalMembers / circles.length) : 0, note: "Per circle", icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
        <div>
          <h2 className="text-3xl font-bold tracking-tight mb-2">Circle Management</h2>
          <p className="text-muted-foreground mt-1">Manage community circles and their settings</p>
        </div>
        {canEdit && (
          <Button onClick={() => setForm(EMPTY_FORM)}>
            <Plus className="w-4 h-4 mr-2" />
            Create Circle
          </Button>
        )}
      </div>

      <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{form?.id ? "Edit Circle" : "Create New Circle"}</DialogTitle>
            <DialogDescription>
              {form?.id ? "Update this circle's details." : "Add a new community circle for members to connect and share."}
            </DialogDescription>
          </DialogHeader>
          {form && (
            <form
              className="grid gap-4 py-2"
              onSubmit={(event) => {
                event.preventDefault();
                saveCircle.mutate(form);
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="circle-name">Circle Name</Label>
                <Input id="circle-name" value={form.name} maxLength={NAME_MAX} placeholder="Enter circle name" onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="circle-description">Description</Label>
                <Textarea id="circle-description" value={form.description} maxLength={DESCRIPTION_MAX} placeholder="Describe the circle's purpose" onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="circle-private">Private</Label>
                  <p className="text-sm text-muted-foreground">Only members can see a private circle</p>
                </div>
                <Switch id="circle-private" checked={form.isPrivate} onCheckedChange={(checked) => setForm({ ...form, isPrivate: checked })} />
              </div>
              <DialogFooter>
                <Button type="submit" disabled={saveCircle.isPending}>
                  {saveCircle.isPending ? "Saving..." : form.id ? "Save Changes" : "Create Circle"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {circlesQuery.isLoading ? (
        <p className="text-muted-foreground">Loading circles...</p>
      ) : circlesQuery.isError ? (
        <p className="text-destructive">We couldn't load the circles. Please refresh the page.</p>
      ) : circles.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-muted-foreground">No circles have been created yet.</CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {circles.map((circle) => (
            <Card key={circle.id}>
              <CardHeader>
                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-lg break-words">{circle.name}</CardTitle>
                    <CardDescription className="break-words">{circle.description}</CardDescription>
                  </div>
                  <Badge variant={circle.is_private ? "secondary" : "default"}>{circle.is_private ? "Private" : "Public"}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    {circle.members} members
                  </div>
                  <div className="flex items-center gap-1">
                    <MessageSquare className="w-4 h-4" />
                    {circle.posts} posts
                  </div>
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Edit ${circle.name}`}
                      onClick={() => setForm({ id: circle.id, name: circle.name, description: circle.description ?? "", isPrivate: !!circle.is_private })}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
        {stats.map(({ title, value, note, icon: Icon }) => (
          <Card key={title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{title}</CardTitle>
              <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{value}</div>
              <p className="text-xs text-muted-foreground">{note}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
