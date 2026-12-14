import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

import type { SharedProps } from '../types';

const NAV = [
    { label: 'Tableau de bord', href: '/admin' },
    { label: 'Courses', href: '/admin/races' },
    { label: 'Programme', href: '/admin/program-items' },
    { label: 'Partenaires', href: '/admin/partners' },
    { label: 'Galerie', href: '/admin/albums' },
    { label: 'Pages', href: '/admin/pages' },
];

interface Props {
    title: string;
    /** Buttons shown beside the title, such as "Nouvelle course". */
    actions?: ReactNode;
    children: ReactNode;
}

export function AdminLayout({ title, actions, children }: Props) {
    const { status } = usePage<SharedProps>().props;
    const { url } = usePage();

    return (
        <div className="flex min-h-screen flex-col">
            <header className="border-b border-ink-line bg-ink-soft">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3">
                    <p className="display text-2xl">
                        La Perdrilaise <span className="text-paper-dim">· Administration</span>
                    </p>
                    <div className="flex items-center gap-5">
                        <Link href="/" className="underline-offset-4 hover:underline">
                            Voir le site
                        </Link>
                        <Link
                            href="/deconnexion"
                            method="post"
                            as="button"
                            className="min-h-11 border border-ink-line px-4 hover:bg-ink"
                        >
                            Se déconnecter
                        </Link>
                    </div>
                </div>
                <nav aria-label="Administration" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3">
                    {NAV.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={isCurrent(url, item.href) ? 'page' : undefined}
                            className="eyebrow flex min-h-11 shrink-0 items-center border-b-4 border-transparent px-3 text-sm hover:text-brand-bright aria-[current=page]:border-brand-bright"
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>
            </header>

            <main className="mx-auto w-full max-w-6xl grow px-5 py-10">
                {status && (
                    <p role="status" className="mb-8 border-l-4 border-emerald-400 bg-ink-soft px-4 py-3 text-lg">
                        {status}
                    </p>
                )}
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <h1 className="display text-5xl">{title}</h1>
                    {actions}
                </div>
                {children}
            </main>
        </div>
    );
}

function isCurrent(url: string, href: string) {
    const path = url.split('?')[0];

    return href === '/admin' ? path === '/admin' : path.startsWith(href);
}
