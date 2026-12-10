import { LegalPage } from "../legal/LegalPage";
import { legalMetadata } from "../legal/metadata";

export const metadata = legalMetadata("terms", "root");

export default function TermsPage() {
  return <LegalPage kind="terms" />;
}
