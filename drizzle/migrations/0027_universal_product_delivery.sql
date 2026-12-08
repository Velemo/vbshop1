ALTER TABLE public.products ADD COLUMN delivery_mode text NOT NULL DEFAULT 'individual' CHECK (delivery_mode IN ('individual','universal'));
ALTER TABLE public.product_contents ADD COLUMN is_universal boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX product_contents_universal_option_idx ON public.product_contents(product_id, (coalesce(option_index,-1))) WHERE is_universal;
ALTER TABLE public.product_contents ADD CONSTRAINT universal_content_not_delivered CHECK (NOT is_universal OR (delivered_at IS NULL AND delivered_to IS NULL));
CREATE OR REPLACE FUNCTION public.admin_save_universal_content(_order_key uuid, _product_id uuid, _text text, _link text DEFAULT NULL, _media text DEFAULT NULL, _option integer DEFAULT NULL)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result bigint; p public.products;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso reservado ao ADM'; END IF;
 SELECT * INTO p FROM public.products WHERE id=_product_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Produto inválido'; END IF;
 IF _order_key IS NULL OR coalesce(trim(_text),'')='' AND coalesce(trim(_link),'')='' AND coalesce(trim(_media),'')='' THEN RAISE EXCEPTION 'Conteúdo obrigatório'; END IF;
 IF _link IS NOT NULL AND _link !~* '^https?://' THEN RAISE EXCEPTION 'Link inválido'; END IF;
 IF p.options_enabled THEN
  IF _option IS NULL OR _option<0 OR _option>=jsonb_array_length(p.gallery) THEN RAISE EXCEPTION 'Opção inválida'; END IF;
 ELSIF _option IS NOT NULL THEN RAISE EXCEPTION 'Produto sem opções'; END IF;
 IF EXISTS(SELECT 1 FROM public.product_contents WHERE order_key=_order_key AND (product_id<>_product_id OR NOT is_universal)) THEN RAISE EXCEPTION 'Conteúdo pertencente a outra entrega'; END IF;
 INSERT INTO public.product_contents(order_key,product_id,content_text,content_link,media_url,option_index,is_universal)
 VALUES(_order_key,_product_id,coalesce(_text,''),nullif(_link,''),nullif(_media,''),_option,true)
 ON CONFLICT (product_id,(coalesce(option_index,-1))) WHERE is_universal DO UPDATE SET content_text=EXCLUDED.content_text,content_link=EXCLUDED.content_link,media_url=EXCLUDED.media_url
 RETURNING delivery_order INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_save_universal_content(uuid,uuid,text,text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_save_universal_content(uuid,uuid,text,text,text,integer) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.buy_product_vb(_product_id uuid, _code text DEFAULT NULL, _option integer DEFAULT NULL, _answer text DEFAULT NULL)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.products; w public.wallets; c public.product_contents; d public.discount_codes; charge numeric(14,2); pct int := 0; base numeric; pname text; ans text; q boolean; has_c boolean := false; buyer_email text; adm_email text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta'; END IF;
 IF _product_id IS NULL THEN RAISE EXCEPTION 'Produto inválido'; END IF;
 SELECT * INTO p FROM public.products WHERE id=_product_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Produto indisponível'; END IF;
 IF p.maintenance THEN RAISE EXCEPTION 'Produto em manutenção'; END IF;
 q:=p.require_question AND coalesce(trim(p.buyer_question),'')<>'';
 ans:=nullif(trim(coalesce(_answer,'')),'');
 IF q THEN
  IF ans IS NULL THEN RAISE EXCEPTION 'Responda à pergunta antes de pagar'; END IF;
  IF length(ans)>1000 THEN RAISE EXCEPTION 'Resposta demasiado longa'; END IF;
 ELSE ans:=NULL; END IF;
 IF p.options_enabled THEN
  IF _option IS NULL OR _option<0 OR _option>=jsonb_array_length(p.option_prices) OR _option>=jsonb_array_length(p.gallery) THEN RAISE EXCEPTION 'Escolha uma opção'; END IF;
  base:=nullif(p.option_prices->>_option,'')::numeric;
  IF base IS NULL OR base<0 THEN RAISE EXCEPTION 'Opção sem preço'; END IF;
 ELSE
  IF p.stock<1 THEN RAISE EXCEPTION 'Produto esgotado'; END IF;
  base:=CASE WHEN p.promo_price IS NOT NULL AND p.promo_ends_at>now() THEN p.promo_price ELSE p.price END;
 END IF;
 IF p.delivery_mode='universal' AND p.stock<1 THEN RAISE EXCEPTION 'Produto esgotado'; END IF;
 IF _code IS NOT NULL AND trim(_code)<>'' THEN
  IF NOT p.allow_discount THEN RAISE EXCEPTION 'Este produto não aceita código de desconto'; END IF;
  SELECT * INTO d FROM public.discount_codes WHERE code=upper(trim(_code)) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Código inválido'; END IF;
  IF d.used_by IS NOT NULL THEN RAISE EXCEPTION 'Código já usado'; END IF;
  IF d.expires_at IS NOT NULL AND d.expires_at<now() THEN RAISE EXCEPTION 'Código expirado'; END IF;
  pct:=d.percent;
 END IF;
 SELECT * INTO c FROM public.product_contents WHERE product_id=_product_id
  AND option_index IS NOT DISTINCT FROM (CASE WHEN p.options_enabled THEN _option ELSE NULL END)
  AND delivered_at IS NULL AND is_universal=(p.delivery_mode='universal')
  ORDER BY delivery_order LIMIT 1 FOR UPDATE SKIP LOCKED;
 has_c:=FOUND;
 IF NOT has_c AND (p.delivery_mode='universal' OR p.options_enabled OR NOT q) THEN
  IF p.delivery_mode='universal' THEN RAISE EXCEPTION 'Entrega universal ainda não configurada'; END IF;
  IF p.options_enabled THEN RAISE EXCEPTION 'Esta opção está esgotada'; END IF;
  RAISE EXCEPTION 'Conteúdos esgotados. O administrador deve adicionar mais conteúdos.';
 END IF;
 charge:=round((base/85*(100-pct)/100)::numeric,2);
 IF p.vip_discount AND public.is_vip(auth.uid()) THEN charge:=round(charge*0.7,2); END IF;
 SELECT * INTO w FROM public.wallets WHERE user_id=auth.uid() FOR UPDATE;
 IF charge>0 AND (NOT FOUND OR w.balance<charge) THEN RAISE EXCEPTION 'Saldo vb$ insuficiente'; END IF;
 IF charge>0 THEN UPDATE public.wallets SET balance=balance-charge,updated_at=now() WHERE user_id=auth.uid(); END IF;
 IF pct>0 THEN UPDATE public.discount_codes SET used_by=auth.uid(),used_at=now() WHERE id=d.id; END IF;
 IF NOT p.options_enabled OR p.delivery_mode='universal' THEN UPDATE public.products SET stock=stock-1 WHERE id=_product_id; END IF;
 IF has_c AND NOT c.is_universal THEN UPDATE public.product_contents SET delivered_to=auth.uid(),delivered_at=now() WHERE delivery_order=c.delivery_order; END IF;
 pname:=CASE WHEN p.options_enabled THEN p.name||' · '||coalesce(nullif(trim(p.option_names->>_option),''),'Opção '||(_option+1)) ELSE p.name END;
 INSERT INTO public.product_mail(user_id,product_id,content_order,product_name,paid_vb,content_text,content_link,media_url,option_index,buyer_question,buyer_answer,delivery_status)
 VALUES(auth.uid(),p.id,CASE WHEN has_c AND NOT c.is_universal THEN c.delivery_order ELSE nextval('public.manual_product_order_seq') END,pname,charge,
  CASE WHEN has_c THEN c.content_text ELSE 'Pedido recebido. O ADM vai tratar da sua compra em Pedidos.' END,
  CASE WHEN has_c THEN c.content_link END,CASE WHEN has_c THEN c.media_url END,CASE WHEN p.options_enabled THEN _option END,
  CASE WHEN q THEN p.buyer_question END,ans,CASE WHEN has_c THEN 'delivered' ELSE 'pending' END);
 IF q THEN
  SELECT email INTO buyer_email FROM auth.users WHERE id=auth.uid();
  SELECT u.email INTO adm_email FROM public.user_roles r JOIN auth.users u ON u.id=r.user_id WHERE r.role='admin' ORDER BY u.created_at LIMIT 1;
  INSERT INTO public.chat_messages(user_id,sender_id,from_admin,body) VALUES(auth.uid(),auth.uid(),false,
   'Nova compra · '||pname||' ('||charge||' vb$)'||E'\nPara ADM: '||coalesce(adm_email,'-')||E'\nCliente: '||coalesce(buyer_email,'-')||E'\nPergunta: '||p.buyer_question||E'\nResposta: '||ans);
 END IF;
 RETURN charge;
END $$;
CREATE OR REPLACE FUNCTION public.product_option_stock(_product_id uuid)
RETURNS TABLE(option_index integer,available bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT pc.option_index,CASE WHEN p.delivery_mode='universal' THEN greatest(p.stock,0)::bigint ELSE count(*) END
 FROM public.product_contents pc JOIN public.products p ON p.id=pc.product_id
 WHERE pc.product_id=_product_id AND pc.delivered_at IS NULL AND pc.option_index IS NOT NULL AND pc.is_universal=(p.delivery_mode='universal')
 GROUP BY pc.option_index,p.delivery_mode,p.stock
$$;