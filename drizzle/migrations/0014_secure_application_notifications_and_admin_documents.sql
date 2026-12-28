ALTER TABLE public.business_account_requests ADD COLUMN IF NOT EXISTS staff_notified_at timestamptz;
ALTER TABLE public.corporate_quote_requests ADD COLUMN IF NOT EXISTS request_pdf_path text;
ALTER TABLE public.product_enquiries ADD COLUMN IF NOT EXISTS request_pdf_path text;
ALTER TABLE public.paid_order_internal_pdf_log ADD COLUMN IF NOT EXISTS request_pdf_path text;
DROP POLICY IF EXISTS "Public quote submissions must be valid" ON public.corporate_quote_requests;
REVOKE INSERT ON public.corporate_quote_requests FROM anon, authenticated;
GRANT INSERT ON public.corporate_quote_requests TO service_role;