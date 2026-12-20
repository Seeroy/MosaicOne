import { Aurora } from "@mosaic/ui/components/aurora";
import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { ThemeProvider } from "next-themes";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Geologica, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { SIDEBAR_WIDTH_SCRIPT } from "@/features/shell/sidebar-width.ts";
import { QueryProvider } from "@/shared/api/QueryProvider";
import { FileDropGuard } from "@/shared/drop/FileDropGuard";
import { UiTexts } from "@/shared/i18n/UiTexts";
import { PackageStylesCleanup } from "@/shared/modules/PackageStylesCleanup";
import { BrowserThemeColor } from "@/shared/theme/BrowserThemeColor";
import { ToastViewport } from "@/shared/toast/ToastViewport";
import "./globals.css";

const geologica = Geologica({ subsets: ["latin", "cyrillic"], variable: "--font-geologica" });
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  description: "Personal AI hub",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0b" },
    { media: "(prefers-color-scheme: light)", color: "#f7f6f2" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang={await getLocale()}
      suppressHydrationWarning
      className={`${geologica.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh font-sans antialiased">
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_WIDTH_SCRIPT }} />
        <NextIntlClientProvider>
          <ThemeProvider
            attribute="data-theme"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <QueryProvider>
              <NuqsAdapter>
                <Aurora />
                <BrowserThemeColor />
                <UiTexts>{children}</UiTexts>
                <ToastViewport />
                <PackageStylesCleanup />
                <FileDropGuard />
              </NuqsAdapter>
            </QueryProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
