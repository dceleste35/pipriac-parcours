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

    return (
        <SiteLayout>
            <section
                style={{ '--race': race.color, '--on-race': readableOn(race.color) } as CSSProperties}
                className="bg-(--race) text-(--on-race)"
            >
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pt-12 pb-10 lg:grid-cols-[1.4fr_1fr] lg:px-8 lg:pt-16">
                    <div className="flex flex-col items-start gap-6">
                        <p className="eyebrow">{race.day ? formatSchedule(race) : site.event_place}</p>
                        <h1 className="band bg-(--on-race) text-6xl text-(--race) sm:text-8xl">{race.name}</h1>
                        <p className="mt-2 max-w-xl text-2xl">{race.tagline}</p>
                        <ButtonLink href={race.registration_url ?? site.registration_url} variant="light">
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

            <section className="mx-auto grid max-w-7xl gap-12 px-5 py-14 lg:grid-cols-[1.4fr_1fr] lg:px-8">
                <div className="flex flex-col gap-10">
                    {figures.length > 0 && (
                        <dl className="grid gap-8 sm:grid-cols-3">
                            {figures.map((figure) => (
                                <div key={figure.label} className="flex flex-col-reverse gap-1">
                                    <dt className="text-paper-dim">{figure.label}</dt>
                                    <dd className="display text-6xl">{figure.value}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                    <Prose text={race.description} />
                </div>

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
                    {pending.length > 0 && <p className="mt-4 text-paper-dim">À confirmer : {pending.join(', ')}.</p>}
                    <ButtonLink
                        href={race.registration_url ?? site.registration_url}
                        className="mt-7 w-full justify-center"
                    >
                        S’inscrire sur Klikego
                    </ButtonLink>
                </aside>
            </section>

            {race.course && (
                <section className="mx-auto max-w-7xl px-5 pb-16 lg:px-8">
                    <h2 className="band bg-paper text-4xl text-ink sm:text-5xl">Le parcours en 3D</h2>
                    <p className="mt-6 mb-6 max-w-2xl text-lg text-paper-dim">
                        Survolez le parcours, ou faites glisser le profil d’altitude pour vous déplacer le long du
                        tracé.
                    </p>
                    <CourseMap3D course={race.course} color={race.color} />
                    {race.gpx_url && (
                        <a
                            href={race.gpx_url}
                            download
                            className="eyebrow mt-4 inline-flex min-h-11 items-center underline underline-offset-4 hover:text-brand-bright"
                        >
                            Télécharger le parcours (GPX)
                        </a>
                    )}
                </section>
            )}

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
        </SiteLayout>
    );
}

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
