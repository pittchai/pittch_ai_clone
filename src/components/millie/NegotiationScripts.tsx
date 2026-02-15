import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const scriptCategories = {
  'low-rates': {
    title: 'Countering Low Rates',
    shortTitle: 'Low Rates',
    scripts: [
      "Thanks for the details. For this scope and usage, my rate is [$X]. Let me know if you want to adjust deliverables or usage rights.",
      "That rate doesn't reflect paid usage. My rate for this includes a usage license of [$X].",
      "For the deliverables + usage you listed, my minimum is [$X]. I can offer a reduced package if needed.",
      "That budget won't work for this scope. Here's what I can do instead: [reduced scope].",
      "With paid ads included, my rate is [$X]. Without ads, it's [$Y]. Which direction would you like to move in?",
      "I can't accommodate that rate. If the budget changes, feel free to reach out.",
      "That would undervalue the deliverables and usage. My rate is [$X].",
      "For reference, 30-day ad usage alone is typically [$X]. My total project rate is [$X].",
      "That number is below industry standard. My rate for this is [$X], and it includes a usage license.",
      "My minimum for any paid deliverables is [$X]. Let me know how you'd like to proceed.",
    ],
  },
  'free-usage': {
    title: 'Free Usage Rights / Unpaid Ads',
    shortTitle: 'Free Usage',
    scripts: [
      "Paid usage isn't included in content creation. My fee for 30-day ad usage is [$X].",
      "If the content will be used in ads, licensing starts at [$X] depending on duration.",
      "Whitelisting is a separate service. My whitelisting fee is [$X].",
      "For perpetual usage, the buyout fee is [$X].",
      "Ads require a licensing fee. Let me know the duration so I can price accordingly.",
      "Organic rights are included. Ad rights are not — those are an additional [$X].",
      "I don't grant free ad usage. My rate for 30/60/90 days is [$X/$Y/$Z].",
      "Paid usage changes the scope. Here's the updated rate: [$X].",
    ],
  },
  'too-many': {
    title: 'Too Many Deliverables',
    shortTitle: 'Deliverables',
    scripts: [
      "That's too many deliverables for that rate. Here's a realistic package: [reduced scope].",
      "I can do either the original rate with fewer deliverables or the full scope for [$X].",
      "That's outside the scope of the rate we discussed. Here's the adjusted rate: [$X].",
      "I can produce [deliverables]. Additional pieces are [$X] each.",
      "That's a larger project. My new project rate is [$X].",
      "I can reduce the scope to fit your budget. Here's the updated package.",
      "Let's simplify the package to stay within budget.",
    ],
  },
  'follow-ups': {
    title: 'Ghosting / Follow-Ups',
    shortTitle: 'Follow-Ups',
    scripts: [
      "Following up here. Let me know if you'd like to move forward.",
      "Checking in — happy to proceed once you confirm scope + rate.",
      "No rush on my end. Let me know when you're ready to finalize.",
      "Circling back. If timelines changed, I can adjust availability accordingly.",
      "If priorities shifted, feel free to reach out anytime.",
    ],
  },
  'rush': {
    title: 'Rush Requests',
    shortTitle: 'Rush',
    scripts: [
      "For a 24–48 hour turnaround, my rush fee is [$X].",
      "Happy to take this on. Rush production rate: [$X].",
      "Rush turnaround requires a premium. My rate is [$X].",
      "I can deliver by [date] for a total of [$X].",
      "For immediate delivery, rush fee is +[$X].",
    ],
  },
  'test-video': {
    title: 'Test Video / Sample Requests',
    shortTitle: 'Test Video',
    scripts: [
      "I don't create unpaid test content. Happy to proceed with a paid concept.",
      "I can create a sample at my standard rate of [$X].",
      "I don't produce test videos, but you can review my portfolio here: [link].",
      "Happy to produce a concept outline, but video creation requires a paid agreement.",
      "I don't deliver free samples. Here's my project rate: [$X].",
    ],
  },
  'vague-budget': {
    title: 'Hidden Budget / Being Vague',
    shortTitle: 'Budget',
    scripts: [
      "To provide accurate pricing, I need to know the usage rights and your budget range.",
      "Before moving forward, can you confirm: deliverables, usage, timeline, and budget?",
      "If you can share your budget range, I'll tailor the package.",
      "To quote properly, I need clarity on usage duration and platforms.",
      "Let's confirm scope first. What's the budget allocated for this project?",
    ],
  },
  'raise-rate': {
    title: 'Raising Rates',
    shortTitle: 'Raise Rate',
    scripts: [
      "For this project, my updated rate is [$X] based on usage and scope.",
      "Given demand and project complexity, my current rate is [$X].",
      "To continue working together with this scope, my minimum is [$X].",
      "My rate has increased to reflect usage licensing and production time. The new rate is [$X].",
      "For future projects of this scope, my rate starts at [$X].",
    ],
  },
};

export function NegotiationScripts() {
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);

  const copyScript = async (script: string, index: string) => {
    await navigator.clipboard.writeText(script);
    setCopiedIndex(index);
    toast.success('Script copied');
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Quick Reply Scripts</CardTitle>
        <p className="text-sm text-muted-foreground">
          Copy and customize these scripts for common negotiation scenarios.
        </p>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="low-rates" className="w-full">
          <TabsList className="w-full flex-wrap h-auto gap-1 bg-transparent p-0 mb-4">
            {Object.entries(scriptCategories).map(([key, category]) => (
              <TabsTrigger
                key={key}
                value={key}
                className="text-xs px-2 py-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                {category.shortTitle}
              </TabsTrigger>
            ))}
          </TabsList>

          {Object.entries(scriptCategories).map(([key, category]) => (
            <TabsContent key={key} value={key} className="mt-0">
              <div className="space-y-2">
                {category.scripts.map((script, index) => {
                  const scriptKey = `${key}-${index}`;
                  return (
                    <div
                      key={index}
                      className="group relative p-3 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors"
                    >
                      <p className="text-sm pr-10">{script}</p>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="absolute top-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => copyScript(script, scriptKey)}
                      >
                        {copiedIndex === scriptKey ? (
                          <Check className="h-3.5 w-3.5 text-green-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
