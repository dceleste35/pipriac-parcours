import { Head } from '@inertiajs/react';

import { EditLink } from '../../../components/admin/fields';
import { AdminLayout } from '../../../layouts/AdminLayout';

interface Slot {
    slug: string;
    title: string;
    is_written: boolean;
}

export default function Index({ slots }: { slots: Slot[] }) {
    return (
        <AdminLayout title="Pages">
            <Head title="Pages — Administration" />

            <ul className="max-w-3xl border-t border-ink-line">
                {slots.map((slot) => (
                    <li key={slot.slug} className="flex items-center gap-4 border-b border-ink-line py-3">
                        <span className="grow">
                            {slot.title}
                            {!slot.is_written && <span className="block text-sm text-brand-bright">À rédiger</span>}
                        </span>
                        <EditLink href={`/admin/pages/${slot.slug}/edit`} label={`Modifier ${slot.title}`} />
                    </li>
                ))}
            </ul>
        </AdminLayout>
    );
}
