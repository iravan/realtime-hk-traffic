import { LegalPage } from "../legal/LegalPage";
import { legalMetadata } from "../legal/metadata";

export const metadata = legalMetadata("privacy", "root");

export default function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}
