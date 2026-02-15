-- Enable pg_net extension for HTTP calls from triggers
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Create a function to sync user changes to Loops via edge function
CREATE OR REPLACE FUNCTION public.sync_user_to_loops()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  edge_function_url text;
  payload jsonb;
BEGIN
  -- Get the edge function URL from environment
  edge_function_url := current_setting('app.settings.supabase_url', true) || '/functions/v1/sync-to-loops';
  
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

  -- Make async HTTP call to edge function using pg_net
  PERFORM extensions.http_post(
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

-- Create trigger on auth.users table
DROP TRIGGER IF EXISTS on_auth_user_sync_to_loops ON auth.users;

CREATE TRIGGER on_auth_user_sync_to_loops
  AFTER INSERT OR UPDATE OR DELETE ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_user_to_loops();