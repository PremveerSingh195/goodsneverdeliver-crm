"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function GlobalCrmError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <CardContent className="p-6 text-center space-y-4">
          <AlertCircle className="size-8 text-destructive mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold">Something went wrong</h2>
            <p className="text-xs text-muted-foreground">
              {error.message || "Unable to load this workspace view."}
            </p>
          </div>
          <Button size="sm" onClick={reset}>
            Try again
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
