import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "./ui/button";
import { supabase } from "@/integrations/supabase/client";
import { authorLabel } from "@/lib/stories";

type GridStory = {
  id: string | number;
  title: string;
  author: string;
  excerpt: string;
  relateCount: number;
  badge: string;
};

const STORIES: GridStory[] = [
  {
    id: 1,
    title: "Coping With Change",
    author: "Morgan",
    excerpt: "When I lost my job, I felt alone. Here, I discovered others navigating similar uncertainty, which gave me strength.",
    relateCount: 248,
    badge: "Featured",
  },
  {
    id: 2,
    title: "Teen Anxiety Journey",
    author: "Chris, 17",
    excerpt: "School was overwhelming until I started sharing. The support helped me gain confidence.",
    relateCount: 248,
    badge: "Featured",
  },
  {
    id: 3,
    title: "Single Parent, Not Alone",
    author: "Pat",
    excerpt: "Parenting solo is tough, but connecting here made it feel a little lighter.",
    relateCount: 248,
    badge: "Featured",
  },
  {
    id: 4,
    title: "Healing After Burnout",
    author: "Sam",
    excerpt: "Burnout nearly broke me, but the honest conversations and virtual hugs here kept me going.",
    relateCount: 248,
    badge: "Featured",
  },
  {
    id: 5,
    title: "Grief and Hope",
    author: "Elena",
    excerpt: "Losing my brother was devastating. Storytelling on this platform helped me take the first small steps forward.",
    relateCount: 248,
    badge: "Featured",
  },
  {
    id: 6,
    title: "College Pressures",
    author: "Alex, 20",
    excerpt: "College demands are high, but this space let me be vulnerable without judgment. Therapy sessions also helped.",
    relateCount: 248,
    badge: "Featured",
  },
];

export default function StoriesGrid() {
  const { data: memberStories = [] } = useQuery({
    queryKey: ["stories", "published"],
    queryFn: async (): Promise<GridStory[]> => {
      const { data, error } = await supabase
        .from("posts")
        .select("id, title, content, author_name, is_anonymous, like_count")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(12);
      if (error) throw error;
      return (data ?? []).map((post) => ({
        id: post.id,
        title: post.title,
        author: authorLabel(post.author_name, post.is_anonymous),
        excerpt: post.content.slice(0, 200),
        relateCount: post.like_count ?? 0,
        badge: "Community",
      }));
    },
  });

  const stories = [...memberStories, ...STORIES];

  return (
    <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 animate-fade-in">
      {stories.map(story => (
        <Link
          key={story.id}
          to={`/story/${story.id}`}
          className="group bg-card rounded-3xl shadow-md border border-border hover:shadow-xl transition-all duration-300 px-6 py-6 flex flex-col hover:-translate-y-1"
        >
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-block bg-secondary text-primary px-3 py-1 rounded-full text-xs font-medium">
              {story.badge}
            </span>
            <Heart className="w-4 h-4 text-primary ml-auto" />
          </div>
          <h3 className="font-semibold text-xl mb-2 group-hover:text-primary transition-colors">{story.title}</h3>
          <div className="text-sm text-muted-foreground mb-3">by {story.author}</div>
          <p className="flex-1 text-foreground/80 line-clamp-3">{story.excerpt}</p>
          <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
            <span className="text-sm text-muted-foreground flex items-center gap-1">
              <Heart className="w-3 h-3" />
              {story.relateCount} relate
            </span>
            <Button variant="ghost" size="sm" className="text-primary hover:bg-secondary">
              Read more
            </Button>
          </div>
        </Link>
      ))}
    </div>
  );
}
