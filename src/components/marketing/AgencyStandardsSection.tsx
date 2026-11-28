import { Code2, Layers, QrCode, ShieldCheck } from "lucide-react";
import { AGENCY_STANDARDS } from "@/lib/content/public-defaults";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STANDARD_ICONS = [Layers, ShieldCheck, QrCode, Code2] as const;

export function AgencyStandardsSection() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {AGENCY_STANDARDS.map((item, idx) => {
        const Icon = STANDARD_ICONS[idx % STANDARD_ICONS.length];
        return (
          <Card
            key={item.title}
            className="border-border/80 bg-card shadow-xs transition-shadow hover:shadow-sm"
          >
            <CardHeader className="flex flex-row items-start gap-4 space-y-0">
              <div
                className="bg-brand-gradient flex size-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
                aria-hidden="true"
              >
                <Icon className="size-5" />
              </div>
              <div className="space-y-1.5">
                <Badge variant="secondary" className="text-[11px]">
                  {item.pillar}
                </Badge>
                <CardTitle className="text-lg sm:text-xl">{item.title}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-muted-foreground text-sm leading-relaxed">{item.description}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {item.highlights.map((tag) => (
                  <Badge key={tag} variant="outline" className="text-[11px] font-medium">
                    {tag}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
