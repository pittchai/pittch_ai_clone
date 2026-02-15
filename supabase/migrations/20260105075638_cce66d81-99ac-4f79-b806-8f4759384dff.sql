-- Recreate the trigger on auth.users to sync with Loops
-- First drop if exists, then create fresh

DROP TRIGGER IF EXISTS on_auth_user_sync_loops ON auth.users;

CREATE TRIGGER on_auth_user_sync_loops
  AFTER INSERT OR UPDATE OR DELETE ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_user_to_loops();