import { EmptyState } from '../../components/EmptyState';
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
            <PageHeader title={page.title} intro={page.intro} tone="paper" />

            <section className="mx-auto max-w-7xl px-5 pt-12 pb-20 lg:px-8">
                {albums.length === 0 ? (
                    <EmptyState title="Photos à venir" text="Les photos arrivent bientôt." />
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
            <div className="relative flex aspect-4/3 items-center justify-center overflow-hidden bg-brand">
                {album.cover_url ? (
                    <img
                        src={album.cover_url}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                ) : (
                    // No cover yet: the album's year on the event's red, rather than an empty frame.
                    <>
                        <span
                            aria-hidden="true"
                            className="absolute inset-0 bg-[repeating-linear-gradient(-55deg,transparent_0_28px,rgba(0,0,0,0.12)_28px_56px)]"
                        />
                        <span className="display relative -rotate-4 bg-paper px-5 py-2 text-7xl text-brand transition-transform duration-500 group-hover:rotate-0">
                            {album.year}
                        </span>
                    </>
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
