import { Head, Link } from '@inertiajs/react';

import { AdminLayout } from '../../layouts/AdminLayout';

interface Props {
    races: number;
    program_items: number;
    partners: number;
    albums: number;
}

export default function Dashboard({ races, program_items, partners, albums }: Props) {
    const sections = [
        { href: '/admin/races', title: 'Courses', count: races, text: 'Infos, logo et parcours GPX de chaque course.' },
        {
            href: '/admin/program-items',
            title: 'Programme',
            count: program_items,
            text: 'Les horaires du samedi et du dimanche.',
        },
        {
            href: '/admin/partners',
            title: 'Partenaires',
            count: partners,
            text: 'Les partenaires et les causes soutenues.',
        },
        { href: '/admin/albums', title: 'Galerie', count: albums, text: 'Les albums photo de chaque édition.' },
        { href: '/admin/pages', title: 'Pages', count: null, text: 'Les textes : inscription, association, Téléthon.' },
    ];

    return (
        <AdminLayout title="Tableau de bord">
            <Head title="Administration — La Perdrilaise" />

            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {sections.map((section) => (
                    <li key={section.href}>
                        <Link
                            href={section.href}
                            className="flex h-full flex-col gap-2 border border-ink-line bg-ink-soft p-6 hover:border-brand-bright"
                        >
                            <span className="flex items-baseline justify-between gap-4">
                                <span className="display text-3xl">{section.title}</span>
                                {section.count !== null && (
                                    <span className="display text-3xl text-brand-bright">{section.count}</span>
                                )}
                            </span>
                            <span className="text-paper-dim">{section.text}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </AdminLayout>
    );
}
