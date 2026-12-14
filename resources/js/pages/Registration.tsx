import { Link, usePage } from '@inertiajs/react';
import type { CSSProperties } from 'react';

import { ButtonLink } from '../components/ButtonLink';
import { ArrowRightIcon } from '../components/icons';
import { PageHeader } from '../components/PageHeader';
import { Prose } from '../components/Prose';
import { formatDistance, formatSchedule } from '../components/RaceCard';
import { SiteLayout } from '../layouts/SiteLayout';
import { readableOn } from '../lib/colors';
import type { PageContent, RaceSummary, SharedProps } from '../types';

interface Props {
    page: PageContent;
    races: RaceSummary[];
}

export default function Registration({ page, races }: Props) {
    const { site } = usePage<SharedProps>().props;
    // Until the association sets them, days and prices are said once, not on every line.
    const scheduled = races.some((race) => race.day !== null);
    const priced = races.some((race) => race.price !== null);

    return (
        <SiteLayout>
            <PageHeader eyebrow="Inscription" title={page.title} intro={page.intro}>
                <ButtonLink href={site.registration_url} variant="light">
                    S’inscrire sur Klikego
                    <ArrowRightIcon />
                </ButtonLink>
            </PageHeader>

            <section className="mx-auto max-w-7xl px-5 pt-12 pb-12 lg:px-8">
                <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {races.map((race) => (
                        <li
                            key={race.slug}
                            style={{ '--race': race.color, '--on-race': readableOn(race.color) } as CSSProperties}
                            className="flex flex-col bg-(--race) text-(--on-race)"
                        >
                            <div className="flex items-start gap-4 p-5 pb-0">
                                {race.logo_url && (
                                    <img
                                        src={race.logo_url}
                                        alt=""
                                        loading="lazy"
                                        className="h-24 w-19 shrink-0 -rotate-3 bg-white object-contain p-1"
                                    />
                                )}
                                <div className="flex flex-col gap-1">
                                    <h2 className="display text-4xl">{race.name}</h2>
                                    {race.distance_km !== null && (
                                        <p className="display text-2xl">{formatDistance(race.distance_km)} km</p>
                                    )}
                                    {scheduled && <p className="text-lg">{formatSchedule(race)}</p>}
                                    {priced && <p className="text-lg">{race.price ?? 'Tarif à confirmer'}</p>}
                                </div>
                            </div>
                            <p className="grow px-5 pt-4 text-lg">{race.tagline}</p>
                            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 p-5">
                                <ButtonLink
                                    href={race.registration_url ?? site.registration_url}
                                    variant="light"
                                    className="min-h-11 px-5 py-2 text-lg"
                                >
                                    S’inscrire
                                    <ArrowRightIcon />
                                </ButtonLink>
                                <Link
                                    href={`/courses/${race.slug}`}
                                    className="eyebrow inline-flex min-h-11 items-center text-sm underline underline-offset-4"
                                >
                                    Voir la course
                                </Link>
                            </div>
                        </li>
                    ))}
                </ul>
                {!(scheduled && priced) && (
                    <p className="mt-6 text-lg text-paper-dim">
                        {!scheduled && !priced
                            ? 'Jours, horaires et tarifs à confirmer.'
                            : scheduled
                              ? 'Tarifs à confirmer.'
                              : 'Jours et horaires à confirmer.'}
                    </p>
                )}
            </section>

            <section className="mx-auto max-w-7xl px-5 pb-20 lg:px-8">
                <Prose text={page.body} />
            </section>
        </SiteLayout>
    );
}
