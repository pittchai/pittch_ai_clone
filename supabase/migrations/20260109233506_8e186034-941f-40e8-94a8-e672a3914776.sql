-- Enable REPLICA IDENTITY FULL for complete row data on updates/deletes
ALTER TABLE public.profiles REPLICA IDENTITY FULL;

-- Create the trigger function to sync profiles to Loops
CREATE OR REPLACE FUNCTION public.sync_profile_to_loops()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  payload jsonb;
  first_name text;
  last_name text;
  name_parts text[];
BEGIN
  -- Build payload based on operation type
  IF TG_OP = 'DELETE' THEN
    payload := jsonb_build_object(
      'type', 'DELETE',
      'table', 'profiles',
      'old_record', jsonb_build_object(
        'id', OLD.id,
        'email', OLD.email
      )
    );
  ELSE
    -- Parse full_name into first/last name
    IF NEW.full_name IS NOT NULL AND NEW.full_name != '' THEN
      name_parts := regexp_split_to_array(trim(NEW.full_name), '\s+');
      first_name := name_parts[1];
      last_name := array_to_string(name_parts[2:], ' ');
    ELSE
      first_name := '';
      last_name := '';
    END IF;

    payload := jsonb_build_object(
      'type', TG_OP,
      'table', 'profiles',
      'record', jsonb_build_object(
        'id', NEW.id,
        'email', NEW.email,
        'raw_user_meta_data', jsonb_build_object(
          'first_name', first_name,
          'last_name', last_name,
          'full_name', NEW.full_name
        )
      )
    );
  END IF;

  -- Make async HTTP call to edge function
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

-- Drop existing trigger if any
DROP TRIGGER IF EXISTS on_profile_change_sync_loops ON public.profiles;

-- Create trigger for INSERT, UPDATE, DELETE on profiles
CREATE TRIGGER on_profile_change_sync_loops
  AFTER INSERT OR UPDATE OR DELETE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION sync_profile_to_loops();