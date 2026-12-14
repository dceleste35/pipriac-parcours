import { Head } from '@inertiajs/react';

import { EditLink, NewLink } from '../../../components/admin/fields';
import { AdminLayout } from '../../../layouts/AdminLayout';
import type { AlbumSummary } from '../../../types';

export default function Index({ albums }: { albums: AlbumSummary[] }) {
    return (
        <AdminLayout title="Galerie" actions={<NewLink href="/admin/albums/create">Nouvel album</NewLink>}>
            <Head title="Galerie — Administration" />

            {albums.length === 0 ? (
                <p className="text-lg text-paper-dim">Aucun album pour l’instant.</p>
            ) : (
                <ul className="border-t border-ink-line">
                    {albums.map((album) => (
                        <li key={album.id} className="flex items-center gap-5 border-b border-ink-line py-3">
                            {album.cover_url ? (
                                <img src={album.cover_url} alt="" className="h-14 w-20 shrink-0 object-cover" />
                            ) : (
                                <span aria-hidden="true" className="h-14 w-20 shrink-0 bg-ink-soft" />
                            )}
                            <span className="display w-16 text-2xl text-brand-bright">{album.year}</span>
                            <span className="grow">
                                {album.title}
                                {!album.url && <span className="block text-sm text-paper-dim">Sans lien</span>}
                            </span>
                            <EditLink href={`/admin/albums/${album.id}/edit`} label={`Modifier ${album.title}`} />
                        </li>
                    ))}
                </ul>
            )}
        </AdminLayout>
    );
}
