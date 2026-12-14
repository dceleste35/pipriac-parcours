import { Head } from '@inertiajs/react';

import { EditLink, NewLink } from '../../../components/admin/fields';
import { AdminLayout } from '../../../layouts/AdminLayout';
import type { PartnerKind, PartnerSummary } from '../../../types';

const KINDS: { kind: PartnerKind; title: string; empty: string }[] = [
    { kind: 'partner', title: 'Nos partenaires', empty: 'Aucun partenaire pour l’instant.' },
    { kind: 'supported', title: 'Nous les soutenons', empty: 'Aucune cause soutenue pour l’instant.' },
];

export default function Index({ partners }: { partners: PartnerSummary[] }) {
    return (
        <AdminLayout title="Partenaires" actions={<NewLink href="/admin/partners/create">Nouvelle fiche</NewLink>}>
            <Head title="Partenaires — Administration" />

            <div className="grid gap-12 lg:grid-cols-2">
                {KINDS.map(({ kind, title, empty }) => {
                    const ofKind = partners.filter((partner) => partner.kind === kind);

                    return (
                        <section key={kind}>
                            <h2 className="display text-3xl">{title}</h2>
                            {ofKind.length === 0 ? (
                                <p className="mt-3 text-paper-dim">{empty}</p>
                            ) : (
                                <ul className="mt-3 border-t border-ink-line">
                                    {ofKind.map((partner) => (
                                        <li
                                            key={partner.id}
                                            className="flex items-center gap-4 border-b border-ink-line py-3"
                                        >
                                            {partner.logo_url ? (
                                                <img
                                                    src={partner.logo_url}
                                                    alt=""
                                                    className="h-12 w-16 shrink-0 bg-white object-contain p-1"
                                                />
                                            ) : (
                                                <span aria-hidden="true" className="h-12 w-16 shrink-0 bg-ink-soft" />
                                            )}
                                            <span className="grow">{partner.name}</span>
                                            <EditLink
                                                href={`/admin/partners/${partner.id}/edit`}
                                                label={`Modifier ${partner.name}`}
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
