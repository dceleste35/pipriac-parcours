import { usePage } from '@inertiajs/react';
import type { CSSProperties } from 'react';

import { ButtonLink } from '../../components/ButtonLink';
import { CourseMap3D } from '../../components/CourseMap3D';
import { ArrowRightIcon } from '../../components/icons';
import { LogoCard } from '../../components/LogoCard';
import { Prose } from '../../components/Prose';
import { RaceCard, formatDistance, formatSchedule } from '../../components/RaceCard';
import { Slash } from '../../components/Slash';
import { SiteLayout } from '../../layouts/SiteLayout';
import { readableOn } from '../../lib/colors';
import type { RaceDetail, RaceSummary, SharedProps } from '../../types';

interface Props {
    race: RaceDetail;
    others: RaceSummary[];
}

export default function Show({ race, others }: Props) {
    const { site } = usePage<SharedProps>().props;
    const figures = raceFigures(race);
    // What the association has not set yet is said once, in a line, not field by field.
    const pending = [
        race.day ? null : 'jour',
        race.start_time ? null : 'horaire de départ',
        race.price ? null : 'tarif',
    ].filter((item) => item !== null);

    const registration = race.registration_url ?? site.registration_url;

    return (
        <SiteLayout>
            <div style={{ '--race': race.color, '--on-race': readableOn(race.color) } as CSSProperties}>
                <section className="bg-(--race) text-(--on-race)">
                    <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pt-12 pb-10 lg:grid-cols-[1.4fr_1fr] lg:px-8 lg:pt-16">
                        <div className="flex flex-col items-start gap-6">
                            <p className="eyebrow">{race.day ? formatSchedule(race) : site.event_place}</p>
                            <h1 className="band bg-(--on-race) text-6xl text-(--race) sm:text-8xl">{race.name}</h1>
                            <p className="mt-2 max-w-xl text-2xl">{race.tagline}</p>
                            <ButtonLink href={registration} variant="light">
                                S’inscrire
                                <ArrowRightIcon />
                            </ButtonLink>
                        </div>
                        {race.logo_url && (
                            <LogoCard
                                src={race.logo_url}
                                alt={`Logo ${race.name}`}
                                tilt="right"
                                className="mx-auto w-full max-w-xs"
                            />
                        )}
                    </div>
                    <Slash className="text-ink" />
                </section>

                {/* The course comes first: it is what a runner opens the page for, with its figures on it. */}
                {(figures.length > 0 || race.course) && (
                    <section className="mx-auto max-w-7xl px-5 pt-10 pb-4 lg:px-8">
                        {figures.length > 0 && (
                            <dl
                                className={`grid border-t-8 border-(--race) bg-ink-soft ${FIGURE_COLUMNS[figures.length - 1]}`}
                            >
                                {figures.map((figure) => (
                                    <div
                                        key={figure.label}
                                        className="flex flex-col-reverse gap-1 border-ink-line px-4 py-5 not-first:border-l sm:px-7 sm:py-6"
                                    >
                                        <dt className="text-sm text-paper-dim sm:text-base">{figure.label}</dt>
                                        <dd className="display text-4xl sm:text-6xl">{figure.value}</dd>
                                    </div>
                                ))}
                            </dl>
                        )}

                        {race.course && (
                            <>
                                <h2 className="sr-only">Le parcours en 3D</h2>
                                <CourseMap3D course={race.course} color={race.color} />
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
                                    <p className="max-w-2xl text-paper-dim">
                                        Survolez le parcours, ou faites glisser le profil d’altitude pour vous déplacer
                                        le long du tracé.
                                    </p>
                                    {race.gpx_url && (
                                        <a
                                            href={race.gpx_url}
                                            download
                                            className="eyebrow inline-flex min-h-11 items-center underline underline-offset-4 hover:text-brand-bright"
                                        >
                                            Télécharger le parcours (GPX)
                                        </a>
                                    )}
                                </div>
                            </>
                        )}
                    </section>
                )}

                <section className="mx-auto grid max-w-7xl gap-12 px-5 py-14 lg:grid-cols-[1.4fr_1fr] lg:px-8">
                    <Prose text={race.description} />

                    <aside className="self-start border border-ink-line bg-ink-soft p-7">
                        <h2 className="display text-3xl">Infos pratiques</h2>
                        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-4 text-lg">
                            {race.day && (
                                <>
                                    <dt className="eyebrow self-center text-paper-dim">Jour</dt>
                                    <dd>{formatSchedule({ day: race.day, start_time: null })}</dd>
                                </>
                            )}
                            {race.start_time && (
                                <>
                                    <dt className="eyebrow self-center text-paper-dim">Départ</dt>
                                    <dd>{race.start_time}</dd>
                                </>
                            )}
                            {race.price && (
                                <>
                                    <dt className="eyebrow self-center text-paper-dim">Tarif</dt>
                                    <dd>{race.price}</dd>
                                </>
                            )}
                            <dt className="eyebrow self-center text-paper-dim">Lieu</dt>
                            <dd>{site.event_place}</dd>
                        </dl>
                        {pending.length > 0 && (
                            <p className="mt-4 text-paper-dim">À confirmer : {pending.join(', ')}.</p>
                        )}
                        <ButtonLink href={registration} className="mt-7 w-full justify-center">
                            S’inscrire sur Klikego
                        </ButtonLink>
                    </aside>
                </section>

                {others.length > 0 && (
                    <>
                        <Slash className="text-paper" />
                        <section className="bg-paper text-ink">
                            <div className="mx-auto max-w-7xl px-5 pt-8 pb-20 lg:px-8">
                                <h2 className="band bg-ink text-4xl text-paper sm:text-5xl">Les autres courses</h2>
                                <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                                    {others.map((other) => (
                                        <RaceCard key={other.slug} race={other} />
                                    ))}
                                </div>
                            </div>
                        </section>
                        <Slash className="bg-paper text-ink" flip />
                    </>
                )}

                {/* On a phone the way to sign up follows the reader down the page, and lets go before the footer. */}
                <div className="sticky bottom-0 z-30 flex items-center justify-between gap-4 border-t border-ink-line bg-ink/95 px-5 py-3 backdrop-blur lg:hidden">
                    <p className="display truncate text-2xl">{race.name}</p>
                    <ButtonLink href={registration} className="min-h-11 shrink-0 px-5 py-2 text-lg">
                        S’inscrire
                        <ArrowRightIcon />
                    </ButtonLink>
                </div>
            </div>
        </SiteLayout>
    );
}

/** One, two or three figures share the width between them. */
const FIGURE_COLUMNS = ['grid-cols-1', 'grid-cols-2', 'grid-cols-3'];

function raceFigures(race: RaceDetail) {
    const distance = race.course?.distance_km ?? race.distance_km;
    const figures: { value: string; label: string }[] = [];

    if (distance !== null) {
        figures.push({ value: `${formatDistance(distance)} km`, label: 'de parcours' });
    }

    if (race.course) {
        figures.push({ value: `+${Math.round(race.course.elevation_gain_m)} m`, label: 'de dénivelé positif' });
    }

    if (race.record) {
        figures.push({ value: race.record, label: 'record de l’épreuve' });
    }

    return figures;
}
