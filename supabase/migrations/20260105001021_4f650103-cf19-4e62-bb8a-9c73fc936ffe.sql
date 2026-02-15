-- Fix the sync_user_to_loops function to use correct pg_net syntax
CREATE OR REPLACE FUNCTION public.sync_user_to_loops()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  payload jsonb;
BEGIN
  -- Build payload based on operation type
  IF TG_OP = 'DELETE' THEN
    payload := jsonb_build_object(
      'type', 'DELETE',
      'table', TG_TABLE_NAME,
      'old_record', jsonb_build_object(
        'id', OLD.id,
        'email', OLD.email
      )
    );
  ELSIF TG_OP = 'INSERT' THEN
    payload := jsonb_build_object(
      'type', 'INSERT',
      'table', TG_TABLE_NAME,
      'record', jsonb_build_object(
        'id', NEW.id,
        'email', NEW.email,
        'raw_user_meta_data', NEW.raw_user_meta_data
      )
    );
  ELSE
    payload := jsonb_build_object(
      'type', 'UPDATE',
      'table', TG_TABLE_NAME,
      'record', jsonb_build_object(
        'id', NEW.id,
        'email', NEW.email,
        'raw_user_meta_data', NEW.raw_user_meta_data
      ),
      'old_record', jsonb_build_object(
        'id', OLD.id,
        'email', OLD.email
      )
    );
  END IF;

  -- Make async HTTP call using correct net.http_post syntax
  PERFORM net.http_post(
    url := 'https://suvocdrkeydwzuzznwlr.supabase.co/functions/v1/sync-to-loops',
    body := payload,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN1dm9jZHJrZXlkd3p1enpud2xyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ2NTIyNjUsImV4cCI6MjA4MDIyODI2NX0.h3Z8ceUvxB1IpRH9qfaSM28Zbqu4BabmcMxw22M_xXw'
    )
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$;