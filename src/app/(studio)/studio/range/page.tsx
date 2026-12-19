import type { Metadata } from "next";
import { RangeExercise } from "@/components/exercises/RangeExercise";

export const metadata: Metadata = { title: "Range glide" };

export default function Page() {
  return <RangeExercise />;
}
