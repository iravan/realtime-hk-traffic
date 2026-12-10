import { LegalPage } from "../../legal/LegalPage";
import { legalMetadata } from "../../legal/metadata";

export const metadata = legalMetadata("terms", "ja");

export default function JaTermsPage() {
  return <LegalPage kind="terms" />;
}
