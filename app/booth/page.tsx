import type { Metadata } from "next";
import { BoothCommercial } from "@/components/booth/BoothCommercial";

export const metadata: Metadata = {
  title: "Booth Display",
  description:
    "10-second looping fullscreen booth display for 2HANDS Waterproof Detailing Inner Glove.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function BoothPage() {
  return <BoothCommercial />;
}
