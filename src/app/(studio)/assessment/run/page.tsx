import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/primitives";
import { AssessmentRunner } from "@/components/assessment/AssessmentRunner";

export const metadata: Metadata = { title: "Guided assessment" };

export default function RunAssessmentPage() {
  return (
    <div>
      <PageHeader eyebrow="Vocal Assessment" title={<>Guided assessment</>} />
      <AssessmentRunner />
    </div>
  );
}
