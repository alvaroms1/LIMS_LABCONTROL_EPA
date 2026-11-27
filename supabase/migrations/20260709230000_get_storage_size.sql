-- Drop the function if it exists to allow re-creation
DROP FUNCTION IF EXISTS get_storage_size(text);

-- Create a function to calculate the size of a specific bucket
CREATE OR REPLACE FUNCTION get_storage_size(bucket_name text)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  total_size bigint;
BEGIN
  SELECT COALESCE(SUM(COALESCE((metadata->>'size')::bigint, 0)), 0)
  INTO total_size
  FROM storage.objects
  WHERE bucket_id = bucket_name;
  
  RETURN total_size;
END;
$$;
