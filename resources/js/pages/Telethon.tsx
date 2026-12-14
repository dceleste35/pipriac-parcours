import { Head } from '@inertiajs/react';

import logo from '../../images/logo-telethon.webp';
import { LogoCard } from '../components/LogoCard';
import { Prose } from '../components/Prose';
import { Slash } from '../components/Slash';
import { SiteLayout } from '../layouts/SiteLayout';
import type { PageContent } from '../types';

interface Props {
    page: PageContent;
}

export default function Telethon({ page }: Props) {
    return (
        <SiteLayout>
            <Head title={`${page.title} — La Perdrilaise`} />

            <section className="bg-telethon text-white">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pt-12 pb-10 lg:grid-cols-[1.4fr_1fr] lg:px-8 lg:pt-16">
                    <div className="flex flex-col items-start gap-6">
                        <p className="eyebrow text-telethon-sun">Solidarité</p>
                        <h1 className="band bg-telethon-sun text-6xl text-ink sm:text-8xl">{page.title}</h1>
                        {page.intro && <p className="mt-2 max-w-xl text-2xl">{page.intro}</p>}
                    </div>
                    <LogoCard
                        src={logo}
                        alt="Logo de la course du Téléthon"
                        tilt="right"
                        className="mx-auto w-full max-w-xs"
                    />
                </div>
                <Slash className="text-ink" />
            </section>

            <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
                <Prose text={page.body} />
            </section>
        </SiteLayout>
    );
}
