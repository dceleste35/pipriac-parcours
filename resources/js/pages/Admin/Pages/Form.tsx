import { Form, Head } from '@inertiajs/react';

import { SubmitBar, TextArea, TextInput } from '../../../components/admin/fields';
import { AdminLayout } from '../../../layouts/AdminLayout';
import type { PageContent } from '../../../types';

export default function PageForm({ page }: { page: PageContent }) {
    return (
        <AdminLayout title={page.title}>
            <Head title={`${page.title} — Administration`} />

            <Form action={`/admin/pages/${page.slug}`} method="put" className="flex max-w-3xl flex-col gap-6">
                {({ errors, processing }) => (
                    <>
                        <TextInput label="Titre" name="title" defaultValue={page.title} required error={errors.title} />
                        <TextArea
                            label="Introduction"
                            name="intro"
                            defaultValue={page.intro ?? ''}
                            rows={2}
                            hint="Une ou deux phrases, affichées sous le titre."
                            error={errors.intro}
                        />
                        <TextArea
                            label="Texte"
                            name="body"
                            defaultValue={page.body}
                            rows={16}
                            hint="Une ligne vide sépare deux paragraphes. « ## » commence un titre, « - » une liste."
                            error={errors.body}
                        />

                        <SubmitBar processing={processing} cancelHref="/admin/pages" />
                    </>
                )}
            </Form>
        </AdminLayout>
    );
}
