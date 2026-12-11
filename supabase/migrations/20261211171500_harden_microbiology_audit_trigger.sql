-- ISO/IEC 17025: Usar SECURITY INVOKER en el trigger de inmutabilidad de auditoría
-- y revocar EXECUTE público para eliminar advertencias del advisor de seguridad.
CREATE OR REPLACE FUNCTION public.prevent_microbiology_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'ISO/IEC 17025: public.microbiology_audit_trail es estrictamente inmutable y no permite UPDATE ni DELETE.';
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_microbiology_audit_mutation() FROM PUBLIC, anon, authenticated;
