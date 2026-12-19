import { supabase } from "@/integrations/supabase/client";

export const MEDIA_BUCKET = "story-media";

export const STORY_LIMITS = {
  title: 200,
  content: 20000,
  reflection: 2000,
  files: 3,
  fileBytes: 20 * 1024 * 1024,
};

export const TONE_LABELS: Record<string, string> = {
  happy: "Happy",
  sad: "Sad",
  motivational: "Motivational",
  reflective: "Reflective",
};

export type StoryMedia = { path: string; type: string; name: string };
export type StoryMediaWithUrl = StoryMedia & { url: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Stories saved by members have a UUID id; the built-in samples use small numbers. */
export const isStoryId = (value?: string): value is string => !!value && UUID_RE.test(value);

export const authorLabel = (name: string | null | undefined, isAnonymous?: boolean | null) =>
  isAnonymous || !name ? "Anonymous" : name;

export const formatStoryDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })
    : "";

export function parseMedia(value: unknown): StoryMedia[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const { path, type, name } = item as Record<string, unknown>;
    if (typeof path !== "string") return [];
    return [{ path, type: typeof type === "string" ? type : "", name: typeof name === "string" ? name : "" }];
  });
}

/** Story files are private; viewers get a temporary link for each one. */
export async function signMedia(media: StoryMedia[]): Promise<StoryMediaWithUrl[]> {
  if (media.length === 0) return [];
  const { data, error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrls(media.map((m) => m.path), 3600);
  if (error || !data) return [];
  return media.flatMap((m, i) => (data[i]?.signedUrl ? [{ ...m, url: data[i].signedUrl }] : []));
}

/** Returns a message for the first problem found, or null when the story can be published. */
export function validateStory(title: string, content: string, files: { size: number }[]): string | null {
  if (!title.trim() || !content.trim()) return "Please add a title and content for your story.";
  if (title.trim().length > STORY_LIMITS.title) return `The title can be up to ${STORY_LIMITS.title} characters.`;
  if (content.length > STORY_LIMITS.content)
    return `Your story can be up to ${STORY_LIMITS.content.toLocaleString()} characters.`;
  if (files.length > STORY_LIMITS.files) return `You can upload up to ${STORY_LIMITS.files} files per story.`;
  if (files.some((f) => f.size > STORY_LIMITS.fileBytes)) return "Each file can be up to 20 MB.";
  return null;
}
