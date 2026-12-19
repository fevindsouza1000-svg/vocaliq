import type { Metadata } from "next";
import { SustainExercise } from "@/components/exercises/SustainExercise";

export const metadata: Metadata = { title: "Sustained note" };

export default function Page() {
  return <SustainExercise />;
}
