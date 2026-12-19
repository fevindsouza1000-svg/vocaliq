import type { Metadata } from "next";
import { StudioView } from "./StudioView";

export const metadata: Metadata = { title: "Practice Studio" };

export default function StudioPage() {
  return <StudioView />;
}
