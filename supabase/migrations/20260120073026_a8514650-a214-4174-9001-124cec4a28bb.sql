-- Add benefits column to creator_portfolios table with default values
ALTER TABLE public.creator_portfolios 
ADD COLUMN benefits TEXT[] DEFAULT ARRAY[
  'Relatable, conversion-focused content',
  'Fast turnaround times', 
  'Clear communication',
  'Content optimized for ads and organic'
];