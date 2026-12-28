CREATE OR REPLACE FUNCTION public.pin_created_at_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.created_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.pin_created_and_updated_at_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.created_at := now();
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.pin_created_at_on_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pin_created_and_updated_at_on_insert() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS pin_product_reviews_created_at ON public.product_reviews;
CREATE TRIGGER pin_product_reviews_created_at
  BEFORE INSERT ON public.product_reviews
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at_on_insert();

DROP TRIGGER IF EXISTS pin_corporate_quote_requests_timestamps ON public.corporate_quote_requests;
CREATE TRIGGER pin_corporate_quote_requests_timestamps
  BEFORE INSERT ON public.corporate_quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_and_updated_at_on_insert();