import { LayoutGrid, AudioWaveform, UserRound, Mic2, ListChecks, LineChart, Settings2, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
  /** Shown in the mobile bottom bar. */
  primary?: boolean;
}

export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", short: "Home", icon: LayoutGrid, primary: true },
  { href: "/assessment", label: "Vocal Assessment", short: "Assess", icon: AudioWaveform, primary: true },
  { href: "/voice", label: "My Voice", short: "Voice", icon: UserRound },
  { href: "/studio", label: "Practice Studio", short: "Studio", icon: Mic2, primary: true },
  { href: "/routine", label: "My Routine", short: "Routine", icon: ListChecks, primary: true },
  { href: "/progress", label: "Progress", short: "Progress", icon: LineChart },
  { href: "/settings", label: "Settings", short: "Settings", icon: Settings2 },
];

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}
