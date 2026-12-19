import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import ScrollToTop from "../components/ScrollToTop";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Heart, MessageCircle, Bookmark, ArrowLeft, Share2, Twitter, Facebook, Linkedin, Link as LinkIcon } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import StoriesGrid from "../components/StoriesGrid";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  STORY_LIMITS,
  TONE_LABELS,
  authorLabel,
  formatStoryDate,
  isStoryId,
  parseMedia,
  signMedia,
  type StoryMediaWithUrl,
} from "@/lib/stories";

// Sample story shown for the built-in example stories (ids 1-6).
const SAMPLE_STORY = {
  id: 1,
  title: "Coping With Change",
  author: "Morgan",
  date: "March 15, 2024",
  coverImage: "https://images.unsplash.com/photo-1499209974431-9dddcece7f88?w=1200&h=400&fit=crop",
  content: `When I lost my job, I felt alone. The world seemed to move forward while I stood still, watching everything I'd worked for slip away. The routine I'd built over years disappeared overnight, leaving a void I didn't know how to fill.

Days turned into weeks, and the initial shock gave way to something deeper. I questioned my worth, my abilities, my future. Every morning felt like climbing a mountain, and every night brought more uncertainty.

Then I found this community. At first, I just read others' stories—people who'd faced similar struggles, people who understood that raw feeling of uncertainty. Their words were like tiny lights in the darkness, showing me I wasn't as alone as I felt.

Slowly, I started sharing my own experience. The responses were overwhelming—not with pity, but with understanding, with kindness, with strength. People I'd never met became pillars of support, reminding me that change, though painful, is also an opportunity.

Today, I'm in a better place. Not because everything is perfect, but because I learned that navigating uncertainty doesn't mean doing it alone. The connections I made here gave me strength when I had none, and reminded me that every ending is also a beginning.`,
  relateCount: 248,
  commentCount: 42,
  category: "Career"
};

const SAMPLE_COMMENTS = [
  { id: "s1", author: "Sarah", text: "Thank you for sharing this. I'm going through something similar right now and your words gave me hope.", time: "2 hours ago" },
  { id: "s2", author: "Alex", text: "This resonates so deeply. The part about finding community really hit home for me.", time: "5 hours ago" },
];

function StoryShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 w-full flex items-center justify-center px-4 py-24 text-center">
        <div>{children}</div>
      </main>
      <Footer />
    </div>
  );
}

export default function Story() {
  const { id } = useParams();
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isMemberStory = isStoryId(id);
  const [reflection, setReflection] = useState("");
  const [comment, setComment] = useState("");

  const storyQuery = useQuery({
    queryKey: ["story", id],
    enabled: isMemberStory,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("posts")
        .select("id, title, content, created_at, author_name, is_anonymous, tone, media, like_count, status")
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return { ...data, media: await signMedia(parseMedia(data.media)) };
    },
  });

  const commentsQuery = useQuery({
    queryKey: ["story-comments", id],
    enabled: isMemberStory,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comments")
        .select("id, content, author_name, created_at")
        .eq("post_id", id!)
        .eq("status", "published")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const addReflection = useMutation({
    mutationFn: async (text: string) => {
      if (!user) throw new Error("Please sign in to share a reflection.");
      const { error } = await supabase
        .from("comments")
        .insert({ post_id: id!, user_id: user.id, content: text.trim() });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["story-comments", id] });
      toast({ title: "Reflection shared", description: "Thank you for adding your voice." });
    },
    onError: (error: Error) => {
      toast({
        title: "We couldn't save your reflection",
        description: error.message || "Please try again.",
        variant: "destructive",
      });
    },
  });
  const [hasRelated, setHasRelated] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);

  const shareUrl = window.location.href;

  const handleRelate = () => {
    setHasRelated(!hasRelated);
  };

  const handleSave = () => {
    setHasSaved(!hasSaved);
  };

  const handleReflectionSubmit = () => {
    addReflection.mutate(reflection, { onSuccess: () => setReflection("") });
  };

  const handleCommentSubmit = () => {
    addReflection.mutate(comment, { onSuccess: () => setComment("") });
  };

  const handleShare = (platform: string) => {
    let url = "";
    
    switch(platform) {
      case "twitter":
        url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
        break;
      case "facebook":
        url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
        break;
      case "linkedin":
        url = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;
        break;
      case "copy":
        navigator.clipboard.writeText(shareUrl);
        toast({
          title: "Link copied!",
          description: "Story link copied to clipboard",
        });
        return;
    }
    
    if (url) {
      window.open(url, '_blank', 'width=600,height=400');
    }
  };

  if (isMemberStory && storyQuery.isLoading) {
    return <StoryShell><p className="text-muted-foreground">Loading story...</p></StoryShell>;
  }

  if (isMemberStory && (storyQuery.isError || !storyQuery.data)) {
    return (
      <StoryShell>
        <h1 className="mb-4">{storyQuery.isError ? "We couldn't load this story" : "Story not found"}</h1>
        <p className="text-muted-foreground mb-6">
          {storyQuery.isError ? "Please try again in a moment." : "It may have been removed or is not published."}
        </p>
        <Link to="/stories"><Button>Back to Stories</Button></Link>
      </StoryShell>
    );
  }

  const post = isMemberStory ? storyQuery.data! : null;
  const media: StoryMediaWithUrl[] = post?.media ?? [];
  const coverMedia = media.find((m) => m.type.startsWith("image/"));
  const STORY_DATA = post
    ? {
        title: post.title,
        author: authorLabel(post.author_name, post.is_anonymous),
        date: formatStoryDate(post.created_at),
        coverImage: coverMedia?.url ?? null,
        content: post.content,
        relateCount: post.like_count ?? 0,
        commentCount: commentsQuery.data?.length ?? 0,
        category: (post.tone && TONE_LABELS[post.tone]) || "Story",
      }
    : SAMPLE_STORY;
  const shareText = `${STORY_DATA.title} by ${STORY_DATA.author}`;
  const comments = post
    ? (commentsQuery.data ?? []).map((c) => ({
        id: c.id,
        author: authorLabel(c.author_name),
        text: c.content,
        time: formatStoryDate(c.created_at),
      }))
    : SAMPLE_COMMENTS;
  const otherMedia = media.filter((m) => m !== coverMedia);
  const isLive = !post || post.status === "published";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      
      <main className="flex-1 w-full">
        {/* Cover Image */}
        <div 
          className="w-full h-64 sm:h-80 bg-cover bg-center relative bg-primary"
          style={STORY_DATA.coverImage ? { backgroundImage: `url("${STORY_DATA.coverImage}")` } : undefined}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 to-black/60" />
          <div className="absolute top-6 left-4 sm:left-8">
            <Link to="/stories">
              <Button variant="ghost" className="text-white hover:bg-white/20">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Stories
              </Button>
            </Link>
          </div>
        </div>

        {/* Story Content */}
        <article className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
          {/* Category Badge */}
          <div className="mb-4">
            <span className="inline-block bg-secondary text-primary px-4 py-1.5 rounded-full text-sm font-medium">
              {STORY_DATA.category}
            </span>
          </div>

          {post && !isLive && (
            <div role="status" className="mb-6 rounded-2xl border border-border bg-secondary/40 px-5 py-4 text-sm">
              {post.status === "rejected"
                ? "This story was not approved, so it isn't shown on the site."
                : "This story is waiting for approval. Only you and our team can see it until it's approved."}
            </div>
          )}

          {/* Title */}
          <h1 className="mb-6">{STORY_DATA.title}</h1>

          {/* Author Meta */}
          <div className="flex items-center gap-4 mb-8 pb-6 border-b border-border">
            <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
              <span className="text-primary font-semibold text-lg">
                {STORY_DATA.author[0]}
              </span>
            </div>
            <div>
              <p className="font-medium text-foreground">by {STORY_DATA.author}</p>
              <p className="text-sm text-muted-foreground">{STORY_DATA.date}</p>
            </div>
          </div>

          {/* Story Body */}
          <div className="prose prose-lg max-w-none mb-12">
            {STORY_DATA.content.split(/\n\s*\n/).map((paragraph, index) => (
              <p key={index} className="mb-6 text-foreground/90 leading-relaxed whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>

          {otherMedia.length > 0 && (
            <div className="space-y-4 mb-12">
              {otherMedia.map((item) =>
                item.type.startsWith("image/") ? (
                  <img key={item.path} src={item.url} alt={item.name} className="w-full rounded-2xl" />
                ) : item.type.startsWith("video/") ? (
                  <video key={item.path} src={item.url} controls className="w-full rounded-2xl" />
                ) : (
                  <audio key={item.path} src={item.url} controls className="w-full" />
                ),
              )}
            </div>
          )}

          {/* Reaction Row */}
          <div className="flex flex-wrap items-center gap-4 mb-12 pb-8 border-b border-border">
            <Button
              variant={hasRelated ? "default" : "outline"}
              size="lg"
              onClick={handleRelate}
              className="gap-2"
            >
              <Heart className={`w-5 h-5 ${hasRelated ? 'fill-current' : ''}`} />
              Relate ({STORY_DATA.relateCount + (hasRelated ? 1 : 0)})
            </Button>
            <Button variant="outline" size="lg" className="border-primary text-primary hover:bg-primary hover:text-primary-foreground gap-2">
              <MessageCircle className="w-5 h-5" />
              Comment ({STORY_DATA.commentCount})
            </Button>
            <Button
              variant={hasSaved ? "default" : "outline"}
              size="lg"
              onClick={handleSave}
              className="gap-2"
            >
              <Bookmark className={`w-5 h-5 ${hasSaved ? 'fill-current' : ''}`} />
              {hasSaved ? 'Saved' : 'Save'}
            </Button>
            
            {/* Share Buttons */}
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-sm text-muted-foreground mr-2 hidden sm:inline">Share:</span>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleShare("twitter")}
                title="Share on Twitter"
              >
                <Twitter className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleShare("facebook")}
                title="Share on Facebook"
              >
                <Facebook className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleShare("linkedin")}
                title="Share on LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleShare("copy")}
                title="Copy link"
              >
                <LinkIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Reflection Block */}
          <div className="bg-secondary/30 rounded-3xl p-6 sm:p-8 mb-12">
            <h3 className="mb-4 text-primary">What did this story remind you of?</h3>
            {!post ? (
              <p className="text-muted-foreground">
                This is a sample story. Reflections are open on stories shared by our members.
              </p>
            ) : !isLive ? (
              <p className="text-muted-foreground">Reflections open once this story is approved.</p>
            ) : (
              <>
                <Textarea
                  placeholder="Share your thoughts and reflections..."
                  aria-label="Your reflection"
                  value={reflection}
                  onChange={(e) => setReflection(e.target.value)}
                  maxLength={STORY_LIMITS.reflection}
                  className="mb-4 min-h-[120px] bg-card"
                />
                {user ? (
                  <Button
                    onClick={handleReflectionSubmit}
                    disabled={!reflection.trim() || addReflection.isPending}
                    className="w-full sm:w-auto"
                  >
                    {addReflection.isPending ? "Sharing..." : "Share Reflection"}
                  </Button>
                ) : (
                  <Link to="/auth">
                    <Button className="w-full sm:w-auto">Sign in to share a reflection</Button>
                  </Link>
                )}
              </>
            )}
          </div>

          {/* Suggested Stories */}
          <div className="mb-12">
            <h2 className="mb-6">You Might Also Relate To</h2>
            <StoriesGrid />
          </div>

          {/* Comments Section */}
          <div className="border-t border-border pt-8">
            <h2 className="mb-6">Community Reflections ({STORY_DATA.commentCount})</h2>
            
            {post && isLive && (
              <div className="bg-card rounded-3xl p-6 mb-6 border border-border">
                <Textarea
                  placeholder="What I learned from this story..."
                  aria-label="Your comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={STORY_LIMITS.reflection}
                  className="mb-4 min-h-[100px]"
                />
                {user ? (
                  <Button onClick={handleCommentSubmit} disabled={!comment.trim() || addReflection.isPending}>
                    Post Comment
                  </Button>
                ) : (
                  <Link to="/auth">
                    <Button>Sign in to comment</Button>
                  </Link>
                )}
              </div>
            )}

            {/* Comments */}
            {post && commentsQuery.isError && (
              <p className="text-destructive mb-6">We couldn't load the reflections. Please refresh the page.</p>
            )}
            {post && !commentsQuery.isError && comments.length === 0 && (
              <p className="text-muted-foreground mb-6">No reflections yet. Be the first to share one.</p>
            )}
            <div className="space-y-6">
              {comments.map((item) => (
                <div key={item.id} className="bg-card rounded-2xl p-6 border border-border">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                      <span className="text-primary font-semibold">{item.author[0]}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="font-medium text-foreground">{item.author}</span>
                        <span className="text-sm text-muted-foreground">{item.time}</span>
                      </div>
                      <p className="text-foreground/80 whitespace-pre-line break-words">{item.text}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </article>
      </main>
      
      <ScrollToTop />
      <Footer />
    </div>
  );
}
