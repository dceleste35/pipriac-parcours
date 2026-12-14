import { Head } from '@inertiajs/react';

import { ExternalIcon } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { SiteLayout } from '../../layouts/SiteLayout';
import type { AlbumSummary, PageContent } from '../../types';

interface Props {
    page: PageContent;
    albums: AlbumSummary[];
}

export default function Index({ page, albums }: Props) {
    return (
        <SiteLayout>
            <Head title={`${page.title} — La Perdrilaise`} />
            <PageHeader title={page.title} intro={page.intro} />

            <section className="mx-auto max-w-7xl px-5 pb-20 lg:px-8">
                {albums.length === 0 ? (
                    <p className="border border-ink-line bg-ink-soft p-8 text-xl text-paper-dim">
                        Les photos arrivent bientôt.
                    </p>
                ) : (
                    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {albums.map((album) => (
                            <li key={album.id}>
                                <AlbumCard album={album} />
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </SiteLayout>
    );
}

function AlbumCard({ album }: { album: AlbumSummary }) {
    const content = (
        <>
            <div className="flex aspect-4/3 items-center justify-center overflow-hidden bg-ink-soft">
                {album.cover_url ? (
                    <img
                        src={album.cover_url}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                ) : (
                    <span className="display text-8xl text-ink-line">{album.year}</span>
                )}
            </div>
            <div className="flex items-start justify-between gap-4 pt-4">
                <div>
                    <p className="eyebrow text-brand-bright">{album.year}</p>
                    <h2 className="display text-3xl">{album.title}</h2>
                    {album.credit && <p className="mt-1 text-paper-dim">Photos : {album.credit}</p>}
                </div>
                {album.url && <ExternalIcon className="mt-2 shrink-0" />}
            </div>
        </>
    );

    if (!album.url) {
        return <div className="group block">{content}</div>;
    }

    return (
        <a href={album.url} target="_blank" rel="noreferrer" className="group block">
            {content}
        </a>
    );
}
