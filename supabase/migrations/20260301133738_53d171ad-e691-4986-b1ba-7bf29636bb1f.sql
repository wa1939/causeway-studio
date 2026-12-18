
CREATE OR REPLACE FUNCTION public.increment_popup_views()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.app_settings (setting_key, setting_value, description)
  VALUES ('popup_view_count', '1', 'عدد مشاهدات الإشعار المنبثق')
  ON CONFLICT (setting_key)
  DO UPDATE SET setting_value = (COALESCE(app_settings.setting_value, '0')::int + 1)::text,
               updated_at = now();
END;
$$;
