ALTER TABLE public.products ADD COLUMN option_names jsonb NOT NULL DEFAULT '[]'::jsonb;
-- Preserve historical option indexes: the former cover-option becomes the first gallery option.
UPDATE public.products SET gallery = jsonb_build_array(image_url) || gallery WHERE options_enabled AND image_url IS NOT NULL AND image_url <> '';
DO $migration$
DECLARE body text;
BEGIN
  body := pg_get_functiondef('public.buy_product_vb(uuid,text,integer,text)'::regprocedure);
  IF strpos(body, 'IF NOT has_c AND NOT q THEN') = 0 THEN RAISE EXCEPTION 'Unexpected purchase function'; END IF;
  body := replace(body, 'IF NOT FOUND THEN RAISE EXCEPTION ''Produto indisponível''; END IF;', 'IF NOT FOUND THEN RAISE EXCEPTION ''Produto indisponível''; END IF; IF p.maintenance THEN RAISE EXCEPTION ''Produto em manutenção''; END IF;');
  body := replace(body, '_option >= jsonb_array_length(p.option_prices)', '_option >= jsonb_array_length(p.option_prices) OR _option >= jsonb_array_length(p.gallery)');
  body := replace(body, 'IF NOT has_c AND NOT q THEN', 'IF NOT has_c AND (p.options_enabled OR NOT q) THEN');
  body := replace(body, 'p.name || '' · Opção '' || (_option + 1)', 'p.name || '' · '' || coalesce(nullif(trim(p.option_names->>_option), ''''), ''Opção '' || (_option + 1))');
  EXECUTE body;
END $migration$;