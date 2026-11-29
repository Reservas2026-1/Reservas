-- ==============================================================================
-- Migración: Agregar valor 'congelada' al enum public.estado_tiquetera
-- ==============================================================================
ALTER TYPE public.estado_tiquetera ADD VALUE IF NOT EXISTS 'congelada';
