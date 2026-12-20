import type { Metadata } from "next";
import { PatternExercise } from "@/components/exercises/PatternExercise";

export const metadata: Metadata = { title: "Scales & patterns" };

export default function Page() {
  return <PatternExercise />;
}
