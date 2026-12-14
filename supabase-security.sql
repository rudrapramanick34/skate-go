-- ==========================================================================
-- Skate Go: lock the database to the store owner
--
-- Why: the older policies treat every signed-in user as an admin, and anyone can
-- create an account with the public key. That lets a stranger read all customer
-- orders and change products.
--
-- How to run: Supabase dashboard > SQL Editor > New query. Paste this whole file,
-- change YOUR-ADMIN-EMAIL below to the email you sign in to the admin panel with,
-- then press Run. Safe to run again. It only adds limits, it deletes no data.
-- ==========================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.admins (user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE);
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;  -- no policies: nobody can read or edit it from the website

INSERT INTO public.admins (user_id)
SELECT id FROM auth.users WHERE lower(email) = lower('YOUR-ADMIN-EMAIL')
ON CONFLICT DO NOTHING;

-- Stops the whole script if the email did not match, so you cannot lock yourself out
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.admins) THEN
    RAISE EXCEPTION 'No user found with that email. Put your admin login email in place of YOUR-ADMIN-EMAIL.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid()) $$;

-- A RESTRICTIVE policy is checked on top of all existing ones, whatever they are called
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['categories','products','orders','analytics','store_settings'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS sg_admins_only ON public.%I', t);
    EXECUTE format('CREATE POLICY sg_admins_only ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', t);
  END LOOP;
END $$;

-- Product photos and store assets: only admins add, change or delete files
DROP POLICY IF EXISTS sg_admins_upload ON storage.objects;
DROP POLICY IF EXISTS sg_admins_change ON storage.objects;
DROP POLICY IF EXISTS sg_admins_delete ON storage.objects;
CREATE POLICY sg_admins_upload ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY sg_admins_change ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.is_admin());
CREATE POLICY sg_admins_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING (public.is_admin());

-- A visitor's new order always starts unpaid
DROP POLICY IF EXISTS sg_new_orders_unpaid ON public.orders;
CREATE POLICY sg_new_orders_unpaid ON public.orders AS RESTRICTIVE FOR INSERT TO anon
  WITH CHECK (payment_status = 'Pending' AND order_status IN ('Pending', 'New'));

COMMIT;

-- Check who can sign in. Delete any account here that is not yours
-- (Authentication > Users in the dashboard).
SELECT u.email, u.created_at, (a.user_id IS NOT NULL) AS is_admin
FROM auth.users u LEFT JOIN public.admins a ON a.user_id = u.id
ORDER BY u.created_at;
