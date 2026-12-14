import { Head } from '@inertiajs/react';

import { PageHeader } from '../../components/PageHeader';
import { Prose } from '../../components/Prose';
import { SiteLayout } from '../../layouts/SiteLayout';
import type { PageContent } from '../../types';

interface Props {
    page: PageContent;
    section: string;
}

export default function Show({ page, section }: Props) {
    return (
        <SiteLayout>
            <Head title={`${page.title} — La Perdrilaise`} />
            <PageHeader eyebrow={section} title={page.title} intro={page.intro} />
            <section className="mx-auto max-w-7xl px-5 pb-20 lg:px-8">
                <Prose text={page.body} />
            </section>
        </SiteLayout>
    );
}
