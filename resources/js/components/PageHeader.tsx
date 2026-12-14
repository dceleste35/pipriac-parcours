import type { ReactNode } from 'react';

import logo from '../../images/logo-perdrilaise.webp';
import { LogoCard } from './LogoCard';
import { Slash } from './Slash';

type Tone = 'brand' | 'paper';

interface Props {
    eyebrow?: string;
    title: string;
    intro?: string | null;
    /** The banner's colour: the event's red, or the paper of the association's own pages. */
    tone?: Tone;
    children?: ReactNode;
}

const TONES: Record<Tone, { banner: string; eyebrow: string; title: string; intro: string }> = {
    brand: {
        banner: 'bg-brand text-white',
        eyebrow: 'text-white/80',
        title: 'bg-paper text-ink',
        intro: 'text-white',
    },
    paper: {
        banner: 'bg-paper text-ink',
        eyebrow: 'text-brand',
        title: 'bg-ink text-paper',
        intro: 'text-ink',
    },
};

/** The banner every inner page opens on: a block of colour with the title on its slanted strip, as the races have. */
export function PageHeader({ eyebrow, title, intro, tone = 'brand', children }: Props) {
    const colors = TONES[tone];

    return (
        <header className={colors.banner}>
            <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pt-10 pb-8 lg:grid-cols-[1fr_auto] lg:px-8 lg:pt-14">
                <div className="flex flex-col items-start gap-5">
                    {eyebrow && <p className={`eyebrow ${colors.eyebrow}`}>{eyebrow}</p>}
                    <h1 className={`band text-5xl sm:text-7xl ${colors.title}`}>{title}</h1>
                    {intro && <p className={`mt-2 max-w-2xl text-xl sm:text-2xl ${colors.intro}`}>{intro}</p>}
                    {children}
                </div>
                <LogoCard src={logo} alt="" tilt="right" className="hidden w-44 lg:block" />
            </div>
            <Slash className="text-ink" />
        </header>
    );
}
