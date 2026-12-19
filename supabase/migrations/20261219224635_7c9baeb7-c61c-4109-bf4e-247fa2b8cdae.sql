DROP TRIGGER prepare_comment_trigger ON public.comments;
CREATE TRIGGER prepare_comment_trigger BEFORE INSERT OR UPDATE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.prepare_comment();