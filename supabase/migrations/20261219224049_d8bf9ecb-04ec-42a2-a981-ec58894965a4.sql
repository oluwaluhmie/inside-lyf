-- Reflections: staff can read everything, only staff can change visibility
CREATE POLICY "Staff can view all comments" ON public.comments
  FOR SELECT TO authenticated
  USING ((SELECT public.get_user_role((SELECT auth.uid()))) = ANY (ARRAY['moderator'::user_role, 'admin'::user_role, 'super_admin'::user_role]));

CREATE OR REPLACE FUNCTION public.prepare_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  is_staff boolean := auth.uid() IS NULL
    OR COALESCE(public.get_user_role(auth.uid()) IN ('moderator', 'admin', 'super_admin'), false);
BEGIN
  NEW.content := btrim(NEW.content);
  IF char_length(NEW.content) = 0 OR char_length(NEW.content) > 2000 THEN
    RAISE EXCEPTION 'Reflection must be between 1 and 2000 characters';
  END IF;
  NEW.author_name := public.display_name_for(NEW.user_id);
  IF NOT is_staff THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'published';
    ELSE
      NEW.status := OLD.status;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

-- Circles: staff can see all, admins can edit any
CREATE POLICY "Staff can view all communities" ON public.communities
  FOR SELECT TO authenticated
  USING ((SELECT public.get_user_role((SELECT auth.uid()))) = ANY (ARRAY['moderator'::user_role, 'admin'::user_role, 'super_admin'::user_role]));

CREATE POLICY "Admins can update any community" ON public.communities
  FOR UPDATE TO authenticated
  USING ((SELECT public.get_user_role((SELECT auth.uid()))) = ANY (ARRAY['admin'::user_role, 'super_admin'::user_role]))
  WITH CHECK ((SELECT public.get_user_role((SELECT auth.uid()))) = ANY (ARRAY['admin'::user_role, 'super_admin'::user_role]));

-- Roles: one atomic, super-admin-only way to change someone's role
CREATE OR REPLACE FUNCTION public.admin_set_user_role(target_user uuid, new_role user_role)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.get_user_role(auth.uid()) IS DISTINCT FROM 'super_admin'::user_role THEN
    RAISE EXCEPTION 'Only a super admin can change roles' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF target_user = auth.uid() THEN
    RAISE EXCEPTION 'You cannot change your own role' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = target_user) THEN
    RAISE EXCEPTION 'That person was not found' USING ERRCODE = 'no_data_found';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = target_user;
  INSERT INTO public.user_roles (user_id, role, assigned_by) VALUES (target_user, new_role, auth.uid());
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_set_user_role(uuid, user_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(uuid, user_role) TO authenticated;