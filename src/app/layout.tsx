import type { Metadata } from "next";
import "./globals.css";
import { AnimatePresence } from "framer-motion";
import { Suspense } from "react";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "Agent Hub — Pokemon AI Dashboard",
  description: "Manage your Hermes AI agents — Pokemon style!",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="bg-animated" />
        <Suspense fallback={<div />}>
          <AnimatePresence mode="wait">{children}</AnimatePresence>
        </Suspense>
        <Toaster
          position="bottom-right"
          theme="dark"
          toastOptions={{
            style: {
              background: "rgba(18, 18, 42, 0.9)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              color: "#e0e0e0",
              backdropFilter: "blur(12px)",
            },
          }}
        />
      </body>
    </html>
  );
}
