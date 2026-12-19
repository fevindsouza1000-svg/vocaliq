"use client";
import { UserRound } from "lucide-react";
import { useAssessments } from "@/hooks/useStore";
import { ButtonLink, EmptyState } from "@/components/ui/primitives";
import { MeasuredSoFar } from "./MeasuredSoFar";
import { ProfileView } from "./ProfileView";
import { CoachPanel } from "./CoachPanel";

export function VoiceView() {
  const assessments = useAssessments();
  if (assessments === undefined) return <div className="h-96 animate-pulse rounded-2xl bg-ink-900" aria-busy="true" />;
  const latest = [...assessments].reverse().find((a) => a.profile);
  if (latest) {
    return (
      <>
        <ProfileView assessment={latest} />
        <div className="mt-8">
          <CoachPanel assessment={latest} />
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <ButtonLink href="/assessment/run" variant="secondary">
            Retake assessment
          </ButtonLink>
          <ButtonLink href="/progress" variant="ghost">
            Compare with earlier assessments
          </ButtonLink>
        </div>
      </>
    );
  }
  return (
    <>
      <MeasuredSoFar />
      <EmptyState icon={<UserRound size={28} strokeWidth={1.4} />} title="No vocal profile yet" action={<ButtonLink href="/assessment/run">Take the guided assessment</ButtonLink>}>
        Your profile is built from the guided assessment: about 15–20 minutes of short, measured exercises. Every item shows how confident we are and when there wasn&apos;t enough data to say.
      </EmptyState>
    </>
  );
}
