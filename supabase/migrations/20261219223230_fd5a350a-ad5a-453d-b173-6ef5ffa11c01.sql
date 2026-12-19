CREATE OR REPLACE FUNCTION public.admin_dashboard_report(report_range text DEFAULT '6months') RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  caller_role public.user_role;
  since_at timestamptz;
  bucket text;
  overview jsonb;
  result jsonb;
BEGIN
  caller_role := public.get_user_role(auth.uid());
  IF auth.uid() IS NULL OR caller_role IS NULL OR caller_role NOT IN ('moderator','admin','super_admin') THEN
    RAISE EXCEPTION 'Staff access required' USING ERRCODE = '42501';
  END IF;
  IF report_range NOT IN ('7days','30days','3months','6months','1year') OR report_range IS NULL THEN
    RAISE EXCEPTION 'Invalid reporting range' USING ERRCODE = '22023';
  END IF;
  since_at := now() - CASE report_range WHEN '7days' THEN interval '7 days' WHEN '30days' THEN interval '30 days' WHEN '3months' THEN interval '3 months' WHEN '6months' THEN interval '6 months' ELSE interval '1 year' END;
  bucket := CASE WHEN report_range IN ('7days','30days') THEN 'day' ELSE 'month' END;
  SELECT jsonb_build_object(
    'totalUsers', (SELECT count(*) FROM auth.users),
    'activeUsers', (SELECT count(DISTINCT user_id) FROM (SELECT user_id FROM public.posts WHERE created_at >= now()-interval '30 days' UNION SELECT user_id FROM public.comments WHERE created_at >= now()-interval '30 days') a),
    'totalPosts', (SELECT count(*) FROM public.posts),
    'totalComments', (SELECT count(*) FROM public.comments)
  ) INTO overview;
  result := jsonb_build_object('overview',overview,'generatedAt',now(),'since',since_at);
  IF caller_role = 'moderator' THEN RETURN result; END IF;
  result := result || jsonb_build_object(
    'metrics', jsonb_build_object(
      'engagement', (SELECT coalesce(sum(like_count),0) FROM public.posts WHERE created_at >= since_at) + (SELECT count(*) FROM public.comments WHERE created_at >= since_at),
      'activeUsers', (SELECT count(DISTINCT user_id) FROM (SELECT user_id FROM public.posts WHERE created_at >= since_at UNION SELECT user_id FROM public.comments WHERE created_at >= since_at) a),
      'contentCreated', (SELECT count(*) FROM public.posts WHERE created_at >= since_at) + (SELECT count(*) FROM public.comments WHERE created_at >= since_at),
      'newUsers', (SELECT count(*) FROM auth.users WHERE created_at >= since_at)
    ),
    'activity', (SELECT coalesce(jsonb_agg(jsonb_build_object('month',to_char(d,CASE WHEN bucket='day' THEN 'Mon DD' ELSE 'Mon YYYY' END), 'users',(SELECT count(*) FROM auth.users WHERE created_at >= greatest(d,since_at) AND created_at < d + CASE WHEN bucket='day' THEN interval '1 day' ELSE interval '1 month' END), 'posts',(SELECT count(*) FROM public.posts WHERE created_at >= greatest(d,since_at) AND created_at < d + CASE WHEN bucket='day' THEN interval '1 day' ELSE interval '1 month' END), 'comments',(SELECT count(*) FROM public.comments WHERE created_at >= greatest(d,since_at) AND created_at < d + CASE WHEN bucket='day' THEN interval '1 day' ELSE interval '1 month' END)) ORDER BY d),'[]'::jsonb) FROM generate_series(date_trunc(bucket,since_at),date_trunc(bucket,now()),CASE WHEN bucket='day' THEN interval '1 day' ELSE interval '1 month' END) d),
    'engagementData', (SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) FROM (SELECT coalesce(c.name,'Unassigned stories') AS name, count(*) AS value FROM public.posts p LEFT JOIN public.communities c ON c.id=p.community_id WHERE p.created_at >= since_at GROUP BY c.name) t),
    'topContent', (SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) FROM (SELECT p.id,p.title,CASE WHEN p.is_anonymous THEN 'Anonymous' ELSE coalesce(p.author_name,'Community member') END AS author,coalesce(p.view_count,0) AS views,coalesce(p.like_count,0) AS likes,(SELECT count(*) FROM public.comments c WHERE c.post_id=p.id) AS comments FROM public.posts p WHERE p.created_at >= since_at ORDER BY coalesce(p.like_count,0)+(SELECT count(*) FROM public.comments c WHERE c.post_id=p.id) DESC,p.created_at DESC LIMIT 10) t)
  );
  result := result || jsonb_build_object('tables', (
    SELECT jsonb_agg(jsonb_build_object('name',name,'records',records,'bytes',bytes,'lastModified',modified) ORDER BY name) FROM (
      SELECT 'profiles' AS name,count(*) AS records,pg_total_relation_size('public.profiles') AS bytes,max(updated_at) AS modified FROM public.profiles
      UNION ALL SELECT 'posts',count(*),pg_total_relation_size('public.posts'),max(updated_at) FROM public.posts
      UNION ALL SELECT 'comments',count(*),pg_total_relation_size('public.comments'),max(updated_at) FROM public.comments
      UNION ALL SELECT 'communities',count(*),pg_total_relation_size('public.communities'),max(created_at) FROM public.communities
      UNION ALL SELECT 'community_memberships',count(*),pg_total_relation_size('public.community_memberships'),max(joined_at) FROM public.community_memberships
      UNION ALL SELECT 'community_suggestions',count(*),pg_total_relation_size('public.community_suggestions'),max(coalesce(reviewed_at,created_at)) FROM public.community_suggestions
      UNION ALL SELECT 'newsletter_subscriptions',count(*),pg_total_relation_size('public.newsletter_subscriptions'),max(subscribed_at) FROM public.newsletter_subscriptions
      UNION ALL SELECT 'user_roles',count(*),pg_total_relation_size('public.user_roles'),max(assigned_at) FROM public.user_roles
    ) t
  ));
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_dashboard_report(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_dashboard_report(text) TO authenticated;
