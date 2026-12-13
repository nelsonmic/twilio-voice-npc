import { Kalam, Lilita_One, Nunito } from 'next/font/google';

// The three faces of the cartoon direction (docs/design/visual-direction.md, rule 10):
// Lilita One: bold and rounded, like lettering on a comic cover, for headings and the logo.
// Nunito: a friendly rounded sans that stays readable small, for interface text.
// Kalam: a detective's handwriting, only for notes on the board.
export const lilita = Lilita_One({ subsets: ['latin'], weight: '400', variable: '--font-lilita', display: 'swap', preload: true });

export const nunito = Nunito({ subsets: ['latin'], weight: ['400', '700', '800'], variable: '--font-nunito', display: 'swap', preload: true });

export const kalam = Kalam({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-kalam', display: 'swap' });
