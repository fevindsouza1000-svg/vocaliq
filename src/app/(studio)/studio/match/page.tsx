import type { Metadata } from "next";
import { PitchMatchExercise } from "@/components/exercises/PitchMatchExercise";

export const metadata: Metadata = { title: "Pitch matching" };

export default function Page() {
  return <PitchMatchExercise />;
}
