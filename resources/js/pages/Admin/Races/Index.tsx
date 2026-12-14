import { Head } from '@inertiajs/react';

import { EditLink, NewLink } from '../../../components/admin/fields';
import { formatDistance, formatSchedule } from '../../../components/RaceCard';
import { AdminLayout } from '../../../layouts/AdminLayout';
import type { RaceSummary } from '../../../types';

export default function Index({ races }: { races: RaceSummary[] }) {
    return (
        <AdminLayout title="Courses" actions={<NewLink href="/admin/races/create">Nouvelle course</NewLink>}>
            <Head title="Courses — Administration" />

            {races.length === 0 ? (
                <p className="text-lg text-paper-dim">Aucune course pour l’instant.</p>
            ) : (
                <ul className="border-t border-ink-line">
                    {races.map((race) => (
                        <li
                            key={race.slug}
                            className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-ink-line py-4"
                        >
                            <span
                                aria-hidden="true"
                                className="h-10 w-3 shrink-0"
                                style={{ backgroundColor: race.color }}
                            />
                            <span className="display min-w-40 grow text-3xl">{race.name}</span>
                            <span className="text-paper-dim">{formatSchedule(race)}</span>
                            <span className="w-20 text-right">
                                {race.distance_km !== null ? `${formatDistance(race.distance_km)} km` : '—'}
                            </span>
                            <EditLink href={`/admin/races/${race.slug}/edit`} label={`Modifier ${race.name}`} />
                        </li>
                    ))}
                </ul>
            )}
        </AdminLayout>
    );
}
