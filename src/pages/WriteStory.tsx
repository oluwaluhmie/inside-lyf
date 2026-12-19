import { useState, useRef, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import ScrollToTop from "../components/ScrollToTop";
import MobileNav from "../components/MobileNav";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Switch } from "../components/ui/switch";
import { Label } from "../components/ui/label";
import { ArrowLeft, Upload, X, Image as ImageIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { MEDIA_BUCKET, STORY_LIMITS, validateStory, type StoryMedia } from "@/lib/stories";

const DRAFT_KEY = "insidelyf-story-draft";

type Draft = { title: string; content: string; isAnonymous: boolean; tone: string };

function loadDraft(): Partial<Draft> {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

const TONE_OPTIONS = [
  { value: "happy", label: "Happy", emoji: "😊" },
  { value: "sad", label: "Sad", emoji: "😔" },
  { value: "motivational", label: "Motivational", emoji: "💪" },
  { value: "reflective", label: "Reflective", emoji: "🤔" },
];

export default function WriteStory() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [draft] = useState(loadDraft);

  const [title, setTitle] = useState(draft.title ?? "");
  const [content, setContent] = useState(draft.content ?? "");
  const [isAnonymous, setIsAnonymous] = useState(draft.isAnonymous ?? false);
  const [selectedTone, setSelectedTone] = useState<string>(draft.tone ?? "reflective");
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);

  // Keep the words safe while someone goes off to sign in.
  useEffect(() => {
    sessionStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ title, content, isAnonymous, tone: selectedTone } satisfies Draft),
    );
  }, [title, content, isAnonymous, selectedTone]);

  const publish = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Please sign in to publish your story.");
      const media: StoryMedia[] = [];
      try {
        for (const file of uploadedFiles) {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
          const path = `${user.id}/${crypto.randomUUID()}-${safeName}`;
          const { error } = await supabase.storage
            .from(MEDIA_BUCKET)
            .upload(path, file, { contentType: file.type });
          if (error) throw error;
          media.push({ path, type: file.type, name: file.name });
        }
        const { data, error } = await supabase
          .from("posts")
          .insert({
            user_id: user.id,
            title: title.trim(),
            content: content.trim(),
            tone: selectedTone,
            is_anonymous: isAnonymous,
            media,
          })
          .select("id")
          .single();
        if (error) throw error;
        return data.id;
      } catch (error) {
        if (media.length > 0) {
          await supabase.storage.from(MEDIA_BUCKET).remove(media.map((m) => m.path));
        }
        throw error;
      }
    },
    onSuccess: (id) => {
      sessionStorage.removeItem(DRAFT_KEY);
      queryClient.invalidateQueries({ queryKey: ["stories"] });
      toast({
        title: "Story submitted!",
        description: "It will go live once our team has approved it.",
      });
      navigate(`/story/${id}`);
    },
    onError: (error: Error) => {
      toast({
        title: "We couldn't submit your story",
        description: error.message || "Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    
    event.target.value = "";

    if (files.some((file) => file.size > STORY_LIMITS.fileBytes)) {
      toast({
        title: "File too large",
        description: "Each file can be up to 20 MB.",
        variant: "destructive",
      });
      return;
    }

    if (uploadedFiles.length + files.length > STORY_LIMITS.files) {
      toast({
        title: "Too many files",
        description: "You can upload up to 3 files per story.",
        variant: "destructive",
      });
      return;
    }
    
    setUploadedFiles(prev => [...prev, ...files]);
  };

  const removeFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handlePublish = () => {
    const problem = validateStory(title, content, uploadedFiles);
    if (problem) {
      toast({ title: "Missing information", description: problem, variant: "destructive" });
      return;
    }

    if (!user) {
      toast({
        title: "Sign in to publish",
        description: "Your draft is saved here. Sign in, then come back to submit it.",
      });
      navigate("/auth");
      return;
    }

    publish.mutate();
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6">
          <Link to="/stories">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Stories
            </Button>
          </Link>
        </div>

        <div className="grid lg:grid-cols-[1fr_320px] gap-8">
          {/* Main Editor */}
          <div className="bg-card rounded-3xl shadow-lg border border-border p-6 sm:p-8">
            <h1 className="mb-6">Share Your Story</h1>
            <p className="text-muted-foreground mb-8">
              Your words have power. Share your journey and inspire others.
            </p>

            {/* Title Input */}
            <div className="mb-6">
              <Label htmlFor="title" className="text-base mb-2 block">
                Story Title
              </Label>
              <Input
                id="title"
                placeholder="Give your story a meaningful title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={STORY_LIMITS.title}
                className="text-xl font-serif h-14"
              />
            </div>


            {/* Content Textarea */}
            <div className="mb-6">
              <Label htmlFor="content" className="text-base mb-2 block">
                Your Story
              </Label>
              <Textarea
                id="content"
                placeholder="Start writing your story here... Share your experiences, emotions, and lessons learned."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                maxLength={STORY_LIMITS.content}
                className="min-h-[400px] text-lg leading-relaxed resize-none"
              />
              <p className="text-sm text-muted-foreground mt-2">
                {content.length} characters
              </p>
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="space-y-6">
            {/* Tone Selector */}
            <div className="bg-card rounded-3xl shadow-md border border-border p-6">
              <h3 className="text-lg font-medium mb-4">Story Tone</h3>
              <div className="grid grid-cols-2 gap-3">
                {TONE_OPTIONS.map((tone) => (
                  <Button
                    key={tone.value}
                    variant={selectedTone === tone.value ? "default" : "outline"}
                    onClick={() => setSelectedTone(tone.value)}
                    className="h-auto py-3 flex flex-col items-center gap-1"
                  >
                    <span className="text-2xl">{tone.emoji}</span>
                    <span className="text-sm">{tone.label}</span>
                  </Button>
                ))}
              </div>
            </div>

            {/* Anonymous Toggle */}
            <div className="bg-card rounded-3xl shadow-md border border-border p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-medium mb-1">Stay Anonymous</h3>
                  <p className="text-sm text-muted-foreground">
                    Your identity will be hidden
                  </p>
                </div>
                <Switch
                  checked={isAnonymous}
                  onCheckedChange={setIsAnonymous}
                />
              </div>
            </div>

            {/* File Upload */}
            <div className="bg-card rounded-3xl shadow-md border border-border p-6">
              <h3 className="text-lg font-medium mb-4">Add Media</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Upload images, audio, or video (up to 3 files)
              </p>
              
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,audio/*,video/*"
                multiple
                onChange={handleFileUpload}
                className="hidden"
              />
              
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadedFiles.length >= 3}
                className="w-full mb-4"
              >
                <Upload className="w-4 h-4 mr-2" />
                Upload Files
              </Button>

              {uploadedFiles.length > 0 && (
                <div className="space-y-2">
                  {uploadedFiles.map((file, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between bg-secondary/30 rounded-lg p-3"
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <ImageIcon className="w-4 h-4 flex-shrink-0" />
                        <span className="text-sm truncate">{file.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFile(index)}
                        className="flex-shrink-0 text-destructive hover:bg-destructive/10 rounded p-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Publish Button */}
            <div className="bg-primary text-primary-foreground rounded-3xl shadow-md p-6 text-center">
              <Button
                onClick={handlePublish}
                disabled={publish.isPending}
                size="lg"
                className="w-full bg-card text-primary hover:bg-card/90 mb-3"
              >
                {publish.isPending ? "Submitting..." : "Publish My Story"}
              </Button>
              <p className="text-sm opacity-90">
                {user
                  ? "Your story goes live once our team approves it."
                  : "You'll be asked to sign in before publishing. Your draft is kept."}
              </p>
            </div>
          </div>
        </div>
      </main>
      
      <ScrollToTop />
      <Footer />
      <MobileNav />
    </div>
  );
}
