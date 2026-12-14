import type { ReactNode } from 'react';

interface Props {
    eyebrow?: string;
    title: string;
    intro?: string | null;
    children?: ReactNode;
}

export function PageHeader({ eyebrow, title, intro, children }: Props) {
    return (
        <header className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-5 pt-12 pb-14 lg:px-8 lg:pt-16">
            {eyebrow && <p className="eyebrow text-brand-bright">{eyebrow}</p>}
            <h1 className="band bg-paper text-5xl text-ink sm:text-7xl">{title}</h1>
            {intro && <p className="mt-2 max-w-3xl text-xl text-paper-dim">{intro}</p>}
            {children}
        </header>
    );
}
