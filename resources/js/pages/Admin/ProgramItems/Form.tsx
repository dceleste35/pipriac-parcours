import { Form, Head } from '@inertiajs/react';

import { DeleteButton, SelectInput, SubmitBar, TextArea, TextInput } from '../../../components/admin/fields';
import { AdminLayout } from '../../../layouts/AdminLayout';
import type { Day } from '../../../types';

interface Item {
    id: number;
    day: Day;
    starts_at: string;
    title: string;
    description: string | null;
    race_id: number | null;
    position: number;
}

interface Props {
    item: Item | null;
    races: { id: number; name: string }[];
}

const DAYS = [
    { value: 'saturday', label: 'Samedi' },
    { value: 'sunday', label: 'Dimanche' },
];

export default function ProgramItemForm({ item, races }: Props) {
    const address = item ? `/admin/program-items/${item.id}` : '/admin/program-items';
    const title = item ? item.title : 'Nouveau moment du programme';

    return (
        <AdminLayout title={title}>
            <Head title={`${title} — Administration`} />

            <Form action={address} method={item ? 'put' : 'post'} className="flex max-w-3xl flex-col gap-6">
                {({ errors, processing }) => (
                    <>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <SelectInput
                                label="Jour"
                                name="day"
                                options={DAYS}
                                defaultValue={item?.day ?? 'saturday'}
                                required
                                error={errors.day}
                            />
                            <TextInput
                                label="Heure"
                                name="starts_at"
                                type="time"
                                defaultValue={item?.starts_at}
                                required
                                error={errors.starts_at}
                            />
                        </div>
                        <TextInput
                            label="Titre"
                            name="title"
                            defaultValue={item?.title}
                            required
                            placeholder="Départ du 10 km"
                            error={errors.title}
                        />
                        <TextArea
                            label="Précisions"
                            name="description"
                            defaultValue={item?.description ?? ''}
                            rows={3}
                            error={errors.description}
                        />
                        <SelectInput
                            label="Course concernée"
                            name="race_id"
                            options={races.map((race) => ({ value: race.id, label: race.name }))}
                            empty="Aucune"
                            defaultValue={item?.race_id ?? ''}
                            error={errors.race_id}
                        />
                        <TextInput
                            label="Ordre d’affichage"
                            name="position"
                            type="number"
                            step="1"
                            defaultValue={item?.position ?? 0}
                            hint="Sert à départager deux moments à la même heure."
                            error={errors.position}
                        />

                        <SubmitBar processing={processing} cancelHref="/admin/program-items" />
                    </>
                )}
            </Form>

            {item && (
                <div className="mt-12 max-w-3xl border-t border-ink-line pt-8">
                    <DeleteButton
                        action={address}
                        label="Retirer du programme"
                        confirm={`Retirer « ${item.title} » du programme ?`}
                    />
                </div>
            )}
        </AdminLayout>
    );
}
