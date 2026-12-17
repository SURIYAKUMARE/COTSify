import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import Navbar from "@/components/Navbar";
import ClientOnlyWidgets from "@/components/ClientOnlyWidgets";
import ErrorBoundary from "@/components/ErrorBoundary";
import { ToastProvider } from "@/components/Toast";

export const metadata: Metadata = {
  title: "COTsify - Smart Component Sourcing & Project BOM Builder",
  description:
    "Identify required hardware and software components, compare Indian electronics prices, locate nearby shops, and build technical projects faster.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full dark">
      <body className="min-h-full bg-gray-950 text-gray-100 antialiased">
        <ErrorBoundary>
          <AuthProvider>
            <ToastProvider>
              <ClientOnlyWidgets />
              <Navbar />
              <main className="relative z-10">{children}</main>
            </ToastProvider>
          </AuthProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
