import "./globals.css";

export const metadata = {
  title: "MindEase | Wellness Dashboard",
  description:
    "A calm space to explore wellness practices, track your progress, and find support.",
  keywords: [
    "mental health",
    "therapy",
    "counseling",
    "wellness",
    "mood tracker",
    "consultation",
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
