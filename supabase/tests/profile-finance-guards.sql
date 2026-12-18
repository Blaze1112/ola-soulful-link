-- Regression checks run in a subtransaction; every fixture change is rolled back.
DO $$
DECLARE
  uid uuid;
  field_name text;
  expression text;
  inserted_status text;
  assertions integer := 0;
BEGIN
  SELECT id INTO uid FROM public.profiles ORDER BY id LIMIT 1;
  IF uid IS NULL THEN RAISE EXCEPTION 'A profile is required for these regression checks'; END IF;
  BEGIN
    PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
    PERFORM set_config('request.jwt.claim.role', 'service_role', true);
    UPDATE public.profiles SET balance_mzn = 1200 WHERE id = uid;
    UPDATE public.withdrawals SET status = 'rejected' WHERE user_id = uid AND status = 'pending';
    PERFORM set_config('request.jwt.claims', json_build_object('role','authenticated','sub',uid)::text, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
    FOREACH field_name IN ARRAY ARRAY['balance_mzn','is_merchant','api_key','api_key_active','merchant_fee_percent','merchant_fee_fixed','id'] LOOP
      expression := CASE field_name
        WHEN 'balance_mzn' THEN 'balance_mzn + 1'
        WHEN 'is_merchant' THEN 'NOT is_merchant'
        WHEN 'api_key' THEN 'api_key || ''_regression'''
        WHEN 'api_key_active' THEN 'NOT api_key_active'
        WHEN 'merchant_fee_percent' THEN 'merchant_fee_percent + 1'
        WHEN 'merchant_fee_fixed' THEN 'merchant_fee_fixed + 1'
        ELSE 'gen_random_uuid()' END;
      BEGIN
        EXECUTE format('UPDATE public.profiles SET %I = %s WHERE id = $1', field_name, expression) USING uid;
        RAISE EXCEPTION 'Protected update succeeded: %', field_name;
      EXCEPTION WHEN insufficient_privilege THEN assertions := assertions + 1;
      END;
    END LOOP;
    UPDATE public.profiles SET full_name = 'Regression only', payout_mpesa_phone = '841234567', payout_emola_phone = '861234567' WHERE id = uid;
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=uid AND full_name='Regression only' AND payout_mpesa_phone='841234567' AND payout_emola_phone='861234567') THEN
      RAISE EXCEPTION 'Editable profile fields were not saved';
    END IF;
    assertions := assertions + 1;
    BEGIN
      INSERT INTO public.withdrawals(user_id,amount_mzn,method,destination,status) VALUES(uid,599,'mpesa','841234567','paid');
      RAISE EXCEPTION 'Withdrawal below 600 MT succeeded';
    EXCEPTION WHEN insufficient_privilege THEN assertions := assertions + 1;
    END;
    BEGIN
      INSERT INTO public.withdrawals(user_id,amount_mzn,method,destination,status) VALUES(uid,1201,'mpesa','841234567','paid');
      RAISE EXCEPTION 'Over-balance withdrawal succeeded';
    EXCEPTION WHEN insufficient_privilege THEN assertions := assertions + 1;
    END;
    INSERT INTO public.withdrawals(user_id,amount_mzn,method,destination,status) VALUES(uid,600,'mpesa','841234567','paid') RETURNING status INTO inserted_status;
    IF inserted_status <> 'pending' THEN RAISE EXCEPTION 'Client-controlled paid status was accepted'; END IF;
    assertions := assertions + 1;
    BEGIN
      INSERT INTO public.withdrawals(user_id,amount_mzn,method,destination) VALUES(uid,601,'emola','861234567');
      RAISE EXCEPTION 'Pending withdrawals exceeded balance';
    EXCEPTION WHEN insufficient_privilege THEN assertions := assertions + 1;
    END;
    INSERT INTO public.withdrawals(user_id,amount_mzn,method,destination) VALUES(uid,600,'emola','861234567');
    assertions := assertions + 1;
    PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
    PERFORM set_config('request.jwt.claim.role', 'service_role', true);
    UPDATE public.profiles SET balance_mzn = balance_mzn + 1 WHERE id = uid;
    UPDATE public.withdrawals SET status = 'paid' WHERE user_id = uid AND status='pending';
    assertions := assertions + 1;
    IF assertions <> 14 THEN RAISE EXCEPTION 'Expected 14 assertions, got %', assertions; END IF;
    RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='14 financial guard checks passed; rollback fixtures';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN
    RAISE NOTICE '14 financial guard checks passed; all fixture changes rolled back';
  END;
END $$;