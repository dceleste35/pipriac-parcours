import { Head, Link, usePage } from '@inertiajs/react';
import type { CSSProperties } from 'react';

import { ButtonLink } from '../components/ButtonLink';
import { ArrowRightIcon } from '../components/icons';
import { PageHeader } from '../components/PageHeader';
import { Prose } from '../components/Prose';
import { formatDistance, formatSchedule } from '../components/RaceCard';
import { SiteLayout } from '../layouts/SiteLayout';
import type { PageContent, RaceSummary, SharedProps } from '../types';

interface Props {
    page: PageContent;
    races: RaceSummary[];
}

export default function Registration({ page, races }: Props) {
    const { site } = usePage<SharedProps>().props;

    return (
        <SiteLayout>
            <Head title={`${page.title} — La Perdrilaise`} />

            <PageHeader eyebrow="Inscription" title={page.title} intro={page.intro}>
                <ButtonLink href={site.registration_url}>
                    S’inscrire sur Klikego
                    <ArrowRightIcon />
                </ButtonLink>
            </PageHeader>

            <section className="mx-auto max-w-7xl px-5 pb-12 lg:px-8">
                <ul className="border-t border-ink-line">
                    {races.map((race) => (
                        <li key={race.slug} className="border-b border-ink-line">
                            <Link
                                href={`/courses/${race.slug}`}
                                style={{ '--race': race.color } as CSSProperties}
                                className="group grid items-center gap-x-6 gap-y-1 py-5 sm:grid-cols-[1rem_1.2fr_1fr_auto_auto]"
                            >
                                <span aria-hidden="true" className="hidden h-12 w-3 bg-(--race) sm:block" />
                                <span className="display text-4xl group-hover:text-brand-bright">{race.name}</span>
                                <span className="text-lg text-paper-dim">{formatSchedule(race)}</span>
                                <span className="display text-3xl">
                                    {race.distance_km !== null ? `${formatDistance(race.distance_km)} km` : ''}
                                </span>
                                <span className="text-lg sm:min-w-28 sm:text-right">
                                    {race.price ?? 'Tarif à confirmer'}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="mx-auto max-w-7xl px-5 pb-20 lg:px-8">
                <Prose text={page.body} />
            </section>
        </SiteLayout>
    );
}
