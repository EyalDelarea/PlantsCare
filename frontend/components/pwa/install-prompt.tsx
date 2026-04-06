"use client";

import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

interface BeforeInstallPromptEvent extends Event {
  platforms: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "balcony-pwa-install-dismissed";

function canRegisterServiceWorker() {
  if (typeof window === "undefined") {
    return false;
  }

  return (
    "serviceWorker" in navigator &&
    (window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  );
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(true);
  const [standalone, setStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const isInstalled =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    setStandalone(isInstalled);
    setDismissed(window.sessionStorage.getItem(DISMISS_KEY) === "1");

    const userAgent = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIos(iosDevice);

    if (canRegisterServiceWorker()) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setStandalone(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const showPrompt = useMemo(() => {
    if (standalone || dismissed) {
      return false;
    }

    return Boolean(deferredPrompt) || isIos;
  }, [deferredPrompt, dismissed, isIos, standalone]);

  async function handleInstall() {
    if (!deferredPrompt) {
      return;
    }

    await deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;

    if (result.outcome === "accepted") {
      setStandalone(true);
    }

    setDeferredPrompt(null);
  }

  function handleDismiss() {
    window.sessionStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  }

  if (!showPrompt) {
    return null;
  }

  return (
    <div className="safe-pb fixed bottom-20 left-3 right-3 z-40 lg:hidden">
      <div className="paper-soft rounded-[1.35rem] px-4 py-3 shadow-paper">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-tertiary/10 text-primary">
            <Icon name="phone_iphone" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-on-surface">גישה מהירה מהטלפון</p>
            <p className="mt-1 text-sm leading-6 text-on-surface-muted">
              {deferredPrompt
                ? "אפשר להתקין את גינת המרפסת למסך הבית ולפתוח אותה כמו אפליקציה."
                : "באייפון פתח ב-Safari ואז לחץ שתף → הוסף למסך הבית."}
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {deferredPrompt ? (
                <Button className="min-w-[8.5rem]" onClick={handleInstall}>
                  <Icon name="download" />
                  התקן עכשיו
                </Button>
              ) : null}
              <Button onClick={handleDismiss} variant="secondary">
                לא עכשיו
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
