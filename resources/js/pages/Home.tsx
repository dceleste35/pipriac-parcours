import { Link, usePage } from '@inertiajs/react';

import logo from '../../images/logo-perdrilaise.webp';
import { ButtonLink } from '../components/ButtonLink';
import { Countdown } from '../components/Countdown';
import { ArrowDownIcon, ArrowRightIcon } from '../components/icons';
import { LogoCard } from '../components/LogoCard';
import { RaceCard, RaceTile } from '../components/RaceCard';
import { RunnerView, useImmersive } from '../components/RunnerView';
import { Slash } from '../components/Slash';
import { formatEventDate } from '../lib/dates';
import { SiteLayout } from '../layouts/SiteLayout';
import type { PartnerSummary, RaceSummary, RunnerCourse, SharedProps } from '../types';

interface Props {
    races: RaceSummary[];
    partners: PartnerSummary[];
    runner_course: RunnerCourse | null;
}

const FIGURES = [
    { value: '120', label: 'bénévoles le jour J' },
    { value: '29’54', label: 'record du 10 km' },
    { value: '800 €', label: 'remis à L’étoile de Marin en 2026' },
];

const BIB_TILTS = ['-rotate-2', 'rotate-1', '-rotate-1'];

export default function Home({ races, partners, runner_course }: Props) {
    return (
        <SiteLayout>
            <RunnerView
                course={runner_course}
                flags={races.map(({ name, color, logo_url }) => ({ name, color, logo: logo_url }))}
                skipTo="chiffres"
                stages={[
                    { id: 'depart', label: 'Départ', content: <Opening course={runner_course} /> },
                    { id: 'courses', label: 'Les courses', prop: 'flags', content: <Races races={races} /> },
                    { id: 'solidarite', label: 'Solidarité', prop: 'lanterns', content: <Solidarity /> },
                    { id: 'benevoles', label: 'Bénévoles', prop: 'refreshments', content: <Volunteers /> },
                    { id: 'inscription', label: 'Inscription', content: <Registration /> },
                ]}
            />

            <section id="chiffres" className="mx-auto max-w-7xl scroll-mt-18 px-5 pt-6 pb-20 lg:px-8">
                <h2 className="eyebrow text-paper-dim">La Perdrilaise en chiffres</h2>
                {/* Pinned like race bibs: what the event adds up to, once the run is over. */}
                <dl className="mt-8 grid gap-8 sm:grid-cols-3 sm:gap-6 lg:gap-10">
                    {FIGURES.map((figure, index) => (
                        <div
                            key={figure.label}
                            className={`relative flex flex-col-reverse gap-2 bg-paper px-6 pt-9 pb-7 text-ink shadow-[8px_8px_0_rgba(0,0,0,0.4)] ${BIB_TILTS[index % BIB_TILTS.length]}`}
                        >
                            {['left-4', 'right-4'].map((side) => (
                                <span
                                    key={side}
                                    aria-hidden="true"
                                    className={`absolute top-3 h-2.5 w-2.5 rounded-full bg-ink ${side}`}
                                />
                            ))}
                            <dt className="text-lg">{figure.label}</dt>
                            <dd className="display text-7xl text-brand lg:text-8xl">{figure.value}</dd>
                        </div>
                    ))}
                </dl>
            </section>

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

/*
 * The stages of the run. Each one is a section of the page: laid out as a panel over the 3D scene when the run
 * is on, and as the full-width section it has always been when it is not.
 */

function Opening({ course }: { course: RunnerCourse | null }) {
    const { site } = usePage<SharedProps>().props;
    const immersive = useImmersive();

    return (
        <section
            className={
                immersive
                    ? 'flex flex-col items-start gap-5 lg:max-w-3xl lg:gap-6'
                    : 'mx-auto grid max-w-7xl items-center gap-12 px-5 pt-12 pb-16 lg:grid-cols-[1.25fr_1fr] lg:px-8 lg:pt-20 lg:pb-24'
            }
        >
            <div className={`flex flex-col items-start ${immersive ? 'gap-3.5 sm:gap-5 lg:gap-6' : 'gap-7'}`}>
                <p
                    className={`eyebrow ${immersive ? 'bg-ink px-3 py-1.5 text-xs text-paper sm:text-[0.95rem]' : 'text-brand-bright'}`}
                >
                    {site.edition}ᵉ édition · {formatEventDate(site.event_date)} · {site.event_place}
                </p>
                <h1
                    className={`display ${immersive ? 'text-5xl drop-shadow-[0_2px_14px_rgba(13,13,15,0.55)] sm:text-8xl xl:text-9xl' : 'text-7xl sm:text-8xl lg:text-9xl'}`}
                >
                    Solidaire.
                    <br />
                    Sportif.
                    <br />
                    <span className={`band bg-paper text-brand ${immersive ? 'mt-3 sm:mt-5' : 'mt-5'}`}>Festif.</span>
                </h1>
                <p className={`max-w-xl ${immersive ? 'text-base text-paper sm:text-xl' : 'text-xl text-paper-dim'}`}>
                    La Perdrilaise revient à Pipriac : des courses pour tous, des enfants aux traileurs, et une journée
                    de fête au profit de causes solidaires.
                </p>
                <div className="flex flex-wrap gap-3 sm:gap-4">
                    <ButtonLink
                        href={site.registration_url}
                        className={immersive ? 'min-h-11 px-4 py-2 text-lg sm:min-h-12 sm:px-6 sm:py-3 sm:text-xl' : ''}
                    >
                        S’inscrire
                        <ArrowRightIcon />
                    </ButtonLink>
                    <ButtonLink
                        href="/programme/samedi"
                        variant={immersive ? 'light' : 'outline'}
                        className={immersive ? 'min-h-11 px-4 py-2 text-lg sm:min-h-12 sm:px-6 sm:py-3 sm:text-xl' : ''}
                    >
                        Voir le programme
                    </ButtonLink>
                </div>
                {immersive && (
                    <p className="eyebrow flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-paper">
                        <span className="inline-flex items-center gap-1.5">
                            <ArrowDownIcon width={16} height={16} />
                            Faites défiler pour courir
                        </span>
                        {course && (
                            <span>
                                Sur le parcours :{' '}
                                <Link href={`/courses/${course.race.slug}`} className="underline underline-offset-4">
                                    {course.race.name}
                                </Link>
                            </span>
                        )}
                    </p>
                )}
            </div>

            {!immersive && (
                <LogoCard
                    src={logo}
                    alt="Logo de La Perdrilaise : un coureur souriant devant un toit rouge"
                    tilt="right"
                    className="mx-auto w-full max-w-sm"
                />
            )}
        </section>
    );
}

function Races({ races }: { races: RaceSummary[] }) {
    const immersive = useImmersive();
    const intro = 'Choisissez votre dossard. Chaque course a sa couleur, son parcours et son ambiance.';

    if (immersive) {
        return (
            <section className="bg-paper p-4 text-ink shadow-2xl sm:p-7 lg:max-w-xl">
                <h2 className="band bg-ink text-3xl text-paper sm:text-5xl">Les courses</h2>
                <p className="mt-3 text-base sm:mt-5 sm:text-lg">{intro}</p>
                <ul className="mt-3 grid grid-cols-2 gap-2 sm:mt-5 sm:grid-cols-3">
                    {races.map((race) => (
                        <li key={race.slug}>
                            <RaceTile race={race} />
                        </li>
                    ))}
                </ul>
            </section>
        );
    }

    return (
        <>
            <Slash className="text-paper" />
            <section className="bg-paper text-ink">
                <div className="mx-auto max-w-7xl px-5 pt-10 pb-20 lg:px-8">
                    <h2 className="band bg-ink text-5xl text-paper sm:text-6xl">Les courses</h2>
                    <p className="mt-8 max-w-2xl text-xl">{intro}</p>
                    <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                        {races.map((race) => (
                            <RaceCard key={race.slug} race={race} />
                        ))}
                    </div>
                </div>
            </section>
            <Slash className="bg-paper text-ink" flip />
        </>
    );
}

function Solidarity() {
    const immersive = useImmersive();

    return (
        <section
            className={
                immersive
                    ? 'flex flex-col gap-3 shadow-2xl lg:max-w-lg'
                    : 'mx-auto grid max-w-7xl gap-6 px-5 py-16 lg:grid-cols-2 lg:px-8'
            }
        >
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
    );
}

function Volunteers() {
    const immersive = useImmersive();
    const title = '120 bénévoles. Et pourquoi pas vous ?';
    const text = 'Signaleurs, ravitaillements, accueil des coureurs : sans eux, rien ne serait possible.';
    const join = (
        <ButtonLink href="/association/nous-rejoindre">
            Nous rejoindre
            <ArrowRightIcon />
        </ButtonLink>
    );

    if (immersive) {
        return (
            <section className="flex flex-col items-start gap-5 bg-paper p-6 text-ink shadow-2xl sm:p-8 lg:max-w-lg">
                <h2 className="display text-5xl sm:text-6xl">{title}</h2>
                <p className="text-lg">{text}</p>
                {join}
            </section>
        );
    }

    return (
        <>
            <Slash className="text-paper" />
            <section className="bg-paper text-ink">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-8 px-5 pt-6 pb-16 lg:px-8">
                    <div className="max-w-2xl">
                        <h2 className="display text-6xl sm:text-7xl">{title}</h2>
                        <p className="mt-4 text-xl">{text}</p>
                    </div>
                    {join}
                </div>
            </section>
            <Slash className="bg-paper text-ink" flip />
        </>
    );
}

function Registration() {
    const { site } = usePage<SharedProps>().props;
    const immersive = useImmersive();

    return (
        <section
            className={
                immersive
                    ? 'flex flex-col items-start gap-6 border border-ink-line bg-ink/90 p-6 shadow-2xl backdrop-blur-sm sm:p-8 lg:max-w-lg'
                    : 'mx-auto flex max-w-7xl flex-col items-start gap-7 px-5 pt-16 lg:px-8'
            }
        >
            <p className="eyebrow text-brand-bright">
                {site.edition}ᵉ édition · {formatEventDate(site.event_date)} · {site.event_place}
            </p>
            <h2 className="band bg-paper text-4xl text-ink sm:text-5xl">Inscription</h2>
            <Countdown date={site.event_date} compact={immersive} />
            <div className="flex flex-wrap gap-3 sm:gap-4">
                <ButtonLink href={site.registration_url} className="px-5 sm:px-6">
                    S’inscrire
                    <ArrowRightIcon />
                </ButtonLink>
                <ButtonLink href="/programme/samedi" variant="outline" className="px-5 sm:px-6">
                    Voir le programme
                </ButtonLink>
            </div>
        </section>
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
    const immersive = useImmersive();

    return (
        <Link
            href={href}
            className={`group flex flex-col text-white ${immersive ? 'gap-1.5 p-4 sm:gap-2 sm:p-6' : 'gap-3 p-8'} ${className}`}
        >
            <p className="eyebrow">{eyebrow}</p>
            <h3 className={`display ${immersive ? 'text-2xl sm:text-4xl' : 'text-5xl'}`}>{title}</h3>
            <p className={immersive ? 'text-sm sm:text-base' : 'max-w-lg text-lg'}>{text}</p>
            <span className="eyebrow mt-2 inline-flex items-center gap-2">
                En savoir plus
                <ArrowRightIcon className="transition-transform group-hover:translate-x-1" />
            </span>
        </Link>
    );
}
