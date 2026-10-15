import type { Metadata } from "next";
import LostPageContent from "@/components/LostPageContent";

export const metadata: Metadata = {
  title: "You Are Lost | Nexa Bundles",
  description: "Looks like you have lost your way. Let's get your connection restored on Nexa Bundles.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function LostPage() {
  return <LostPageContent />;
}
