import { redirect } from 'next/navigation';

export default function LegacyEvidenceRedirect() {
  redirect('/case');
}
