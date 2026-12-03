"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import MascotIcon from "./MascotIcon";
import { useLoader } from "@/components/ui/LoaderProvider";
import { CHATBOT_HIDDEN_PREFIXES } from "@/lib/ai/config";

const ChatPanel = dynamic(() => import("./ChatPanel"), {
  ssr: false,
  loading: () => null,
});

function hasExternalOverlayOpen() {
  if (typeof document === "undefined") return false;
  if (
    document.body.style.overflow === "hidden" ||
    document.documentElement.style.overflow === "hidden"
  ) {
    return true;
  }

  const modalSelectors =
    'dialog[open], .cal-modal, .cal-modal-box, [data-cal-modal="open"], [role="dialog"][aria-modal="true"]';
  const candidates = document.querySelectorAll(modalSelectors);
  for (const el of candidates) {
    if (!el.closest("[data-wefik-chatbot]")) {
      return true;
    }
  }
  return false;
}

function isErrorOrNotFoundView() {
  if (typeof document === "undefined") return false;
  if (document.title.includes("404")) return true;
  const heading = document.querySelector("main h1, body > div > h1");
  const text = heading?.textContent?.trim();
  return text === "Page Not Found" || text === "Something went wrong";
}

export default function ChatbotWidget() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isActivated, setIsActivated] = useState(false);
  const [isVisibleOnScroll, setIsVisibleOnScroll] = useState(true);
  const [isBlockedByOverlay, setIsBlockedByOverlay] = useState(false);
  const [isErrorPage, setIsErrorPage] = useState(false);
  const launcherRef = useRef(null);
  const lastScrollY = useRef(0);

  let isPreloaderDone = true;
  try {
    const loader = useLoader();
    if (loader) isPreloaderDone = loader.isPreloaderDone;
  } catch {
    // Allow isolated preview outside LoaderProvider
  }

  const isHiddenRoute =
    !pathname ||
    CHATBOT_HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  // Mount launcher only after preloader completes and after idle or first user input
  useEffect(() => {
    if (!isPreloaderDone || isHiddenRoute) return;

    let cancelled = false;
    const activate = () => {
      if (!cancelled) setIsActivated(true);
    };

    const events = ["pointerdown", "keydown", "scroll", "touchstart"];
    events.forEach((evt) =>
      window.addEventListener(evt, activate, { once: true, passive: true })
    );

    let idleId;
    let timeoutId;
    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(activate, { timeout: 1500 });
    } else {
      timeoutId = setTimeout(activate, 800);
    }

    return () => {
      cancelled = true;
      events.forEach((evt) => window.removeEventListener(evt, activate));
      if (idleId && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [isPreloaderDone, isHiddenRoute]);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY.current + 15 && currentScrollY > 100) {
        setIsVisibleOnScroll(false);
      } else if (currentScrollY < lastScrollY.current - 10) {
        setIsVisibleOnScroll(true);
      }
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const syncOverlayState = () => {
      setIsBlockedByOverlay(!isOpen && hasExternalOverlayOpen());
      setIsErrorPage(isErrorOrNotFoundView());
    };

    syncOverlayState();
    const observer = new MutationObserver(syncOverlayState);
    observer.observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
      attributeFilter: ["style", "class", "open"],
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style", "class"],
    });

    return () => observer.disconnect();
  }, [isOpen, pathname]);

  const handleToggle = () => {
    if (isOpen) {
      setIsOpen(false);
      setTimeout(() => launcherRef.current?.focus(), 40);
    } else {
      setIsOpen(true);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    setTimeout(() => launcherRef.current?.focus(), 40);
  };

  if (
    isHiddenRoute ||
    isErrorPage ||
    !isPreloaderDone ||
    !isActivated ||
    isBlockedByOverlay
  ) {
    return null;
  }

  const isContactPage = pathname === "/contact";

  return (
    <aside
      data-wefik-chatbot="true"
      aria-label="Wefik Virtual Assistant"
      className={`fixed ${isOpen ? "z-[60]" : "z-40"} flex flex-col items-end transition-all duration-300 motion-reduce:transition-none ${
        !isVisibleOnScroll && !isOpen
          ? "pointer-events-none translate-y-20 opacity-0"
          : "translate-y-0 opacity-100"
      } ${
        isContactPage
          ? "right-[calc(12px+env(safe-area-inset-right))] bottom-[calc(88px+env(safe-area-inset-bottom))] sm:right-6 sm:bottom-6"
          : "right-[calc(12px+env(safe-area-inset-right))] bottom-[calc(12px+env(safe-area-inset-bottom))] sm:right-6 sm:bottom-6"
      }`}
    >
      {isOpen && (
        <div className="mb-3">
          <ChatPanel onClose={handleClose} />
        </div>
      )}

      <button
        ref={launcherRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close assistant" : "Open assistant"}
        className="flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-full bg-[var(--color-accent,#51731a)] text-white shadow-lg transition-all duration-200 hover:bg-[var(--color-accent-hover,#3a5212)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent,#51731a)] focus-visible:ring-offset-2 focus-visible:outline-none active:scale-95 motion-reduce:transition-none sm:h-14 sm:w-14"
      >
        {isOpen ? (
          <X className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
        ) : (
          <MascotIcon className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
        )}
      </button>
    </aside>
  );
}
