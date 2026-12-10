import { LegalPage } from "../legal/LegalPage";
import { legalMetadata } from "../legal/metadata";

export const metadata = legalMetadata("attribution", "root");

export default function AttributionPage() {
  return <LegalPage kind="attribution" />;
}
