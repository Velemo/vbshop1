ALTER TABLE public.products ADD COLUMN IF NOT EXISTS featured_rank smallint CHECK (featured_rank BETWEEN 1 AND 3);
CREATE UNIQUE INDEX IF NOT EXISTS products_featured_rank_uq ON public.products(featured_rank) WHERE featured_rank IS NOT NULL;

GRANT DELETE ON public.product_mail TO authenticated;
GRANT DELETE ON public.prize_mail TO authenticated;
CREATE POLICY "Owners delete own product mail" ON public.product_mail FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Owners delete own prize mail" ON public.prize_mail FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.purge_old_delivered_contents() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  DELETE FROM public.product_contents WHERE delivered_at IS NOT NULL AND delivered_at < now() - interval '60 days';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.purge_old_delivered_contents() FROM public, anon, authenticated;

SELECT cron.schedule('purge-old-delivered-contents', '0 3 * * *', 'SELECT public.purge_old_delivered_contents()');