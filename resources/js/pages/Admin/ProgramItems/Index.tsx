import { Head } from '@inertiajs/react';

import { EditLink, NewLink } from '../../../components/admin/fields';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { DAY_LABELS } from '../../../types';
import type { Day, ProgramEntry } from '../../../types';

const DAYS: Day[] = ['saturday', 'sunday'];

export default function Index({ entries }: { entries: ProgramEntry[] }) {
    return (
        <AdminLayout
            title="Programme"
            actions={<NewLink href="/admin/program-items/create">Ajouter un moment</NewLink>}
        >
            <Head title="Programme — Administration" />

            <div className="grid gap-12 lg:grid-cols-2">
                {DAYS.map((day) => {
                    const ofDay = entries.filter((entry) => entry.day === day);

                    return (
                        <section key={day}>
                            <h2 className="display text-3xl">{DAY_LABELS[day]}</h2>
                            {ofDay.length === 0 ? (
                                <p className="mt-3 text-paper-dim">Rien de prévu pour l’instant.</p>
                            ) : (
                                <ul className="mt-3 border-t border-ink-line">
                                    {ofDay.map((entry) => (
                                        <li
                                            key={entry.id}
                                            className="flex items-center gap-4 border-b border-ink-line py-3"
                                        >
                                            <span className="display w-16 text-2xl text-brand-bright tabular-nums">
                                                {entry.starts_at}
                                            </span>
                                            <span className="grow">
                                                {entry.title}
                                                {entry.race && (
                                                    <span className="block text-sm text-paper-dim">
                                                        {entry.race.name}
                                                    </span>
                                                )}
                                            </span>
                                            <EditLink
                                                href={`/admin/program-items/${entry.id}/edit`}
                                                label={`Modifier ${entry.title}`}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    );
                })}
            </div>
        </AdminLayout>
    );
}
