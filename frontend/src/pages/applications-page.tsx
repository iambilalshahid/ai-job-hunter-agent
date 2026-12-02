import { ApplicationStats } from "@/components/applications/application-stats";
import { ApplicationTable } from "@/components/applications/application-table";
import { Land, RiseTitle } from "@/components/ui/motion-primitives";

export function ApplicationsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <RiseTitle text="Applications" className="text-2xl font-semibold text-foreground" />
        <p className="text-sm text-muted-foreground">
          Track sent outreach emails, delivery status, and tailored cover notes.
        </p>
      </div>
      <Land delay={0.05}>
        <ApplicationStats />
      </Land>
      <Land delay={0.1}>
        <ApplicationTable />
      </Land>
    </div>
  );
}
