ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS tone text,
  ADD COLUMN IF NOT EXISTS is_anonymous boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS author_name text,
  ADD COLUMN IF NOT EXISTS media jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS author_name text;

CREATE INDEX IF NOT EXISTS comments_post_id_idx ON public.comments (post_id);
CREATE INDEX IF NOT EXISTS comments_user_id_idx ON public.comments (user_id);
CREATE INDEX IF NOT EXISTS posts_user_id_idx ON public.posts (user_id);
CREATE INDEX IF NOT EXISTS posts_status_created_at_idx ON public.posts (status, created_at DESC);
CREATE INDEX IF NOT EXISTS posts_media_idx ON public.posts USING gin (media);

CREATE OR REPLACE FUNCTION public.display_name_for(user_uuid uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT CASE
        WHEN full_name IS NULL OR btrim(full_name) = '' OR full_name LIKE '%@%' THEN NULL
        ELSE left(btrim(full_name), 80)
      END
     FROM public.profiles WHERE id = user_uuid),
    'Community member'
  );
$$;
REVOKE EXECUTE ON FUNCTION public.display_name_for(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.prepare_post()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  item jsonb;
BEGIN
  NEW.title := btrim(NEW.title);
  IF char_length(NEW.title) = 0 OR char_length(NEW.title) > 200 THEN
    RAISE EXCEPTION 'Story title must be between 1 and 200 characters';
  END IF;
  IF char_length(btrim(NEW.content)) = 0 OR char_length(NEW.content) > 20000 THEN
    RAISE EXCEPTION 'Story must be between 1 and 20000 characters';
  END IF;
  IF NEW.tone IS NOT NULL AND NEW.tone NOT IN ('happy', 'sad', 'motivational', 'reflective') THEN
    RAISE EXCEPTION 'Unknown story tone';
  END IF;
  IF jsonb_typeof(NEW.media) <> 'array' OR jsonb_array_length(NEW.media) > 3 THEN
    RAISE EXCEPTION 'A story can have up to 3 files';
  END IF;
  FOR item IN SELECT * FROM jsonb_array_elements(NEW.media) LOOP
    IF jsonb_typeof(item) <> 'object'
       OR item->>'path' IS NULL
       OR split_part(item->>'path', '/', 1) <> NEW.user_id::text THEN
      RAISE EXCEPTION 'Story files must belong to the author';
    END IF;
  END LOOP;
  IF NEW.is_anonymous THEN
    NEW.author_name := NULL;
  ELSE
    NEW.author_name := public.display_name_for(NEW.user_id);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.prepare_post() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS prepare_post_trigger ON public.posts;
CREATE TRIGGER prepare_post_trigger
  BEFORE INSERT OR UPDATE OF title, content, tone, media, is_anonymous, user_id, author_name ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.prepare_post();

CREATE OR REPLACE FUNCTION public.prepare_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.content := btrim(NEW.content);
  IF char_length(NEW.content) = 0 OR char_length(NEW.content) > 2000 THEN
    RAISE EXCEPTION 'Reflection must be between 1 and 2000 characters';
  END IF;
  NEW.author_name := public.display_name_for(NEW.user_id);
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.prepare_comment() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS prepare_comment_trigger ON public.comments;
CREATE TRIGGER prepare_comment_trigger
  BEFORE INSERT OR UPDATE OF content, user_id, author_name ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.prepare_comment();

CREATE POLICY "Members upload story files to own folder"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'story-media' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "Members delete own story files"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'story-media' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "Story files readable by owner or when published"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'story-media'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR EXISTS (
        SELECT 1 FROM public.posts p
        WHERE p.status = 'published'
          AND p.media @> jsonb_build_array(jsonb_build_object('path', storage.objects.name))
      )
    )
  );