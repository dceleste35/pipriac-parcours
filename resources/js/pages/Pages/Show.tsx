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
            <PageHeader eyebrow={section} title={page.title} intro={page.intro} tone="paper" />
            <section className="mx-auto max-w-7xl px-5 pt-12 pb-20 lg:px-8">
                <Prose text={page.body} />
            </section>
        </SiteLayout>
    );
}
