-- Execute in a privileged context. Everything inside the inner block is rolled back.
DO $$
DECLARE
  admin_id uuid; member_id uuid; post_id uuid; comment_id uuid; s text;
BEGIN
  SELECT user_id INTO admin_id FROM public.user_roles WHERE role = 'super_admin' LIMIT 1;
  SELECT p.id INTO member_id FROM public.profiles p
    WHERE COALESCE(public.get_user_role(p.id), 'user') = 'user' LIMIT 1;
  IF admin_id IS NULL OR member_id IS NULL THEN
    RAISE EXCEPTION 'Test needs one super admin and one ordinary member with a profile';
  END IF;

  BEGIN
    -- Member writes a reflection: always starts visible, whatever they send.
    PERFORM set_config('request.jwt.claim.sub', member_id::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', member_id)::text, true);
    INSERT INTO public.posts (user_id, title, content) VALUES (member_id, 'Test story', 'Test body') RETURNING id INTO post_id;
    INSERT INTO public.comments (post_id, user_id, content, status) VALUES (post_id, member_id, 'Test reflection', 'flagged')
      RETURNING id, status INTO comment_id, s;
    IF s <> 'published' THEN RAISE EXCEPTION 'Member chose a reflection status: %', s; END IF;

    -- Staff hide it.
    PERFORM set_config('request.jwt.claim.sub', admin_id::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_id)::text, true);
    UPDATE public.comments SET status = 'flagged' WHERE id = comment_id RETURNING status INTO s;
    IF s <> 'flagged' THEN RAISE EXCEPTION 'Staff could not hide a reflection'; END IF;

    -- The author cannot bring it back.
    PERFORM set_config('request.jwt.claim.sub', member_id::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', member_id)::text, true);
    UPDATE public.comments SET status = 'published' WHERE id = comment_id RETURNING status INTO s;
    IF s <> 'flagged' THEN RAISE EXCEPTION 'Author restored a hidden reflection'; END IF;

    -- A member cannot change roles.
    BEGIN
      PERFORM public.admin_set_user_role(member_id, 'super_admin');
      RAISE EXCEPTION 'Member changed a role';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;

    -- A super admin can change someone else's role, but not their own.
    PERFORM set_config('request.jwt.claim.sub', admin_id::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_id)::text, true);
    PERFORM public.admin_set_user_role(member_id, 'moderator');
    IF public.get_user_role(member_id) <> 'moderator' THEN RAISE EXCEPTION 'Role was not changed'; END IF;
    IF (SELECT count(*) FROM public.user_roles WHERE user_id = member_id) <> 1 THEN RAISE EXCEPTION 'Old roles were left behind'; END IF;
    BEGIN
      PERFORM public.admin_set_user_role(admin_id, 'user');
      RAISE EXCEPTION 'Super admin changed their own role';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;

    RAISE EXCEPTION 'rollback-test-data' USING ERRCODE = 'RB001';
  EXCEPTION WHEN SQLSTATE 'RB001' THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '', true);
END;
$$;
