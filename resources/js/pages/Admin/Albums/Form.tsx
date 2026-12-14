import { Form, Head } from '@inertiajs/react';

import { DeleteButton, FileInput, SubmitBar, TextInput } from '../../../components/admin/fields';
import { AdminLayout } from '../../../layouts/AdminLayout';
import type { AlbumSummary } from '../../../types';

interface Props {
    album: AlbumSummary | null;
}

export default function AlbumForm({ album }: Props) {
    const address = album ? `/admin/albums/${album.id}` : '/admin/albums';
    const title = album ? album.title : 'Nouvel album';

    return (
        <AdminLayout title={title}>
            <Head title={`${title} — Administration`} />

            <Form action={address} method={album ? 'put' : 'post'} className="flex max-w-3xl flex-col gap-6">
                {({ errors, processing }) => (
                    <>
                        <div className="grid gap-6 sm:grid-cols-[1fr_10rem]">
                            <TextInput
                                label="Titre"
                                name="title"
                                defaultValue={album?.title}
                                required
                                placeholder="Color Run"
                                error={errors.title}
                            />
                            <TextInput
                                label="Année"
                                name="year"
                                type="number"
                                min="2000"
                                max="2100"
                                step="1"
                                defaultValue={album?.year ?? new Date().getFullYear()}
                                required
                                error={errors.year}
                            />
                        </div>
                        <TextInput
                            label="Lien vers les photos"
                            name="url"
                            type="url"
                            defaultValue={album?.url ?? ''}
                            placeholder="https://…"
                            hint="L’adresse de l’album, sur pCloud par exemple."
                            error={errors.url}
                        />
                        <TextInput
                            label="Crédit photo"
                            name="credit"
                            defaultValue={album?.credit ?? ''}
                            placeholder="@hugo.david__"
                            error={errors.credit}
                        />
                        <TextInput
                            label="Ordre d’affichage"
                            name="position"
                            type="number"
                            step="1"
                            defaultValue={album?.position ?? 0}
                            hint="Sert à ordonner les albums d’une même année."
                            error={errors.position}
                        />
                        <FileInput
                            label="Photo de couverture"
                            name="cover"
                            accept="image/jpeg,image/png,image/webp"
                            current={album?.cover_url}
                            hint="JPEG, PNG ou WebP, 4 Mo au plus."
                            error={errors.cover}
                        />

                        <SubmitBar processing={processing} cancelHref="/admin/albums" />
                    </>
                )}
            </Form>

            {album && (
                <div className="mt-12 max-w-3xl border-t border-ink-line pt-8">
                    <DeleteButton
                        action={address}
                        label="Supprimer l’album"
                        confirm={`Supprimer définitivement l’album « ${album.title} » ?`}
                    />
                </div>
            )}
        </AdminLayout>
    );
}
