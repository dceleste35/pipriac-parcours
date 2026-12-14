import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import logo from '../../images/logo-perdrilaise.webp';
import { ButtonLink } from '../components/ButtonLink';
import { ChevronDownIcon, CloseIcon, InstagramIcon, MenuIcon } from '../components/icons';
import { Slash } from '../components/Slash';
import type { SharedProps } from '../types';

interface NavLink {
    label: string;
    href: string;
}

interface NavGroup {
    label: string;
    items: NavLink[];
}

type NavEntry = NavLink | NavGroup;

const NAV: NavEntry[] = [
    {
        label: 'Inscription',
        items: [
            { label: 'S’inscrire', href: '/inscription' },
            { label: 'Programme du samedi', href: '/programme/samedi' },
            { label: 'Programme du dimanche', href: '/programme/dimanche' },
        ],
    },
    {
        label: 'L’association',
        items: [
            { label: 'Nos partenaires', href: '/association/partenaires' },
            { label: 'Nous les soutenons', href: '/association/nous-les-soutenons' },
            { label: 'Qui sommes-nous ?', href: '/association/qui-sommes-nous' },
            { label: 'Nous rejoindre', href: '/association/nous-rejoindre' },
        ],
    },
    { label: 'Téléthon', href: '/telethon' },
    { label: 'Galerie', href: '/galerie' },
];

export function SiteLayout({ children }: { children: ReactNode }) {
    const { site } = usePage<SharedProps>().props;

    return (
        <div className="flex min-h-screen flex-col">
            <a
                href="#contenu"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-paper focus:px-4 focus:py-2 focus:text-ink"
            >
                Aller au contenu
            </a>

            <Header registrationUrl={site.registration_url} />

            <main id="contenu" className="grow">
                {children}
            </main>

            <Footer instagramUrl={site.instagram_url} registrationUrl={site.registration_url} />
        </div>
    );
}

function Header({ registrationUrl }: { registrationUrl: string }) {
    const [openGroup, setOpenGroup] = useState<string | null>(null);
    const [mobileOpen, setMobileOpen] = useState(false);
    const headerRef = useRef<HTMLElement>(null);

    useEffect(() => {
        const close = () => {
            setOpenGroup(null);
            setMobileOpen(false);
        };
        const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close();
        const onPointer = (event: PointerEvent) => {
            if (!headerRef.current?.contains(event.target as Node)) setOpenGroup(null);
        };

        document.addEventListener('keydown', onKey);
        document.addEventListener('pointerdown', onPointer);
        const stopListening = router.on('navigate', close);

        return () => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('pointerdown', onPointer);
            stopListening();
        };
    }, []);

    return (
        <header ref={headerRef} className="sticky top-0 z-40 border-b border-ink-line bg-ink/95 backdrop-blur">
            <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-5 lg:px-8">
                <Link href="/" className="flex items-center gap-3">
                    <img
                        src={logo}
                        alt=""
                        width={40}
                        height={48}
                        className="h-12 w-10 rounded-sm bg-white object-contain p-0.5"
                    />
                    <span className="display text-2xl sm:text-3xl">La Perdrilaise</span>
                </Link>

                <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
                    {NAV.map((entry) =>
                        'items' in entry ? (
                            <div key={entry.label} className="relative">
                                <button
                                    type="button"
                                    aria-expanded={openGroup === entry.label}
                                    onClick={() => setOpenGroup(openGroup === entry.label ? null : entry.label)}
                                    className="eyebrow flex min-h-11 items-center gap-1 px-3 hover:text-brand-bright"
                                >
                                    {entry.label}
                                    <ChevronDownIcon width={16} height={16} />
                                </button>
                                {openGroup === entry.label && (
                                    <ul className="absolute top-full left-0 min-w-64 border border-ink-line bg-ink-soft py-2 shadow-2xl">
                                        {entry.items.map((item) => (
                                            <li key={item.href}>
                                                <Link
                                                    href={item.href}
                                                    className="block px-4 py-3 font-medium hover:bg-ink hover:text-brand-bright"
                                                >
                                                    {item.label}
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        ) : (
                            <Link
                                key={entry.href}
                                href={entry.href}
                                className="eyebrow flex min-h-11 items-center px-3 hover:text-brand-bright"
                            >
                                {entry.label}
                            </Link>
                        ),
                    )}
                    <ButtonLink href={registrationUrl} className="ml-3 min-h-11 px-5 py-2 text-lg">
                        S’inscrire
                    </ButtonLink>
                </nav>

                <button
                    type="button"
                    aria-expanded={mobileOpen}
                    aria-controls="navigation-mobile"
                    aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
                    onClick={() => setMobileOpen(!mobileOpen)}
                    className="flex h-11 w-11 items-center justify-center lg:hidden"
                >
                    {mobileOpen ? <CloseIcon width={26} height={26} /> : <MenuIcon width={26} height={26} />}
                </button>
            </div>

            {mobileOpen && (
                <nav
                    id="navigation-mobile"
                    aria-label="Navigation principale"
                    className="max-h-[calc(100vh-4.5rem)] overflow-y-auto border-t border-ink-line px-5 pb-8 lg:hidden"
                >
                    {NAV.map((entry) =>
                        'items' in entry ? (
                            <div key={entry.label} className="border-b border-ink-line py-4">
                                <p className="eyebrow text-paper-dim">{entry.label}</p>
                                <ul className="mt-1">
                                    {entry.items.map((item) => (
                                        <li key={item.href}>
                                            <Link href={item.href} className="display block py-2 text-2xl">
                                                {item.label}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ) : (
                            <Link
                                key={entry.href}
                                href={entry.href}
                                className="display block border-b border-ink-line py-4 text-2xl"
                            >
                                {entry.label}
                            </Link>
                        ),
                    )}
                    <ButtonLink href={registrationUrl} className="mt-6 w-full justify-center">
                        S’inscrire
                    </ButtonLink>
                </nav>
            )}
        </header>
    );
}

function Footer({ instagramUrl, registrationUrl }: { instagramUrl: string; registrationUrl: string }) {
    return (
        <footer id="pied-de-page" className="relative z-10 mt-auto">
            <Slash className="text-brand" />
            <div className="bg-brand text-white">
                <div className="mx-auto grid max-w-7xl gap-10 px-5 pt-8 pb-12 lg:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
                    <div>
                        <p className="display text-5xl sm:text-6xl">La Perdrilaise</p>
                        <p className="mt-3 max-w-sm text-lg">
                            Un événement solidaire, sportif et festif à Pipriac (35).
                        </p>
                        <a
                            href={instagramUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4"
                        >
                            <InstagramIcon />
                            @la_perdrilaise
                        </a>
                    </div>

                    {NAV.filter((entry): entry is NavGroup => 'items' in entry).map((group) => (
                        <div key={group.label}>
                            <p className="eyebrow">{group.label}</p>
                            <ul className="mt-3 space-y-2">
                                {group.items.map((item) => (
                                    <li key={item.href}>
                                        <Link href={item.href} className="underline-offset-4 hover:underline">
                                            {item.label}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>

                <div className="border-t border-white/25">
                    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-sm lg:px-8">
                        <p>© La Perdrilaise</p>
                        <div className="flex flex-wrap gap-x-6 gap-y-2">
                            <Link href="/telethon" className="underline-offset-4 hover:underline">
                                Téléthon
                            </Link>
                            <Link href="/galerie" className="underline-offset-4 hover:underline">
                                Galerie
                            </Link>
                            <a
                                href={registrationUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="underline-offset-4 hover:underline"
                            >
                                Inscriptions sur Klikego
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </footer>
    );
}
