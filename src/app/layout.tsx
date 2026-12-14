import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: { default: "Luette", template: "%s · Luette" },
  description: "Ouvrez une session, testez un chat IA, partagez-le par QR code et relisez les conversations.",
  applicationName: "Luette",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#141312",
};

/** Applies the saved theme before first paint to avoid a flash. */
const themeScript = `try{var t=JSON.parse((localStorage.getItem("luette:theme")||localStorage.getItem("parley:theme")));if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;else if(matchMedia("(prefers-color-scheme: light)").matches)document.documentElement.dataset.theme="light"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
