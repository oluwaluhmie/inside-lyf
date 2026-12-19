COMMENT ON FUNCTION public.admin_dashboard_report(text) IS 'Intentional authenticated SECURITY DEFINER reporting endpoint. Validates auth.uid(), stored staff role and allowed range before any reporting reads. Moderators receive overview totals only. Returns aggregate counts and staff-visible story metadata, never account emails or credentials.';
DO $$
DECLARE actor uuid; data jsonb; old_sub text := current_setting('request.jwt.claim.sub',true); range_name text;
BEGIN
  SELECT user_id INTO actor FROM public.user_roles WHERE role='super_admin' LIMIT 1;
  IF actor IS NULL THEN RAISE EXCEPTION 'Report test requires an existing super admin'; END IF;
  PERFORM set_config('request.jwt.claim.sub',actor::text,true);
  FOREACH range_name IN ARRAY ARRAY['7days','30days','3months','6months','1year'] LOOP
    data := public.admin_dashboard_report(range_name);
    IF (data->'overview'->>'totalUsers')::bigint <> (SELECT count(*) FROM auth.users) THEN RAISE EXCEPTION 'User count regression'; END IF;
    IF (data->'overview'->>'totalPosts')::bigint <> (SELECT count(*) FROM public.posts) THEN RAISE EXCEPTION 'Post count regression'; END IF;
    IF (data->'overview'->>'totalComments')::bigint <> (SELECT count(*) FROM public.comments) THEN RAISE EXCEPTION 'Comment count regression'; END IF;
    IF (data->'overview'->>'activeUsers')::bigint <> (SELECT count(DISTINCT user_id) FROM (SELECT user_id FROM public.posts WHERE created_at >= now()-interval '30 days' UNION SELECT user_id FROM public.comments WHERE created_at >= now()-interval '30 days') a) THEN RAISE EXCEPTION 'Distinct activity regression'; END IF;
    IF jsonb_array_length(data->'tables') <> 8 THEN RAISE EXCEPTION 'Missing report tables'; END IF;
    IF (SELECT sum((e->>'users')::bigint) FROM jsonb_array_elements(data->'activity') e) <> (data->'metrics'->>'newUsers')::bigint THEN RAISE EXCEPTION 'Range bucket regression'; END IF;
    IF (SELECT sum((e->>'posts')::bigint + (e->>'comments')::bigint) FROM jsonb_array_elements(data->'activity') e) <> (data->'metrics'->>'contentCreated')::bigint THEN RAISE EXCEPTION 'Content bucket regression'; END IF;
  END LOOP;
  BEGIN PERFORM public.admin_dashboard_report('invalid'); RAISE EXCEPTION 'Invalid range accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM set_config('request.jwt.claim.sub','',true);
  BEGIN PERFORM public.admin_dashboard_report(); RAISE EXCEPTION 'Anonymous access accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  BEGIN PERFORM public.admin_dashboard_report(); RAISE EXCEPTION 'Non-staff access accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
END;
$$;