"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { useI18n } from "./i18n";

const storageKey = "hk-traffic.analytics";

type Choice = "accepted" | "rejected";

function storedChoice(): Choice | null {
  try {
    const value = window.localStorage.getItem(storageKey);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return null;
  }
}

function remember(choice: Choice) {
  storeChoice(choice);
  return choice;
}

function storeChoice(choice: Choice) {
  try {
    window.localStorage.setItem(storageKey, choice);
  } catch {
    // Private mode: the choice lasts for this page view only.
  }
}

// Audience measurement stays off until the visitor accepts. The map does not
// depend on it. A stored rejection is respected on later visits.
export function Consent() {
  const { locale } = useI18n();
  const [choice, setChoice] = useState<Choice | null | "unknown">("unknown");

  useEffect(() => {
    setChoice(storedChoice());
  }, []);

  if (choice === "unknown") return null;
  const en = locale === "en";
  return (
    <>
      {choice === "accepted" ? (
        <>
          <Analytics />
          <SpeedInsights />
        </>
      ) : null}
      {choice == null ? (
        <div className="consent" role="dialog" aria-labelledby="consent-title">
          <p id="consent-title">
            {en
              ? "Optional, anonymous page-view measurement is off. The map works either way."
              : "可選的匿名瀏覽統計現為關閉。不論選擇，地圖都可使用。"}{" "}
            <Link href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/privacy/`}>{en ? "Privacy" : "私隱"}</Link>
          </p>
          <div className="consent-actions">
            <button type="button" onClick={() => setChoice(remember("rejected"))}>
              {en ? "Reject" : "拒絕"}
            </button>
            <button
              type="button"
              className="consent-accept"
              onClick={() => setChoice(remember("accepted"))}
            >
              {en ? "Accept" : "接受"}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
