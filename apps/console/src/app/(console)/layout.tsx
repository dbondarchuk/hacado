import { SonnerToaster } from "@hacado/ui/sonner";
import { NextIntlClientProvider } from "next-intl";
import { DM_Mono, Inter, Playfair_Display } from "next/font/google";
import "./style.css";

export const metadata = {
  title: { default: "Hacado Console", template: "%s | Hacado Console" },
  icons: { icon: "/favicon.ico" },
};

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-sans",
});

const playfair = Playfair_Display({
  subsets: ["latin", "cyrillic"],
  style: ["normal", "italic"],
  variable: "--font-display",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} ${playfair.variable} ${dmMono.variable} font-sans`}
        style={
          {
            "--font-primary": inter.style.fontFamily,
            "--font-secondary": playfair.style.fontFamily,
            "--font-tertiary": dmMono.style.fontFamily,
          } as React.CSSProperties
        }
      >
        <NextIntlClientProvider>
          {children}
          <SonnerToaster richColors position="top-right" />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
