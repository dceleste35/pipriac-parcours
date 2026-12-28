import { Form, Head } from '@inertiajs/react';

import {
    DeleteButton,
    FileInput,
    SelectInput,
    SubmitBar,
    TextArea,
    TextInput,
    ToggleForm,
} from '../../../components/admin/fields';
import { formatDistance } from '../../../components/RaceCard';
import { AdminLayout } from '../../../layouts/AdminLayout';
import type { RaceDetail } from '../../../types';

const DAYS = [
    { value: 'saturday', label: 'Samedi' },
    { value: 'sunday', label: 'Dimanche' },
];

export default function RaceForm({ race }: { race: RaceDetail | null }) {
    const address = race ? `/admin/races/${race.slug}` : '/admin/races';

    return (
        <AdminLayout title={race ? race.name : 'Nouvelle course'}>
            <Head title={`${race ? race.name : 'Nouvelle course'} — Administration`} />

            <Form action={address} method={race ? 'put' : 'post'} className="flex max-w-3xl flex-col gap-6">
                {({ errors, processing }) => (
                    <>
                        <TextInput label="Nom" name="name" defaultValue={race?.name} required error={errors.name} />
                        <TextInput
                            label="Accroche"
                            name="tagline"
                            defaultValue={race?.tagline}
                            required
                            hint="Une phrase, affichée sur la carte de la course."
                            error={errors.tagline}
                        />
                        <TextArea
                            label="Description"
                            name="description"
                            defaultValue={race?.description}
                            required
                            rows={8}
                            hint="Une ligne vide sépare deux paragraphes. « ## » commence un titre, « - » une liste."
                            error={errors.description}
                        />

                        <div className="grid gap-6 sm:grid-cols-2">
                            <TextInput
                                label="Distance (km)"
                                name="distance_km"
                                type="number"
                                step="0.1"
                                min="0.1"
                                defaultValue={race?.distance_km ?? ''}
                                error={errors.distance_km}
                            />
                            <SelectInput
                                label="Jour"
                                name="day"
                                options={DAYS}
                                empty="À confirmer"
                                defaultValue={race?.day ?? ''}
                                error={errors.day}
                            />
                            <TextInput
                                label="Heure de départ"
                                name="start_time"
                                type="time"
                                defaultValue={race?.start_time ?? ''}
                                error={errors.start_time}
                            />
                            <TextInput
                                label="Tarif"
                                name="price"
                                defaultValue={race?.price ?? ''}
                                placeholder="11 €"
                                error={errors.price}
                            />
                            <TextInput
                                label="Record de l’épreuve"
                                name="record"
                                defaultValue={race?.record ?? ''}
                                placeholder="29’54"
                                error={errors.record}
                            />
                            <TextInput
                                label="Couleur"
                                name="color"
                                type="color"
                                defaultValue={race?.color ?? '#9c0e0e'}
                                required
                                error={errors.color}
                                className="h-12 w-24 border border-ink-line bg-ink p-1"
                            />
                        </div>

                        <TextInput
                            label="Lien d’inscription"
                            name="registration_url"
                            type="url"
                            defaultValue={race?.registration_url ?? ''}
                            placeholder="https://www.klikego.com/…"
                            hint="Laissez vide pour utiliser le lien général du site."
                            error={errors.registration_url}
                        />
                        <TextInput
                            label="Ordre d’affichage"
                            name="position"
                            type="number"
                            step="1"
                            defaultValue={race?.position ?? 0}
                            hint="Les courses s’affichent du plus petit au plus grand."
                            error={errors.position}
                        />
                        <FileInput
                            label="Logo"
                            name="logo"
                            accept="image/jpeg,image/png,image/webp"
                            current={race?.logo_url}
                            hint="JPEG, PNG ou WebP, 2 Mo au plus."
                            error={errors.logo}
                        />

                        <SubmitBar processing={processing} cancelHref="/admin/races" />
                    </>
                )}
            </Form>

            {race && (
                <>
                    <section className="mt-14 max-w-3xl border-t border-ink-line pt-8">
                        <h2 className="display text-3xl">Parcours</h2>
                        {race.course ? (
                            <>
                                <p className="mt-3 mb-5 text-lg">
                                    {formatDistance(race.course.distance_km)} km, +
                                    {Math.round(race.course.elevation_gain_m)} m de dénivelé positif.
                                </p>
                                <ToggleForm
                                    action={`${address}/course`}
                                    name="visible"
                                    label="Afficher le parcours sur le site"
                                    checked={race.course_visible}
                                    hint={
                                        race.course_visible
                                            ? 'Tout le monde voit la carte 3D, le dénivelé et le fichier GPX.'
                                            : 'Le parcours est masqué : ni carte 3D, ni dénivelé, ni fichier GPX sur le site.'
                                    }
                                />
                            </>
                        ) : (
                            <p className="mt-3 text-lg text-paper-dim">
                                Pas encore de parcours. Envoyez un fichier GPX : il reste masqué tant que vous ne
                                l’affichez pas.
                            </p>
                        )}

                        <Form
                            action={`${address}/course`}
                            method="post"
                            resetOnSuccess
                            className="mt-6 flex flex-col items-start gap-5"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <FileInput
                                        label={race.course ? 'Remplacer le fichier GPX' : 'Fichier GPX'}
                                        name="gpx"
                                        accept=".gpx,application/gpx+xml"
                                        required
                                        hint="Depuis Garmin Connect : menu du parcours, puis « Exporter au format GPX »."
                                        error={errors.gpx}
                                    />
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="display min-h-12 bg-paper px-6 text-xl text-ink hover:bg-white disabled:opacity-60"
                                    >
                                        {processing ? 'Envoi…' : 'Envoyer le parcours'}
                                    </button>
                                </>
                            )}
                        </Form>

                        {race.course && (
                            <div className="mt-6">
                                <DeleteButton
                                    action={`${address}/course`}
                                    label="Retirer le parcours"
                                    confirm="Retirer le parcours de cette course ?"
                                />
                            </div>
                        )}
                    </section>

                    <section className="mt-14 max-w-3xl border-t border-ink-line pt-8">
                        <h2 className="display text-3xl">Supprimer la course</h2>
                        <p className="mt-3 mb-5 text-paper-dim">
                            La course disparaît du site, avec son logo et son parcours. C’est définitif.
                        </p>
                        <DeleteButton
                            action={address}
                            label="Supprimer la course"
                            confirm={`Supprimer définitivement la course « ${race.name} » ?`}
                        />
                    </section>
                </>
            )}
        </AdminLayout>
    );
}
