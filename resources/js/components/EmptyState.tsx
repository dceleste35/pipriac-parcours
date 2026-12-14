import { usePage } from '@inertiajs/react';

import type { SharedProps } from '../types';
import { InstagramIcon } from './icons';

interface Props {
    title: string;
    text: string;
}

/** What a page shows while its content is still to come: said plainly, with where the news will be. */
export function EmptyState({ title, text }: Props) {
    const { site } = usePage<SharedProps>().props;

    return (
        <div className="flex flex-col items-start gap-4 border-l-8 border-brand bg-ink-soft p-7 sm:p-10">
            <h2 className="display text-4xl sm:text-5xl">{title}</h2>
            <p className="max-w-2xl text-xl text-paper-dim">{text}</p>
            <a
                href={site.instagram_url}
                target="_blank"
                rel="noreferrer"
                className="eyebrow mt-2 inline-flex min-h-11 items-center gap-2 underline underline-offset-4 hover:text-brand-bright"
            >
                <InstagramIcon />
                Les annonces sont sur Instagram
            </a>
        </div>
    );
}
