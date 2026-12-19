DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Staff can view all profiles" ON public.profiles;

CREATE POLICY "Users view own profile, staff view all"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  (select auth.uid()) = id
  OR (select public.get_user_role((select auth.uid()))) = ANY (ARRAY['moderator'::public.user_role, 'admin'::public.user_role, 'super_admin'::public.user_role])
);

DROP POLICY IF EXISTS "Anyone can subscribe to newsletter" ON public.newsletter_subscriptions;

CREATE POLICY "Anyone can subscribe to newsletter"
ON public.newsletter_subscriptions
FOR INSERT
TO public
WITH CHECK (
  email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
  AND char_length(email) <= 255
  AND COALESCE(is_active, true) = true
  AND (user_id IS NULL OR user_id = (select auth.uid()))
);