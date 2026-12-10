import { LegalPage } from "../../legal/LegalPage";
import { legalMetadata } from "../../legal/metadata";

export const metadata = legalMetadata("privacy", "ja");

export default function JaPrivacyPage() {
  return <LegalPage kind="privacy" />;
}
