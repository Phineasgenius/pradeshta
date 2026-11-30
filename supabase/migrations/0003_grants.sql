-- Fixes: "permission denied for view issues_ranked"
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.issues, public.issues_ranked TO anon, authenticated;
GRANT SELECT ON public.profiles, public.departments, public.category_sla,
  public.votes, public.confirmations, public.status_history,
  public.badges, public.user_badges, public.app_config TO anon, authenticated;
