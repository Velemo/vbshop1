DROP POLICY IF EXISTS p2p_settings_read ON public.p2p_settings;
CREATE POLICY p2p_settings_read ON public.p2p_settings FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
REVOKE SELECT ON public.p2p_settings FROM anon;
DROP POLICY IF EXISTS referral_settings_read ON public.referral_settings;
CREATE POLICY referral_settings_read ON public.referral_settings FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);