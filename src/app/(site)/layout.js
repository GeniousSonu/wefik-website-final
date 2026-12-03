"use client";

import React from "react";
import dynamic from "next/dynamic";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import SmoothScroll from "@/components/ui/SmoothScroll";

const ChatbotWidget = dynamic(
  () => import("@/components/chatbot/ChatbotWidget"),
  { ssr: false }
);

export default function SiteLayout({ children }) {
  return (
    <SmoothScroll>
      <Navbar />
      {children}
      <Footer />
      {process.env.NEXT_PUBLIC_CHATBOT_ENABLED === "true" && <ChatbotWidget />}
    </SmoothScroll>
  );
}
