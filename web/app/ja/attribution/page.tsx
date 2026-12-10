import { LegalPage } from "../../legal/LegalPage";
import { legalMetadata } from "../../legal/metadata";

export const metadata = legalMetadata("attribution", "ja");

export default function JaAttributionPage() {
  return <LegalPage kind="attribution" />;
}
