import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Plus, Trash2, HelpCircle, GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FAQItem {
  question: string;
  answer: string;
}

interface FAQSchemaBuilderProps {
  value: FAQItem[];
  onChange: (faqs: FAQItem[]) => void;
}

const FAQSchemaBuilder = ({ value, onChange }: FAQSchemaBuilderProps) => {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const addFAQ = () => {
    onChange([...value, { question: '', answer: '' }]);
    setExpandedIndex(value.length);
  };

  const removeFAQ = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
    if (expandedIndex === index) {
      setExpandedIndex(null);
    }
  };

  const updateFAQ = (index: number, field: 'question' | 'answer', newValue: string) => {
    const updated = [...value];
    updated[index] = { ...updated[index], [field]: newValue };
    onChange(updated);
  };

  const moveFAQ = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return;
    const updated = [...value];
    const [moved] = updated.splice(from, 1);
    updated.splice(to, 0, moved);
    onChange(updated);
    setExpandedIndex(to);
  };

  // Generate JSON-LD preview
  const generateJsonLd = () => {
    if (value.length === 0 || value.every(f => !f.question || !f.answer)) return null;
    
    return {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": value
        .filter(f => f.question && f.answer)
        .map(f => ({
          "@type": "Question",
          "name": f.question,
          "acceptedAnswer": {
            "@type": "Answer",
            "text": f.answer
          }
        }))
    };
  };

  const jsonLd = generateJsonLd();

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <HelpCircle className="h-4 w-4" />
          FAQ Schema
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Add FAQs to generate structured data for rich snippets in search results.
        </p>

        {value.length === 0 ? (
          <div className="text-center py-4 border-2 border-dashed rounded-lg">
            <p className="text-sm text-muted-foreground mb-2">No FAQs added yet</p>
            <Button variant="outline" size="sm" onClick={addFAQ}>
              <Plus className="h-4 w-4 mr-1" />
              Add FAQ
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {value.map((faq, index) => (
              <div
                key={index}
                className={cn(
                  "border rounded-lg transition-colors",
                  expandedIndex === index ? "border-primary bg-muted/30" : "border-border"
                )}
              >
                <div
                  className="flex items-center gap-2 p-3 cursor-pointer"
                  onClick={() => setExpandedIndex(expandedIndex === index ? null : index)}
                >
                  <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {faq.question || `FAQ ${index + 1}`}
                    </p>
                    {faq.question && !expandedIndex && (
                      <p className="text-xs text-muted-foreground truncate">
                        {faq.answer.substring(0, 60)}...
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveFAQ(index, index - 1);
                      }}
                      disabled={index === 0}
                    >
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveFAQ(index, index + 1);
                      }}
                      disabled={index === value.length - 1}
                    >
                      ↓
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFAQ(index);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {expandedIndex === index && (
                  <div className="px-3 pb-3 space-y-3 border-t">
                    <div className="space-y-2 pt-3">
                      <Label className="text-xs">Question</Label>
                      <Input
                        value={faq.question}
                        onChange={(e) => updateFAQ(index, 'question', e.target.value)}
                        placeholder="What is...?"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Answer</Label>
                      <Textarea
                        value={faq.answer}
                        onChange={(e) => updateFAQ(index, 'answer', e.target.value)}
                        placeholder="The answer is..."
                        rows={3}
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}

            <Button variant="outline" size="sm" onClick={addFAQ} className="w-full">
              <Plus className="h-4 w-4 mr-1" />
              Add Another FAQ
            </Button>
          </div>
        )}

        {jsonLd && (
          <div className="mt-4 pt-4 border-t">
            <Label className="text-xs text-muted-foreground">Generated Schema Preview</Label>
            <pre className="mt-2 p-2 bg-muted rounded text-xs overflow-x-auto max-h-32">
              {JSON.stringify(jsonLd, null, 2)}
            </pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default FAQSchemaBuilder;
