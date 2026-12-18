CREATE OR REPLACE FUNCTION public.credit_pending_transaction(p_transaction_id uuid, p_event_id text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t public.transactions%ROWTYPE;
BEGIN
 SELECT * INTO t FROM public.transactions WHERE id=p_transaction_id FOR UPDATE;
 IF NOT FOUND OR t.status <> 'pending' OR t.is_test OR COALESCE((t.metadata->>'test_mode')::boolean,false) OR COALESCE(t.metadata->>'gateway','') IN ('paynow','pagar','venduspay') THEN RETURN false; END IF;
 UPDATE public.transactions SET status='paid',metadata=COALESCE(metadata,'{}'::jsonb)||jsonb_build_object('gateway_event_id',p_event_id) WHERE id=t.id;
 UPDATE public.profiles SET balance_mzn=COALESCE(balance_mzn,0)+t.net_mzn WHERE id=t.user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Utilizador não encontrado'; END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.credit_pending_transaction(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.credit_pending_transaction(uuid,text) TO service_role;
CREATE OR REPLACE FUNCTION public.approve_withdrawal(p_withdrawal_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE w public.withdrawals%ROWTYPE; bal numeric; new_bal numeric;
BEGIN
 SELECT * INTO w FROM public.withdrawals WHERE id=p_withdrawal_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Saque não encontrado'; END IF;
 IF w.status <> 'pending' THEN RAISE EXCEPTION 'Saque já foi processado'; END IF;
 SELECT balance_mzn INTO bal FROM public.profiles WHERE id=w.user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Utilizador não encontrado'; END IF;
 IF bal+0.999 < w.amount_mzn THEN
  UPDATE public.withdrawals SET status='rejected' WHERE id=w.id;
  RETURN jsonb_build_object('ok',false,'reason','insufficient','balance',bal);
 END IF;
 UPDATE public.profiles SET balance_mzn=GREATEST(0,balance_mzn-w.amount_mzn) WHERE id=w.user_id RETURNING balance_mzn INTO new_bal;
 UPDATE public.withdrawals SET status='paid' WHERE id=w.id;
 RETURN jsonb_build_object('ok',true,'balance',new_bal);
END $$;
REVOKE ALL ON FUNCTION public.approve_withdrawal(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.approve_withdrawal(uuid) TO service_role;