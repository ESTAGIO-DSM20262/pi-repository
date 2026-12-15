ALTER TABLE public.project_images ADD COLUMN IF NOT EXISTS thumb_url text;
ALTER TABLE public.project_images ADD COLUMN IF NOT EXISTS display_url text;
ALTER TABLE public.project_images ADD COLUMN IF NOT EXISTS width integer;
ALTER TABLE public.project_images ADD COLUMN IF NOT EXISTS height integer;

CREATE UNIQUE INDEX IF NOT EXISTS project_images_thumb_url_unique
  ON public.project_images (thumb_url);

CREATE UNIQUE INDEX IF NOT EXISTS project_images_display_url_unique
  ON public.project_images (display_url);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'project_images_width_check'
      AND conrelid = 'public.project_images'::regclass
  ) THEN
    ALTER TABLE public.project_images
      ADD CONSTRAINT project_images_width_check CHECK (width > 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'project_images_height_check'
      AND conrelid = 'public.project_images'::regclass
  ) THEN
    ALTER TABLE public.project_images
      ADD CONSTRAINT project_images_height_check CHECK (height > 0);
  END IF;
END $$;
