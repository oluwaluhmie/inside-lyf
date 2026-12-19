ALTER TABLE public.posts ALTER COLUMN status SET DEFAULT 'pending';

CREATE OR REPLACE FUNCTION public.prepare_post()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  item jsonb;
  caller uuid := auth.uid();
  is_staff boolean;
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

  -- Approval: only staff decide whether a story is live.
  NEW.status := COALESCE(NEW.status, 'pending');
  IF NEW.status NOT IN ('pending', 'published', 'rejected') THEN
    RAISE EXCEPTION 'Unknown story status';
  END IF;
  is_staff := caller IS NULL
    OR COALESCE(public.get_user_role(caller) IN ('moderator', 'admin', 'super_admin'), false);
  IF NOT is_staff THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending';
    ELSIF NEW.title IS DISTINCT FROM OLD.title
       OR NEW.content IS DISTINCT FROM OLD.content
       OR NEW.media IS DISTINCT FROM OLD.media
       OR NEW.tone IS DISTINCT FROM OLD.tone
       OR NEW.is_anonymous IS DISTINCT FROM OLD.is_anonymous THEN
      NEW.status := 'pending';
    ELSE
      NEW.status := OLD.status;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.prepare_post() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS prepare_post_trigger ON public.posts;
CREATE TRIGGER prepare_post_trigger
  BEFORE INSERT OR UPDATE OF title, content, tone, media, is_anonymous, user_id, author_name, status ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.prepare_post();

DROP POLICY IF EXISTS "Story files readable by owner or when published" ON storage.objects;
CREATE POLICY "Story files readable by owner, staff or when published"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'story-media'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (SELECT public.get_user_role((SELECT auth.uid()))) IN ('moderator', 'admin', 'super_admin')
      OR EXISTS (
        SELECT 1 FROM public.posts p
        WHERE p.status = 'published'
          AND p.media @> jsonb_build_array(jsonb_build_object('path', storage.objects.name))
      )
    )
  );