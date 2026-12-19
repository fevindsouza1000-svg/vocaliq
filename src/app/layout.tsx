import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { MediaActivityProvider } from "@/components/media/MediaActivity";
import "./globals.css";

const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });
const ui = Instrument_Sans({ variable: "--font-ui", subsets: ["latin"] });
const code = JetBrains_Mono({ variable: "--font-code", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "VocalIQ — your personal vocal studio", template: "%s · VocalIQ" },
  description: "Listen to your voice. Understand your technique. Build a better voice through personalised practice.",
};

export const viewport: Viewport = {
  themeColor: "#0e0d0c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${serif.variable} ${ui.variable} ${code.variable} h-full antialiased`}>
      <body className="min-h-full">
        <MediaActivityProvider>{children}</MediaActivityProvider>
      </body>
    </html>
  );
}
