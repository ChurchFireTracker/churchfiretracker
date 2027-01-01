-- Hide article preview rows whose image URL looks like a generic site image.
-- Not applied automatically. Review, then run this script yourself.
-- Pattern matches logo, fallback, default, placeholder, metatag, og-image,
-- and /theme/images/ (case-insensitive).

update public.church_images
set status = 'hidden',
    checked_at = now()
where kind = 'article_preview'
  and status = 'active'
  and image_url ~* 'logo|fallback|default|placeholder|metatag|og-image|/theme/images/';
