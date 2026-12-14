import { Link } from '@inertiajs/react';
import type { CSSProperties } from 'react';

import { readableOn } from '../lib/colors';
import { DAY_LABELS } from '../types';
import type { RaceSummary } from '../types';
import { ArrowRightIcon } from './icons';

export function RaceCard({ race }: { race: RaceSummary }) {
    return (
        <Link
            href={`/courses/${race.slug}`}
            style={{ '--race': race.color, '--on-race': readableOn(race.color) } as CSSProperties}
            className="group relative flex flex-col overflow-hidden bg-(--race) text-(--on-race) transition-transform hover:-translate-y-1"
        >
            <div className="flex items-start justify-between gap-4 p-6 pb-0">
                <div>
                    <p className="eyebrow">{formatSchedule(race)}</p>
                    <h3 className="display mt-2 text-5xl">{race.name}</h3>
                </div>
                {race.distance_km !== null && (
                    <p className="display shrink-0 text-right text-6xl leading-none">
                        {formatDistance(race.distance_km)}
                        <span className="block text-2xl">km</span>
                    </p>
                )}
            </div>

            <p className="mt-3 grow px-6 text-lg">{race.tagline}</p>

            <div className="mt-6 flex items-end justify-between gap-4 pr-6">
                {race.logo_url ? (
                    <img
                        src={race.logo_url}
                        alt=""
                        loading="lazy"
                        className="h-36 w-28 -rotate-3 bg-white object-contain p-1.5 transition-transform group-hover:rotate-0"
                    />
                ) : (
                    <span />
                )}
                <span className="eyebrow mb-6 inline-flex items-center gap-2">
                    Voir la course
                    <ArrowRightIcon />
                </span>
            </div>
        </Link>
    );
}

/** A race in a few square centimetres, for when several must fit in a small panel. */
export function RaceTile({ race }: { race: RaceSummary }) {
    return (
        <Link
            href={`/courses/${race.slug}`}
            style={{ '--race': race.color, '--on-race': readableOn(race.color) } as CSSProperties}
            className="flex h-full items-center gap-2.5 bg-(--race) p-2 text-(--on-race) transition-transform hover:-translate-y-0.5 sm:flex-col sm:items-start sm:gap-2 sm:p-2.5"
        >
            {race.logo_url && (
                <img
                    src={race.logo_url}
                    alt=""
                    loading="lazy"
                    className="h-11 w-9 shrink-0 -rotate-3 bg-white object-contain p-0.5 sm:h-14 sm:w-11"
                />
            )}
            <span className="flex flex-col gap-0.5 sm:gap-2">
                <span className="display text-xl sm:text-2xl">{race.name}</span>
                {race.distance_km !== null && (
                    <span className="eyebrow text-xs">{formatDistance(race.distance_km)} km</span>
                )}
            </span>
        </Link>
    );
}

export function formatDistance(km: number) {
    return km.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
}

export function formatSchedule(race: Pick<RaceSummary, 'day' | 'start_time'>) {
    const day = race.day ? DAY_LABELS[race.day] : 'Jour à confirmer';

    return race.start_time ? `${day} · ${race.start_time}` : day;
}
