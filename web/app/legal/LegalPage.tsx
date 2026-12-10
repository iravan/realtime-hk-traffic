"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cloneElement, isValidElement, useMemo, type ReactNode } from "react";
import { LanguageSelect, useI18n } from "../i18n";
import { toSimplified } from "../opencc";
import { pages, type Copy, type LegalKind } from "./content";

export function LegalPage({ kind }: { kind: LegalKind }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const copy = useMemo(
    () =>
      locale === "zh-Hans"
        ? convertCopy(pages[kind]["zh-Hant"], toSimplified)
        : locale === "ja"
          ? pages[kind].ja
          : pages[kind][locale === "en" ? "en" : "zh-Hant"],
    [kind, locale],
  );
  return (
    <main className="legal">
      <header className="legal-bar">
        <button
          type="button"
          className="legal-back"
          onClick={() => {
            if (window.history.length > 1) router.back();
            else router.push("/");
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
            <path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {t.legal.back}
        </button>
        <Link className="legal-brand" href="/">{t.brand}</Link>
        <LanguageSelect variant="legal" />
      </header>
      <article>
        <h1>{copy.title}</h1>
        <p className="legal-updated">{copy.updated}</p>
        {copy.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.body}
          </section>
        ))}
      </article>
      <footer className="legal-links">
        <Link href="/">{t.legal.map}</Link>
        <Link href="/privacy/">{t.legal.privacy}</Link>
        <Link href="/terms/">{t.legal.terms}</Link>
        <Link href="/attribution/">{t.legal.dataAndLicences}</Link>
        <a href="https://github.com/iravan/realtime-hk-traffic/issues/new" target="_blank" rel="noopener noreferrer">
          {t.report}
        </a>
      </footer>
    </main>
  );
}

function convertNode(node: ReactNode, convert: (text: string) => string): ReactNode {
  if (typeof node === "string") return convert(node);
  if (Array.isArray(node)) return node.map((child) => convertNode(child, convert));
  if (isValidElement<{ children?: ReactNode }>(node)) {
    const { children } = node.props;
    if (children === undefined) return node;
    if (Array.isArray(children)) {
      return cloneElement(node, undefined, ...children.map((child) => convertNode(child, convert)));
    }
    return cloneElement(node, undefined, convertNode(children, convert));
  }
  return node;
}

function convertCopy(copy: Copy, convert: (text: string) => string): Copy {
  return {
    title: convert(copy.title),
    updated: convert(copy.updated),
    sections: copy.sections.map((section) => ({
      heading: convert(section.heading),
      body: convertNode(section.body, convert),
    })),
  };
}

