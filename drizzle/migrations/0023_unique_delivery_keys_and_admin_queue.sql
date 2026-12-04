ALTER TABLE public.product_contents ADD COLUMN order_key uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX product_contents_order_key_key ON public.product_contents(order_key);
ALTER TABLE public.product_mail ADD COLUMN order_key uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX product_mail_order_key_key ON public.product_mail(order_key);
ALTER TABLE public.product_mail ADD COLUMN delivery_status text NOT NULL DEFAULT 'delivered';
ALTER TABLE public.product_mail ADD COLUMN confirmed_at timestamptz;
ALTER TABLE public.product_mail ADD COLUMN confirmed_by uuid;
CREATE SEQUENCE public.manual_product_order_seq AS bigint INCREMENT BY -1 START WITH -1 MINVALUE -9223372036854775807 MAXVALUE -1;
DO $$ DECLARE definition text; BEGIN
  SELECT pg_get_functiondef('public.buy_product_vb(uuid,text,integer,text)'::regprocedure) INTO definition;
  definition := replace(definition, 'ELSE 0 END', 'ELSE nextval(''public.manual_product_order_seq'') END');
  definition := replace(definition, 'option_index, buyer_question, buyer_answer)', 'option_index, buyer_question, buyer_answer, delivery_status)');
  definition := replace(definition, 'p.buyer_question END, ans);', 'p.buyer_question END, ans, CASE WHEN has_c THEN ''delivered'' ELSE ''pending'' END) ON CONFLICT (order_key) DO UPDATE SET content_text = EXCLUDED.content_text, content_link = EXCLUDED.content_link, media_url = EXCLUDED.media_url WHERE product_mail.user_id = EXCLUDED.user_id AND product_mail.product_id IS NOT DISTINCT FROM EXCLUDED.product_id;');
  EXECUTE definition;
END $$;
UPDATE public.product_mail SET delivery_status = 'pending' WHERE content_order = 0 AND buyer_answer IS NOT NULL;
CREATE OR REPLACE FUNCTION public.admin_save_product_content(_order_key uuid, _product_id uuid, _text text, _link text DEFAULT NULL, _media text DEFAULT NULL, _option integer DEFAULT NULL)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result bigint;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Acesso reservado ao ADM'; END IF;
 IF _order_key IS NULL THEN RAISE EXCEPTION 'Chave de conteúdo obrigatória'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_order_key::text, 0));
 IF EXISTS (SELECT 1 FROM public.product_contents WHERE order_key = _order_key AND (product_id <> _product_id OR delivered_at IS NOT NULL)) THEN RAISE EXCEPTION 'Conteúdo já entregue ou pertencente a outro produto'; END IF;
 INSERT INTO public.product_contents(order_key,product_id,content_text,content_link,media_url,option_index)
 VALUES(_order_key,_product_id,coalesce(_text,''),nullif(_link,''),nullif(_media,''),_option)
 ON CONFLICT (order_key) DO UPDATE SET content_text=EXCLUDED.content_text,content_link=EXCLUDED.content_link,media_url=EXCLUDED.media_url,option_index=EXCLUDED.option_index
 WHERE product_contents.product_id=EXCLUDED.product_id AND product_contents.delivered_at IS NULL
 RETURNING delivery_order INTO result;
 IF result IS NULL THEN RAISE EXCEPTION 'Conteúdo não pode ser alterado'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_save_product_content(uuid,uuid,text,text,text,integer) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.admin_save_product_content(uuid,uuid,text,text,text,integer) TO authenticated;
CREATE OR REPLACE FUNCTION public.admin_product_orders()
RETURNS TABLE(id uuid,user_id uuid,product_name text,paid_vb numeric,buyer_question text,buyer_answer text,content_text text,content_link text,media_url text,delivery_status text,created_at timestamptz,confirmed_at timestamptz,display_name text,user_code text,email text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso reservado ao ADM'; END IF;
 RETURN QUERY SELECT m.id,m.user_id,m.product_name,m.paid_vb,m.buyer_question,m.buyer_answer,m.content_text,m.content_link,m.media_url,m.delivery_status,m.created_at,m.confirmed_at,p.display_name,p.user_code,p.email FROM public.product_mail m LEFT JOIN public.profiles p ON p.user_id=m.user_id ORDER BY m.created_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.admin_product_orders() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.admin_product_orders() TO authenticated;
CREATE OR REPLACE FUNCTION public.admin_confirm_product_delivery(_id uuid,_text text,_link text DEFAULT NULL,_media text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.product_mail;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso reservado ao ADM'; END IF;
 SELECT * INTO m FROM public.product_mail WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;
 IF m.delivery_status <> 'pending' THEN RAISE EXCEPTION 'Pedido já entregue'; END IF;
 IF length(trim(coalesce(_text,'')))=0 AND coalesce(_link,'')='' AND coalesce(_media,'')='' THEN RAISE EXCEPTION 'Indique o resultado da entrega'; END IF;
 IF length(coalesce(_text,''))>4000 OR (_link IS NOT NULL AND _link<>'' AND (_link !~* '^https?://' OR length(_link)>2048)) OR (_media IS NOT NULL AND _media<>'' AND (_media !~* '^https?://' OR length(_media)>2048)) THEN RAISE EXCEPTION 'Conteúdo de entrega inválido'; END IF;
 UPDATE public.product_mail SET content_text=coalesce(trim(_text),''),content_link=nullif(_link,''),media_url=nullif(_media,''),delivery_status='delivered',confirmed_at=now(),confirmed_by=auth.uid() WHERE id=_id;
 INSERT INTO public.chat_messages(user_id,sender_id,from_admin,body) VALUES(m.user_id,auth.uid(),true,'Entrega confirmada · '||m.product_name||E'\nO resultado está disponível no Correio.');
 PERFORM public.notify_user(m.user_id,'Entrega confirmada',m.product_name,'/correio');
END $$;
REVOKE ALL ON FUNCTION public.admin_confirm_product_delivery(uuid,text,text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.admin_confirm_product_delivery(uuid,text,text,text) TO authenticated;