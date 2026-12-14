import { Link, usePage } from '@inertiajs/react';
import type { CSSProperties } from 'react';

import { ButtonLink } from '../../components/ButtonLink';
import { PageHeader } from '../../components/PageHeader';
import { SiteLayout } from '../../layouts/SiteLayout';
import { readableOn } from '../../lib/colors';
import { DAY_LABELS } from '../../types';
import type { Day, ProgramEntry, SharedProps } from '../../types';

interface Props {
    day: Day;
    entries: ProgramEntry[];
}

const DAY_SLUGS: Record<Day, string> = { saturday: 'samedi', sunday: 'dimanche' };

export default function Show({ day, entries }: Props) {
    const { site } = usePage<SharedProps>().props;
    const otherDay: Day = day === 'saturday' ? 'sunday' : 'saturday';
    const title = `Programme du ${DAY_LABELS[day].toLowerCase()}`;

    return (
        <SiteLayout>
            <PageHeader eyebrow="Inscription" title={title}>
                <Link
                    href={`/programme/${DAY_SLUGS[otherDay]}`}
                    className="eyebrow inline-flex min-h-11 items-center underline underline-offset-4 hover:text-brand-bright"
                >
                    Voir le programme du {DAY_LABELS[otherDay].toLowerCase()}
                </Link>
            </PageHeader>

            <section className="mx-auto max-w-4xl px-5 pb-20 lg:px-8">
                {entries.length === 0 ? (
                    <p className="border border-ink-line bg-ink-soft p-8 text-xl text-paper-dim">
                        Le programme de cette journée sera annoncé bientôt.
                    </p>
                ) : (
                    <ol className="border-t border-ink-line">
                        {entries.map((entry) => (
                            <li
                                key={entry.id}
                                className="grid gap-x-8 gap-y-2 border-b border-ink-line py-6 sm:grid-cols-[7rem_1fr]"
                            >
                                <p className="display text-5xl text-brand-bright tabular-nums">{entry.starts_at}</p>
                                <div className="flex flex-col items-start gap-2">
                                    <h2 className="display text-3xl">{entry.title}</h2>
                                    {entry.description && <p className="text-lg text-paper-dim">{entry.description}</p>}
                                    {entry.race && (
                                        <Link
                                            href={`/courses/${entry.race.slug}`}
                                            style={
                                                {
                                                    '--race': entry.race.color,
                                                    '--on-race': readableOn(entry.race.color),
                                                } as CSSProperties
                                            }
                                            className="eyebrow mt-1 inline-flex min-h-11 items-center bg-(--race) px-4 text-sm text-(--on-race)"
                                        >
                                            {entry.race.name}
                                        </Link>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ol>
                )}

                <ButtonLink href={site.registration_url} className="mt-10">
                    S’inscrire sur Klikego
                </ButtonLink>
            </section>
        </SiteLayout>
    );
}
