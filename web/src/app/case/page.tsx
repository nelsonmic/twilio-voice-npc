import { CaseDesk } from '@/components/desk/CaseDesk';
import { MapCard } from '@/components/desk/MapCard';
import { Objectives } from '@/components/desk/Objectives';
import { StickyNote } from '@/components/ui/StickyNote';
import { publicEnv } from '@/config/env';
import { loadCase } from '@/lib/case-session';

export default async function DeskPage() {
  const { view } = await loadCase();
  const hidden = view.house.rooms.reduce((n, r) => n + r.hidden, 0);
  return (
    <CaseDesk
      view={view}
      phone={view.phoneNumber ?? publicEnv.phoneNumber}
      side={
        <>
          <Objectives view={view} />
          <StickyNote tilt={-2} pin="var(--teal)" className="mt-2">
            {view.briefing.summary}
          </StickyNote>
          <MapCard hidden={hidden} />
        </>
      }
    />
  );
}
