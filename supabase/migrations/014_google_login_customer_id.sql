-- When a Google Ads account is a child of a manager account (MCC), calls to the
-- Google Ads API must include the login-customer-id header with the MCC's customer ID.
-- This column stores that ID so sync jobs can pass the correct header.
ALTER TABLE public.ad_accounts
  ADD COLUMN login_customer_id varchar;
