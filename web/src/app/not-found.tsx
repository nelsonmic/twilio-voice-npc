import Link from 'next/link';
import { Backdrop } from '@/components/ui/Backdrop';
import { Logo } from '@/components/ui/Logo';
import { StickyNote } from '@/components/ui/StickyNote';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[80vh] max-w-[1200px] flex-col px-4 py-6 sm:px-8 lg:py-12">
      <Backdrop />
      <Logo />
      <div className="my-auto grid max-w-xl gap-6 pt-12">
        <p className="lettering display text-[5rem] leading-none text-gold sm:text-[7rem]">404</p>
        <StickyNote tilt={-2} pin="var(--coral)">
          <strong className="display block text-[1.75rem] font-normal">This page isn’t in the case file.</strong>
          Someone filed it in the wrong drawer. Head back and carry on.
        </StickyNote>
        <Link href="/" className="btn w-fit bg-gold">
          Back to Harrow House
        </Link>
      </div>
    </main>
  );
}
