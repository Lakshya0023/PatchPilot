import { AlertTriangle, Terminal } from "lucide-react";

export function SupabaseSetupBanner() {
  return (
    <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-left text-xs text-amber-100">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div className="space-y-2">
          <p className="font-semibold text-amber-200">
            Supabase Connection Required
          </p>
          <p className="leading-relaxed text-amber-100/80">
            Configure your public Supabase URL and publishable/anon key in{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[11px] text-champagne-300">
              .env.local
            </code>{" "}
            and apply the SQL migrations in{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[11px] text-champagne-300">
              supabase/migrations/
            </code>
            .
          </p>
          <div className="rounded-lg border border-amber-500/20 bg-black/40 p-2.5 font-mono text-[11px] text-stone-300">
            <div className="mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-stone-400">
              <Terminal className="h-3 w-3" /> .env.local
            </div>
            <div>NEXT_PUBLIC_SUPABASE_URL=https://&lt;project-ref&gt;.supabase.co</div>
            <div>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=&lt;your-publishable-key&gt;</div>
          </div>
        </div>
      </div>
    </div>
  );
}
