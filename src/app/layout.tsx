import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Harsh & Pratiksha | Journal",
  description: "A private shared journal, goals space, and period tracker.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
