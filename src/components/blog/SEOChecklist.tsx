import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SEOChecklistProps {
  title: string;
  content: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  targetKeyword: string;
  featuredImageUrl: string;
  slug: string;
}

interface CheckItem {
  label: string;
  passed: boolean;
  warning?: boolean;
  tip: string;
}

const SEOChecklist = ({
  title,
  content,
  metaTitle,
  metaDescription,
  excerpt,
  targetKeyword,
  featuredImageUrl,
  slug,
}: SEOChecklistProps) => {
  const stripHtml = (html: string) => html.replace(/<[^>]*>/g, '');
  const plainContent = stripHtml(content);
  const wordCount = plainContent.split(/\s+/).filter(Boolean).length;

  const checks = useMemo<CheckItem[]>(() => {
    const items: CheckItem[] = [];
    const keyword = targetKeyword.toLowerCase().trim();

    // Title checks
    items.push({
      label: 'Title is present',
      passed: title.length > 0,
      tip: 'Add a compelling title',
    });

    items.push({
      label: 'Title under 60 characters',
      passed: title.length > 0 && title.length <= 60,
      warning: title.length > 60 && title.length <= 70,
      tip: `${title.length}/60 characters`,
    });

    if (keyword) {
      items.push({
        label: 'Target keyword in title',
        passed: title.toLowerCase().includes(keyword),
        tip: 'Include your focus keyword in the title',
      });
    }

    // Meta title checks
    items.push({
      label: 'Meta title set',
      passed: metaTitle.length > 0,
      tip: 'Add a meta title for search results',
    });

    items.push({
      label: 'Meta title 50-60 characters',
      passed: metaTitle.length >= 50 && metaTitle.length <= 60,
      warning: metaTitle.length > 0 && (metaTitle.length < 50 || metaTitle.length > 60),
      tip: `${metaTitle.length}/60 characters`,
    });

    // Meta description checks
    items.push({
      label: 'Meta description set',
      passed: metaDescription.length > 0,
      tip: 'Add a meta description for search results',
    });

    items.push({
      label: 'Meta description 120-160 characters',
      passed: metaDescription.length >= 120 && metaDescription.length <= 160,
      warning: metaDescription.length > 0 && (metaDescription.length < 120 || metaDescription.length > 160),
      tip: `${metaDescription.length}/160 characters`,
    });

    if (keyword) {
      items.push({
        label: 'Target keyword in meta description',
        passed: metaDescription.toLowerCase().includes(keyword),
        tip: 'Include focus keyword in meta description',
      });
    }

    // Content checks
    items.push({
      label: 'Content has 300+ words',
      passed: wordCount >= 300,
      warning: wordCount >= 100 && wordCount < 300,
      tip: `${wordCount} words`,
    });

    // Check for H2 headings
    const hasH2 = /<h2[^>]*>/i.test(content);
    items.push({
      label: 'At least one H2 heading',
      passed: hasH2,
      tip: 'Use H2 headings to structure your content',
    });

    // Check for images with alt text
    const imgMatches = content.match(/<img[^>]*>/gi) || [];
    const imgsWithAlt = imgMatches.filter(img => /alt\s*=\s*["'][^"']+["']/i.test(img));
    const allImagesHaveAlt = imgMatches.length === 0 || imgsWithAlt.length === imgMatches.length;
    items.push({
      label: 'All images have alt text',
      passed: allImagesHaveAlt,
      warning: imgMatches.length > 0 && !allImagesHaveAlt,
      tip: imgMatches.length > 0 ? `${imgsWithAlt.length}/${imgMatches.length} images` : 'No images yet',
    });

    // Internal links check
    const internalLinks = (content.match(/href=["'][^"']*pittch\.com|href=["']\/[^"']*/gi) || []).length;
    items.push({
      label: 'Has internal links',
      passed: internalLinks > 0,
      tip: internalLinks > 0 ? `${internalLinks} internal link(s)` : 'Add links to other posts',
    });

    // External links check
    const allLinks = content.match(/href=["']https?:\/\/[^"']+/gi) || [];
    const externalLinks = allLinks.filter(l => !l.includes('pittch.com') && !l.includes('youtube.com')).length;
    items.push({
      label: 'Has external links',
      passed: externalLinks > 0,
      tip: externalLinks > 0 ? `${externalLinks} external link(s)` : 'Link to authoritative sources',
    });

    // Featured image
    items.push({
      label: 'Featured image set',
      passed: !!featuredImageUrl,
      tip: 'Add a featured image for social sharing',
    });

    // Excerpt
    items.push({
      label: 'Excerpt provided',
      passed: excerpt.length > 0,
      tip: 'Add an excerpt for previews',
    });

    // Slug check
    items.push({
      label: 'URL slug is clean',
      passed: slug.length > 0 && /^[a-z0-9-]+$/.test(slug),
      tip: 'Use lowercase letters, numbers, and hyphens',
    });

    if (keyword) {
      items.push({
        label: 'Target keyword in URL',
        passed: slug.toLowerCase().includes(keyword.replace(/\s+/g, '-')),
        tip: 'Include focus keyword in URL slug',
      });

      items.push({
        label: 'Target keyword in content',
        passed: plainContent.toLowerCase().includes(keyword),
        tip: 'Use your focus keyword naturally in the content',
      });
    }

    return items;
  }, [title, content, metaTitle, metaDescription, excerpt, targetKeyword, featuredImageUrl, slug, wordCount, plainContent]);

  const passedCount = checks.filter(c => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center justify-between">
          <span>SEO Checklist</span>
          <span className={cn(
            "text-xs font-normal px-2 py-1 rounded",
            score >= 80 ? "bg-green-100 text-green-700" :
            score >= 50 ? "bg-yellow-100 text-yellow-700" :
            "bg-red-100 text-red-700"
          )}>
            {score}%
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5 max-h-[400px] overflow-y-auto">
        {checks.map((check, idx) => (
          <div
            key={idx}
            className={cn(
              "flex items-start gap-2 text-sm p-1.5 rounded",
              check.passed ? "text-green-700" : check.warning ? "text-yellow-700" : "text-red-700"
            )}
          >
            {check.passed ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            ) : check.warning ? (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p className="font-medium leading-tight">{check.label}</p>
              <p className="text-xs opacity-70">{check.tip}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

export default SEOChecklist;
