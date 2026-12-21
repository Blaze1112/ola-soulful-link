ALTER TABLE public.meta_checkout_consents ADD COLUMN first_accepted_at timestamptz;
ALTER TABLE public.meta_checkout_consents ADD COLUMN revoked_at timestamptz;
ALTER POLICY meta_events_owner_read ON public.meta_conversion_events USING ((select auth.uid())=user_id);