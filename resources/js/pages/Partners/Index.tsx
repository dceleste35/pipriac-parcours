import { Head } from '@inertiajs/react';

import { ExternalIcon } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { SiteLayout } from '../../layouts/SiteLayout';
import type { PageContent, PartnerSummary } from '../../types';

interface Props {
    page: PageContent;
    partners: PartnerSummary[];
}

export default function Index({ page, partners }: Props) {
    return (
        <SiteLayout>
            <Head title={`${page.title} — La Perdrilaise`} />
            <PageHeader eyebrow="L’association" title={page.title} intro={page.intro} />

            <section className="mx-auto max-w-7xl px-5 pb-20 lg:px-8">
                {partners.length === 0 ? (
                    <p className="border border-ink-line bg-ink-soft p-8 text-xl text-paper-dim">
                        Cette page sera complétée bientôt.
                    </p>
                ) : (
                    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {partners.map((partner) => (
                            <li key={partner.id} className="flex flex-col border border-ink-line bg-ink-soft">
                                <div className="flex aspect-3/2 items-center justify-center bg-white p-6">
                                    {partner.logo_url ? (
                                        <img
                                            src={partner.logo_url}
                                            alt=""
                                            loading="lazy"
                                            className="max-h-full max-w-full object-contain"
                                        />
                                    ) : (
                                        <span className="display text-center text-3xl text-ink">{partner.name}</span>
                                    )}
                                </div>
                                <div className="flex grow flex-col items-start gap-2 p-6">
                                    <h2 className="display text-3xl">{partner.name}</h2>
                                    {partner.description && (
                                        <p className="text-lg text-paper-dim">{partner.description}</p>
                                    )}
                                    {partner.url && (
                                        <a
                                            href={partner.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="eyebrow mt-auto inline-flex min-h-11 items-center gap-2 text-sm hover:text-brand-bright"
                                        >
                                            Visiter le site
                                            <ExternalIcon width={16} height={16} />
                                        </a>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </SiteLayout>
    );
}
