import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Download, Eye, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { formatStoryDate } from "@/lib/stories";

type Role = "user" | "moderator" | "admin" | "super_admin";

const ROLE_LABELS: Record<Role, string> = { user: "User", moderator: "Moderator", admin: "Admin", super_admin: "Super Admin" };
const ROLE_RANK: Record<Role, number> = { user: 0, moderator: 1, admin: 2, super_admin: 3 };

interface UserManagementProps {
  userRole: string;
}

function countBy(rows: { user_id: string }[] | null) {
  const counts = new Map<string, number>();
  for (const row of rows ?? []) counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1);
  return counts;
}

const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;

export default function UserManagement({ userRole }: UserManagementProps) {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const canChangeRoles = userRole === "super_admin";

  const usersQuery = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const [profiles, roles, posts, comments] = await Promise.all([
        supabase.from("profiles").select("id, full_name, email, created_at").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("user_id, role"),
        supabase.from("posts").select("user_id"),
        supabase.from("comments").select("user_id"),
      ]);
      for (const result of [profiles, roles, posts, comments]) if (result.error) throw result.error;

      const topRole = new Map<string, Role>();
      for (const row of roles.data ?? []) {
        const current = topRole.get(row.user_id) ?? "user";
        if (ROLE_RANK[row.role as Role] > ROLE_RANK[current]) topRole.set(row.user_id, row.role as Role);
      }
      const postCounts = countBy(posts.data);
      const commentCounts = countBy(comments.data);

      return (profiles.data ?? []).map((profile) => ({
        id: profile.id,
        name: profile.full_name || "No name",
        email: profile.email || "No email",
        joined: formatStoryDate(profile.created_at),
        role: topRole.get(profile.id) ?? ("user" as Role),
        postsCount: postCounts.get(profile.id) ?? 0,
        commentsCount: commentCounts.get(profile.id) ?? 0,
      }));
    },
  });

  const changeRole = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: Role }) => {
      const { error } = await supabase.rpc("admin_set_user_role", { target_user: id, new_role: role });
      if (error) throw error;
      return role;
    },
    onSuccess: (role) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast({ title: "Role Updated", description: `User role has been updated to ${ROLE_LABELS[role]}.` });
    },
    onError: (error: Error) => {
      toast({ title: "Couldn't update the role", description: error.message, variant: "destructive" });
    },
  });

  const users = usersQuery.data ?? [];
  const term = searchTerm.trim().toLowerCase();
  const filteredUsers = users.filter(
    (user) =>
      (!term || user.name.toLowerCase().includes(term) || user.email.toLowerCase().includes(term)) &&
      (filterRole === "all" || user.role === filterRole),
  );
  const selectedUser = users.find((user) => user.id === selectedId) ?? null;

  const exportUsers = () => {
    const rows = [
      ["Name", "Email", "Role", "Joined", "Posts", "Comments"],
      ...filteredUsers.map((u) => [u.name, u.email, ROLE_LABELS[u.role], u.joined, u.postsCount, u.commentsCount]),
    ];
    const blob = new Blob([rows.map((row) => row.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `insidelyf-users-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-card rounded-xl border">
      <div className="p-6 pb-8 border-b">
        <h3 className="text-lg font-semibold mb-6">User Management</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input aria-label="Search users" placeholder="Search users..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
          </div>
          <Select value={filterRole} onValueChange={setFilterRole}>
            <SelectTrigger aria-label="Filter by role">
              <SelectValue placeholder="Filter by role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              <SelectItem value="user">Users</SelectItem>
              <SelectItem value="moderator">Moderators</SelectItem>
              <SelectItem value="admin">Admins</SelectItem>
              <SelectItem value="super_admin">Super Admins</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={exportUsers} disabled={filteredUsers.length === 0}>
            <Download className="w-4 h-4 mr-2" />
            Export Data
          </Button>
        </div>
      </div>

      {usersQuery.isLoading ? (
        <p className="p-6 text-muted-foreground">Loading users...</p>
      ) : usersQuery.isError ? (
        <p className="p-6 text-destructive">We couldn't load the users. Please refresh the page.</p>
      ) : filteredUsers.length === 0 ? (
        <p className="p-6 text-muted-foreground">No users match.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Posts/Comments</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUsers.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>
                  {canChangeRoles && user.id !== currentUser?.id ? (
                    <Select value={user.role} disabled={changeRole.isPending} onValueChange={(value) => changeRole.mutate({ id: user.id, role: value as Role })}>
                      <SelectTrigger className="w-36" aria-label={`Role for ${user.name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(ROLE_LABELS) as Role[]).map((role) => (
                          <SelectItem key={role} value={role}>{ROLE_LABELS[role]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge variant="secondary">{ROLE_LABELS[user.role]}</Badge>
                  )}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{user.joined}</TableCell>
                <TableCell className="text-sm">{user.postsCount}/{user.commentsCount}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="sm" aria-label={`View ${user.name}`} onClick={() => setSelectedId(user.id)}>
                    <Eye className="w-4 h-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={selectedUser !== null} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>User Profile</DialogTitle>
          </DialogHeader>
          {selectedUser && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Name</Label>
                <p className="font-medium break-words">{selectedUser.name}</p>
              </div>
              <div>
                <Label>Email</Label>
                <p className="font-medium break-all">{selectedUser.email}</p>
              </div>
              <div>
                <Label>Role</Label>
                <p><Badge>{ROLE_LABELS[selectedUser.role]}</Badge></p>
              </div>
              <div>
                <Label>Join Date</Label>
                <p>{selectedUser.joined}</p>
              </div>
              <div>
                <Label>Posts</Label>
                <p>{selectedUser.postsCount}</p>
              </div>
              <div>
                <Label>Comments</Label>
                <p>{selectedUser.commentsCount}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
