import type { Metadata } from "next";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Agentra — AI Agent Builder Platform",
    template: "%s | Agentra",
  },
  description:
    "Create, configure, equip, and run autonomous AI agents with Gemini, OpenAI, Memory, Skills, and Gmail.",
};

const THEME_FOUC_SCRIPT = `try{var m=document.querySelector('meta[name="color-scheme"]');var s=localStorage.getItem("color-scheme");if(m&&(s==="light"||s==="dark"||s==="light dark"))m.content=s;}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <meta name="color-scheme" content="dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_FOUC_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground selection:bg-brand/30">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
