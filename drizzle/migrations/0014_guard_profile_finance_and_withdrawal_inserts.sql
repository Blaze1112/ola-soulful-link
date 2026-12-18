CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF COALESCE(auth.role(), '') <> 'authenticated' THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.balance_mzn := 0;
    NEW.is_merchant := false;
    NEW.api_key_active := COALESCE(NEW.api_key_active, true);
    NEW.merchant_fee_percent := 8;
    NEW.merchant_fee_fixed := 0;
    RETURN NEW;
  END IF;
  IF NEW.balance_mzn IS DISTINCT FROM OLD.balance_mzn
     OR NEW.is_merchant IS DISTINCT FROM OLD.is_merchant
     OR NEW.api_key IS DISTINCT FROM OLD.api_key
     OR NEW.api_key_active IS DISTINCT FROM OLD.api_key_active
     OR NEW.merchant_fee_percent IS DISTINCT FROM OLD.merchant_fee_percent
     OR NEW.merchant_fee_fixed IS DISTINCT FROM OLD.merchant_fee_fixed
     OR NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Campo protegido: não pode ser alterado pelo cliente' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.guard_profile_sensitive_columns() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS t_profiles_guard ON public.profiles;
CREATE TRIGGER t_profiles_guard BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_columns();

CREATE OR REPLACE FUNCTION public.guard_withdrawal_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  available_balance numeric;
  pending_amount numeric;
BEGIN
  IF COALESCE(auth.role(), '') <> 'authenticated' THEN RETURN NEW; END IF;
  NEW.status := 'pending';
  SELECT balance_mzn INTO available_balance FROM public.profiles WHERE id = NEW.user_id FOR UPDATE;
  IF NOT FOUND OR NEW.amount_mzn IS NULL OR NEW.amount_mzn < 600 OR NEW.amount_mzn > available_balance THEN
    RAISE EXCEPTION 'Saque inválido: mínimo 600 MT e saldo disponível obrigatório' USING ERRCODE = '42501';
  END IF;
  SELECT COALESCE(sum(amount_mzn), 0) INTO pending_amount FROM public.withdrawals WHERE user_id = NEW.user_id AND status = 'pending';
  IF pending_amount + NEW.amount_mzn > available_balance THEN
    RAISE EXCEPTION 'Saldo insuficiente considerando os saques pendentes' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.guard_withdrawal_insert() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS t_withdrawals_guard ON public.withdrawals;
CREATE TRIGGER t_withdrawals_guard BEFORE INSERT ON public.withdrawals
  FOR EACH ROW EXECUTE FUNCTION public.guard_withdrawal_insert();