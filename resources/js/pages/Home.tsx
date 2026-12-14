import { Head, Link, usePage } from '@inertiajs/react';

import logo from '../../images/logo-perdrilaise.webp';
import { ButtonLink } from '../components/ButtonLink';
import { Countdown } from '../components/Countdown';
import { ArrowRightIcon } from '../components/icons';
import { LogoCard } from '../components/LogoCard';
import { RaceCard } from '../components/RaceCard';
import { Slash } from '../components/Slash';
import { formatEventDate } from '../lib/dates';
import { SiteLayout } from '../layouts/SiteLayout';
import type { PartnerSummary, RaceSummary, SharedProps } from '../types';

interface Props {
    races: RaceSummary[];
    partners: PartnerSummary[];
}

const FIGURES = [
    { value: '120', label: 'bénévoles le jour J' },
    { value: '29’54', label: 'record du 10 km' },
    { value: '800 €', label: 'remis à L’étoile de Marin en 2026' },
];

export default function Home({ races, partners }: Props) {
    const { site } = usePage<SharedProps>().props;

    return (
        <SiteLayout>
            <Head title="La Perdrilaise — courses solidaires à Pipriac" />

            <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pt-12 pb-16 lg:grid-cols-[1.25fr_1fr] lg:px-8 lg:pt-20 lg:pb-24">
                <div className="flex flex-col items-start gap-7">
                    <p className="eyebrow text-brand-bright">
                        {site.edition}ᵉ édition · {formatEventDate(site.event_date)} · {site.event_place}
                    </p>
                    <h1 className="display text-7xl sm:text-8xl lg:text-9xl">
                        Solidaire.
                        <br />
                        Sportif.
                        <br />
                        <span className="band mt-5 bg-paper text-brand">Festif.</span>
                    </h1>
                    <p className="max-w-xl text-xl text-paper-dim">
                        La Perdrilaise revient à Pipriac : des courses pour tous, des enfants aux traileurs, et une
                        journée de fête au profit de causes solidaires.
                    </p>
                    <div className="flex flex-wrap gap-4">
                        <ButtonLink href={site.registration_url}>
                            S’inscrire
                            <ArrowRightIcon />
                        </ButtonLink>
                        <ButtonLink href="/programme/samedi" variant="outline">
                            Voir le programme
                        </ButtonLink>
                    </div>
                    <Countdown date={site.event_date} />
                </div>

                <LogoCard
                    src={logo}
                    alt="Logo de La Perdrilaise : un coureur souriant devant un toit rouge"
                    tilt="right"
                    className="mx-auto w-full max-w-sm"
                />
            </section>

            <Slash className="text-paper" />
            <section className="bg-paper text-ink">
                <div className="mx-auto max-w-7xl px-5 pt-10 pb-20 lg:px-8">
                    <h2 className="band bg-ink text-5xl text-paper sm:text-6xl">Les courses</h2>
                    <p className="mt-8 max-w-2xl text-xl">
                        Choisissez votre dossard. Chaque course a sa couleur, son parcours et son ambiance.
                    </p>
                    <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                        {races.map((race) => (
                            <RaceCard key={race.slug} race={race} />
                        ))}
                    </div>
                </div>
            </section>
            <Slash className="bg-paper text-ink" flip />

            <section className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
                <dl className="grid gap-10 sm:grid-cols-3">
                    {FIGURES.map((figure) => (
                        <div key={figure.label} className="flex flex-col-reverse gap-1">
                            <dt className="text-lg text-paper-dim">{figure.label}</dt>
                            <dd className="display text-7xl text-brand-bright lg:text-8xl">{figure.value}</dd>
                        </div>
                    ))}
                </dl>
            </section>

            <section className="mx-auto grid max-w-7xl gap-6 px-5 pb-20 lg:grid-cols-2 lg:px-8">
                <TeaserCard
                    href="/association/nous-les-soutenons"
                    eyebrow="Solidarité"
                    title="Chaque dossard compte"
                    text="Grâce à la 5ᵉ édition, 800 € ont été remis à L’étoile de Marin. Découvrez les causes que nous soutenons."
                    className="bg-ink-soft"
                />
                <TeaserCard
                    href="/telethon"
                    eyebrow="Téléthon"
                    title="On court aussi pour le Téléthon"
                    text="En décembre, La Perdrilaise organise une course et une marche au profit de l’AFM-Téléthon."
                    className="bg-telethon"
                />
            </section>

            <Slash className="text-paper" />
            <section className="bg-paper text-ink">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-8 px-5 pt-6 pb-16 lg:px-8">
                    <div className="max-w-2xl">
                        <h2 className="display text-6xl sm:text-7xl">120 bénévoles. Et pourquoi pas vous ?</h2>
                        <p className="mt-4 text-xl">
                            Signaleurs, ravitaillements, accueil des coureurs : sans eux, rien ne serait possible.
                        </p>
                    </div>
                    <ButtonLink href="/association/nous-rejoindre">
                        Nous rejoindre
                        <ArrowRightIcon />
                    </ButtonLink>
                </div>
            </section>
            <Slash className="bg-paper text-ink" flip />

            {partners.length > 0 && (
                <section className="mx-auto max-w-7xl px-5 pt-6 pb-16 lg:px-8">
                    <h2 className="eyebrow text-paper-dim">Ils nous soutiennent</h2>
                    <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                        {partners.map((partner) => (
                            <li key={partner.id} className="flex aspect-3/2 items-center justify-center bg-white p-4">
                                {partner.logo_url ? (
                                    <img
                                        src={partner.logo_url}
                                        alt={partner.name}
                                        loading="lazy"
                                        className="max-h-full max-w-full object-contain"
                                    />
                                ) : (
                                    <span className="display text-center text-xl text-ink">{partner.name}</span>
                                )}
                            </li>
                        ))}
                    </ul>
                    <Link
                        href="/association/partenaires"
                        className="eyebrow mt-6 inline-flex min-h-11 items-center gap-2 hover:text-brand-bright"
                    >
                        Tous nos partenaires
                        <ArrowRightIcon />
                    </Link>
                </section>
            )}
        </SiteLayout>
    );
}

interface TeaserProps {
    href: string;
    eyebrow: string;
    title: string;
    text: string;
    className: string;
}

function TeaserCard({ href, eyebrow, title, text, className }: TeaserProps) {
    return (
        <Link href={href} className={`group flex flex-col gap-3 p-8 text-white ${className}`}>
            <p className="eyebrow">{eyebrow}</p>
            <h3 className="display text-5xl">{title}</h3>
            <p className="max-w-lg text-lg">{text}</p>
            <span className="eyebrow mt-2 inline-flex items-center gap-2">
                En savoir plus
                <ArrowRightIcon className="transition-transform group-hover:translate-x-1" />
            </span>
        </Link>
    );
}
