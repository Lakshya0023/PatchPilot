"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Database, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function SeedDemoButton() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function handleSeed() {
    setLoading(true);
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Unable to load demonstration dataset");
        setLoading(false);
        return;
      }
      toast.success(
        `Seeded ${data.projectsCreated} projects and ${data.vulnerabilitiesCreated} vulnerabilities`
      );
      router.refresh();
    } catch {
      toast.error("Network error while seeding dataset");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button onClick={handleSeed} disabled={loading} variant="secondary">
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Seeding database...
        </>
      ) : (
        <>
          <Database className="h-4 w-4 text-sky-300" />
          Load Demo Dataset
        </>
      )}
    </Button>
  );
}
