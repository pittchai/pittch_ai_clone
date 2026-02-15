-- Add header image and additional image columns to creator_portfolios
ALTER TABLE creator_portfolios
ADD COLUMN IF NOT EXISTS header_image_url text,
ADD COLUMN IF NOT EXISTS secondary_image_url text,
ADD COLUMN IF NOT EXISTS about_image_url text;