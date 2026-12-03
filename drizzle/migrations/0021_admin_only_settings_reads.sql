DROP POLICY IF EXISTS p2p_settings_read ON public.p2p_settings;
DROP POLICY IF EXISTS referral_settings_read ON public.referral_settings;

CREATE OR REPLACE FUNCTION public.p2p_public_settings()
RETURNS TABLE(min_buy_vb numeric, min_price_per_vb numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.min_buy_vb, s.min_price_per_vb FROM public.p2p_settings s WHERE s.id = 1 AND auth.uid() IS NOT NULL
$$;
REVOKE EXECUTE ON FUNCTION public.p2p_public_settings() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.p2p_public_settings() TO authenticated, service_role;