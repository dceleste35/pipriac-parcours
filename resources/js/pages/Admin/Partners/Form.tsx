import { Form, Head } from '@inertiajs/react';

import { DeleteButton, FileInput, SelectInput, SubmitBar, TextArea, TextInput } from '../../../components/admin/fields';
import { AdminLayout } from '../../../layouts/AdminLayout';
import type { PartnerSummary } from '../../../types';

const KINDS = [
    { value: 'partner', label: 'Partenaire de l’événement' },
    { value: 'supported', label: 'Cause que nous soutenons' },
];

export default function PartnerForm({ partner }: { partner: PartnerSummary | null }) {
    const address = partner ? `/admin/partners/${partner.id}` : '/admin/partners';
    const title = partner ? partner.name : 'Nouvelle fiche';

    return (
        <AdminLayout title={title}>
            <Head title={`${title} — Administration`} />

            <Form action={address} method={partner ? 'put' : 'post'} className="flex max-w-3xl flex-col gap-6">
                {({ errors, processing }) => (
                    <>
                        <SelectInput
                            label="Type"
                            name="kind"
                            options={KINDS}
                            defaultValue={partner?.kind ?? 'partner'}
                            required
                            error={errors.kind}
                        />
                        <TextInput label="Nom" name="name" defaultValue={partner?.name} required error={errors.name} />
                        <TextArea
                            label="Description"
                            name="description"
                            defaultValue={partner?.description ?? ''}
                            rows={3}
                            hint="Pour une cause soutenue : ce que La Perdrilaise a apporté, par exemple."
                            error={errors.description}
                        />
                        <TextInput
                            label="Site web"
                            name="url"
                            type="url"
                            defaultValue={partner?.url ?? ''}
                            placeholder="https://…"
                            error={errors.url}
                        />
                        <TextInput
                            label="Ordre d’affichage"
                            name="position"
                            type="number"
                            step="1"
                            defaultValue={partner?.position ?? 0}
                            error={errors.position}
                        />
                        <FileInput
                            label="Logo"
                            name="logo"
                            accept="image/jpeg,image/png,image/webp"
                            current={partner?.logo_url}
                            hint="JPEG, PNG ou WebP, 2 Mo au plus."
                            error={errors.logo}
                        />

                        <SubmitBar processing={processing} cancelHref="/admin/partners" />
                    </>
                )}
            </Form>

            {partner && (
                <div className="mt-12 max-w-3xl border-t border-ink-line pt-8">
                    <DeleteButton
                        action={address}
                        label="Supprimer la fiche"
                        confirm={`Supprimer définitivement « ${partner.name} » ?`}
                    />
                </div>
            )}
        </AdminLayout>
    );
}
