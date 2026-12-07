CREATE TABLE public.site_wallet_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  starts_at timestamptz NOT NULL UNIQUE,
  ends_at timestamptz NOT NULL,
  opened_by uuid,
  opening_reason text NOT NULL DEFAULT 'automatic',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT site_wallet_periods_dates CHECK (ends_at > starts_at),
  CONSTRAINT site_wallet_periods_reason CHECK (opening_reason IN ('automatic', 'manual'))
);
GRANT SELECT ON public.site_wallet_periods TO authenticated;
GRANT ALL ON public.site_wallet_periods TO service_role;
ALTER TABLE public.site_wallet_periods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view site wallet periods"
ON public.site_wallet_periods FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.site_wallet_current_period()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_start timestamptz;
  v_end timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(730291);

  SELECT id INTO v_id
  FROM public.site_wallet_periods
  WHERE now() >= starts_at AND now() < ends_at
  ORDER BY starts_at DESC
  LIMIT 1;
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;

  SELECT ends_at INTO v_start
  FROM public.site_wallet_periods
  ORDER BY starts_at DESC
  LIMIT 1;

  IF v_start IS NULL THEN
    SELECT coalesce(min(created_at), now()) INTO v_start
    FROM public.site_wallet_entries;
  END IF;

  WHILE v_start <= now() LOOP
    v_end := v_start + interval '30 days';
    INSERT INTO public.site_wallet_periods (starts_at, ends_at)
    VALUES (v_start, v_end)
    ON CONFLICT (starts_at) DO NOTHING
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      SELECT id INTO v_id FROM public.site_wallet_periods WHERE starts_at = v_start;
    END IF;
    IF now() < v_end THEN RETURN v_id; END IF;
    v_start := v_end;
  END LOOP;

  SELECT id INTO v_id
  FROM public.site_wallet_periods
  WHERE now() >= starts_at AND now() < ends_at
  ORDER BY starts_at DESC
  LIMIT 1;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.site_wallet_current_period() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_wallet_current_period() TO service_role;

CREATE OR REPLACE FUNCTION public.admin_site_wallet_report(_period_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_period public.site_wallet_periods%ROWTYPE;
  v_payments numeric;
  v_issued numeric;
  v_products_sold bigint;
  v_entries jsonb;
  v_products jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso reservado ao ADM' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_period FROM public.site_wallet_periods WHERE id = _period_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Período não encontrado'; END IF;

  SELECT
    coalesce(sum(amount) FILTER (WHERE kind = 'product_payment'), 0),
    coalesce(sum(amount) FILTER (WHERE kind = 'recharge_created'), 0)
  INTO v_payments, v_issued
  FROM public.site_wallet_entries
  WHERE created_at >= v_period.starts_at AND created_at < v_period.ends_at;

  SELECT count(*) INTO v_products_sold
  FROM public.product_mail
  WHERE created_at >= v_period.starts_at AND created_at < v_period.ends_at;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', entry.id,
    'kind', entry.kind,
    'amount', entry.amount,
    'description', entry.description,
    'created_at', entry.created_at
  ) ORDER BY entry.created_at DESC), '[]'::jsonb)
  INTO v_entries
  FROM (
    SELECT id, kind, amount, description, created_at
    FROM public.site_wallet_entries
    WHERE created_at >= v_period.starts_at AND created_at < v_period.ends_at
    ORDER BY created_at DESC
    LIMIT 200
  ) entry;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'product_name', sales.product_name,
    'quantity', sales.quantity,
    'paid_vb', sales.paid_vb
  ) ORDER BY sales.quantity DESC, sales.paid_vb DESC, sales.product_name), '[]'::jsonb)
  INTO v_products
  FROM (
    SELECT product_name, count(*) AS quantity, sum(paid_vb) AS paid_vb
    FROM public.product_mail
    WHERE created_at >= v_period.starts_at AND created_at < v_period.ends_at
    GROUP BY product_name
  ) sales;

  RETURN jsonb_build_object(
    'period_id', v_period.id,
    'period_start', v_period.starts_at,
    'period_end', v_period.ends_at,
    'opening_reason', v_period.opening_reason,
    'spent', v_payments,
    'issued', v_issued,
    'net', v_payments - v_issued,
    'products_sold', v_products_sold,
    'entries', v_entries,
    'products', v_products
  );
END;
$$;
REVOKE ALL ON FUNCTION public.admin_site_wallet_report(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_site_wallet_report(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_site_wallet_summary()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_period_id uuid;
  v_report jsonb;
  v_previous_id uuid;
  payments numeric;
  issued numeric;
  user_balance numeric;
  p2p_balance numeric;
  pending numeric;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso reservado ao ADM' USING ERRCODE = '42501';
  END IF;

  v_period_id := public.site_wallet_current_period();
  v_report := public.admin_site_wallet_report(v_period_id);

  SELECT
    coalesce(sum(amount) FILTER (WHERE kind = 'product_payment'), 0),
    coalesce(sum(amount) FILTER (WHERE kind = 'recharge_created'), 0)
  INTO payments, issued
  FROM public.site_wallet_entries;

  SELECT coalesce(sum(balance), 0) INTO user_balance FROM public.wallets;
  SELECT coalesce(sum(amount_vb - sold_vb), 0) INTO p2p_balance FROM public.p2p_offers WHERE status = 'active';
  SELECT coalesce(sum(amount), 0) INTO pending FROM public.recharge_codes WHERE funding_source = 'site_wallet' AND redeemed_by IS NULL;
  SELECT id INTO v_previous_id FROM public.site_wallet_periods
  WHERE starts_at < (v_report->>'period_start')::timestamptz
  ORDER BY starts_at DESC LIMIT 1;

  RETURN v_report || jsonb_build_object(
    'balance', payments - issued,
    'p2p', p2p_balance,
    'circulating', user_balance + p2p_balance,
    'pending_codes', pending,
    'previous_period_id', v_previous_id
  );
END;
$$;
REVOKE ALL ON FUNCTION public.admin_site_wallet_summary() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_site_wallet_summary() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_reset_site_wallet_period()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_id uuid;
  v_new_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso reservado ao ADM' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(730291);
  v_old_id := public.site_wallet_current_period();
  IF v_old_id IS NULL THEN RAISE EXCEPTION 'Não existe um período ativo'; END IF;

  UPDATE public.site_wallet_periods
  SET ends_at = now(), opening_reason = opening_reason
  WHERE id = v_old_id;

  INSERT INTO public.site_wallet_periods (starts_at, ends_at, opened_by, opening_reason)
  VALUES (now(), now() + interval '30 days', auth.uid(), 'manual')
  RETURNING id INTO v_new_id;

  RETURN v_new_id;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_reset_site_wallet_period() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_reset_site_wallet_period() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_user_history(_user_id uuid)
RETURNS TABLE(event_type text, description text, amount numeric, event_at timestamp with time zone)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso reservado ao administrador' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT 'Compra'::text, pm.product_name::text, -pm.paid_vb, pm.created_at
  FROM public.product_mail pm WHERE pm.user_id = _user_id
  UNION ALL
  SELECT 'Depósito'::text, 'Recarga resgatada'::text, rc.amount, rc.redeemed_at
  FROM public.recharge_codes rc WHERE rc.redeemed_by = _user_id AND rc.redeemed_at IS NOT NULL
  UNION ALL
  SELECT 'Envio vb$'::text, ('Enviado para ' || coalesce(rp.user_code, 'Conta removida'))::text, -vt.amount, vt.created_at
  FROM public.vb_transfers vt LEFT JOIN public.profiles rp ON rp.user_id = vt.recipient_user_id
  WHERE vt.sender_user_id = _user_id
  UNION ALL
  SELECT 'Recebimento vb$'::text, ('Recebido de ' || coalesce(sp.user_code, 'Conta removida'))::text, vt.amount, vt.created_at
  FROM public.vb_transfers vt LEFT JOIN public.profiles sp ON sp.user_id = vt.sender_user_id
  WHERE vt.recipient_user_id = _user_id
  UNION ALL
  SELECT 'Compra P2P'::text,
    ('Compra confirmada · ' || trim(to_char(po.total_mt, 'FM999999999990.00')) || ' MT pagos ao vendedor')::text,
    po.amount_vb,
    po.updated_at
  FROM public.p2p_orders po
  WHERE po.buyer_id = _user_id AND po.status = 'confirmed'
  ORDER BY 4 DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_user_history(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_user_history(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.vb_transfer_history()
RETURNS TABLE(
  transfer_id uuid,
  direction text,
  counterparty_name text,
  counterparty_code text,
  amount numeric,
  transfer_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sessão para ver o histórico' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT vt.id, 'sent'::text, rp.display_name, rp.user_code, vt.amount, vt.created_at
  FROM public.vb_transfers vt
  LEFT JOIN public.profiles rp ON rp.user_id = vt.recipient_user_id
  WHERE vt.sender_user_id = auth.uid()
  UNION ALL
  SELECT vt.id, 'received'::text, sp.display_name, sp.user_code, vt.amount, vt.created_at
  FROM public.vb_transfers vt
  LEFT JOIN public.profiles sp ON sp.user_id = vt.sender_user_id
  WHERE vt.recipient_user_id = auth.uid()
  ORDER BY 6 DESC
  LIMIT 100;
END;
$$;
REVOKE ALL ON FUNCTION public.vb_transfer_history() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.vb_transfer_history() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.send_vb_by_user_code(p_recipient_code text, p_amount numeric)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_sender uuid := auth.uid();
  v_recipient uuid;
  v_recipient_name text;
  v_sender_name text;
  v_code text;
  v_sender_balance numeric(18,2);
  v_recipient_balance numeric(18,2);
  v_transfer_id uuid;
  v_amount numeric(18,2);
BEGIN
  IF v_sender IS NULL THEN RAISE EXCEPTION 'Tens de iniciar sessão para enviar vb$.'; END IF;
  IF p_recipient_code IS NULL OR btrim(p_recipient_code) = '' THEN RAISE EXCEPTION 'Introduz o ID do usuário destinatário.'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount <> round(p_amount, 2) THEN
    RAISE EXCEPTION 'O montante deve ser maior que zero e ter no máximo 2 casas decimais.';
  END IF;
  v_amount := p_amount::numeric(18,2);

  SELECT p.user_id, p.display_name, p.user_code
  INTO v_recipient, v_recipient_name, v_code
  FROM public.profiles p
  WHERE lower(btrim(p.user_code)) = lower(btrim(p_recipient_code))
  LIMIT 1;

  IF v_recipient IS NULL THEN RAISE EXCEPTION 'Não foi encontrado um usuário com esse ID.'; END IF;
  IF v_recipient = v_sender THEN RAISE EXCEPTION 'Não podes enviar vb$ para ti próprio.'; END IF;

  PERFORM 1 FROM public.wallets w WHERE w.user_id IN (v_sender, v_recipient) ORDER BY w.user_id FOR UPDATE;

  SELECT balance INTO v_sender_balance FROM public.wallets WHERE user_id = v_sender;
  IF NOT FOUND THEN RAISE EXCEPTION 'A tua carteira vb$ não foi encontrada.'; END IF;
  SELECT balance INTO v_recipient_balance FROM public.wallets WHERE user_id = v_recipient;
  IF NOT FOUND THEN RAISE EXCEPTION 'O destinatário ainda não tem carteira vb$.'; END IF;
  IF v_sender_balance < v_amount THEN RAISE EXCEPTION 'Saldo vb$ insuficiente.'; END IF;

  UPDATE public.wallets SET balance = balance - v_amount, updated_at = now() WHERE user_id = v_sender;
  UPDATE public.wallets SET balance = balance + v_amount, updated_at = now() WHERE user_id = v_recipient;

  INSERT INTO public.vb_transfers(sender_user_id, recipient_user_id, amount)
  VALUES (v_sender, v_recipient, v_amount)
  RETURNING id INTO v_transfer_id;

  SELECT display_name INTO v_sender_name FROM public.profiles WHERE user_id = v_sender;
  PERFORM public.notify_user(
    v_recipient,
    'Recebeste vb$',
    coalesce(v_sender_name, 'Um utilizador') || ' enviou-te ' || trim(to_char(v_amount, 'FM999999999990.00')) || ' vb$.',
    '/perfil'
  );

  RETURN jsonb_build_object(
    'success', true,
    'transfer_id', v_transfer_id,
    'recipient_user_id', v_recipient,
    'recipient_code', v_code,
    'recipient_name', v_recipient_name,
    'amount', v_amount
  );
END;
$$;
REVOKE ALL ON FUNCTION public.send_vb_by_user_code(text, numeric) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.send_vb_by_user_code(text, numeric) TO authenticated, service_role;