CREATE TABLE IF NOT EXISTS public.project_images (
  id text PRIMARY KEY,
  project_id text NOT NULL,
  url text NOT NULL,
  title text NOT NULL DEFAULT '',
  orientation text NOT NULL,
  position integer NOT NULL,
  created_at timestamp without time zone NOT NULL DEFAULT now(),
  CONSTRAINT project_images_project_id_fkey FOREIGN KEY (project_id)
    REFERENCES public.projects(id) ON DELETE CASCADE,
  CONSTRAINT project_images_orientation_check
    CHECK (orientation IN ('horizontal', 'vertical')),
  CONSTRAINT project_images_position_check CHECK (position >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS project_images_url_unique
  ON public.project_images (url);

CREATE INDEX IF NOT EXISTS project_images_project_position_idx
  ON public.project_images (project_id, position);

INSERT INTO public.project_images (id, project_id, url, title, orientation, position)
SELECT
  gen_random_uuid()::text,
  p.id,
  image.value ->> 'url',
  COALESCE(image.value ->> 'title', ''),
  image.value ->> 'orientation',
  (image.ordinality - 1)::integer
FROM public.projects p
CROSS JOIN LATERAL jsonb_array_elements(p.public_details -> 'images')
  WITH ORDINALITY AS image(value, ordinality)
WHERE jsonb_typeof(p.public_details -> 'images') = 'array'
  AND COALESCE(image.value ->> 'url', '') <> ''
  AND image.value ->> 'orientation' IN ('horizontal', 'vertical')
ON CONFLICT (url) DO NOTHING;

UPDATE public.projects
SET public_details = public_details - 'images'
WHERE public_details ? 'images';
