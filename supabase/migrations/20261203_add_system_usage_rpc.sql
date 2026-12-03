-- ====================================================================
-- MIGRAÇÃO: Função RPC para consulta de uso do plano gratuito Supabase
-- Projeto: IT Trust Solutions
-- Execute uma vez no SQL Editor do Supabase para habilitar o cálculo
-- exato em MB do Banco de Dados e Storage no relatório diário.
-- ====================================================================

CREATE OR REPLACE FUNCTION public.get_system_usage()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
  v_db_size_bytes bigint;
  v_storage_size_bytes bigint;
  v_storage_files_count bigint;
BEGIN
  SELECT pg_database_size(current_database()) INTO v_db_size_bytes;

  SELECT
    COALESCE(SUM(COALESCE((metadata->>'size')::bigint, 0)), 0),
    COUNT(*)
  INTO v_storage_size_bytes, v_storage_files_count
  FROM storage.objects;

  RETURN jsonb_build_object(
    'db_size_bytes', COALESCE(v_db_size_bytes, 0),
    'storage_size_bytes', COALESCE(v_storage_size_bytes, 0),
    'storage_files_count', COALESCE(v_storage_files_count, 0),
    'checked_at', NOW()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_system_usage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_system_usage() TO anon, authenticated, service_role;
