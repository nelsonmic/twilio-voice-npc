import { FileText, Fingerprint, FlaskConical, Phone, Search } from 'lucide-react';

const BY_TYPE = { forensic: FlaskConical, physical: Fingerprint, record: Phone, document: FileText } as const;
const TILE = { forensic: 'bg-lilac', physical: 'bg-sky', record: 'bg-mint', document: 'bg-sticky' } as const;

/** An evidence type as an illustrated tile icon. Unknown types get a magnifying glass. */
export function EvidenceIcon({ type, size = 30 }: { type: string; size?: number }) {
  const Icon = BY_TYPE[type as keyof typeof BY_TYPE] ?? Search;
  return <Icon aria-hidden size={size} strokeWidth={2.5} />;
}

export const tileColor = (type: string) => TILE[type as keyof typeof TILE] ?? 'bg-paper';
