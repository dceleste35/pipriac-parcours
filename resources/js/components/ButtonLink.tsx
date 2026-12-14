import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

type Variant = 'primary' | 'light' | 'outline';

const VARIANTS: Record<Variant, string> = {
    primary: 'bg-brand text-white hover:bg-brand-deep',
    light: 'bg-paper text-ink hover:bg-white',
    outline: 'border-2 border-current hover:bg-paper hover:text-ink',
};

interface Props {
    href: string;
    variant?: Variant;
    className?: string;
    children: ReactNode;
}

export function ButtonLink({ href, variant = 'primary', className = '', children }: Props) {
    const classes = `display inline-flex min-h-12 items-center gap-2 px-6 py-3 text-xl tracking-wide transition-colors ${VARIANTS[variant]} ${className}`;

    if (isExternal(href)) {
        return (
            <a href={href} target="_blank" rel="noreferrer" className={classes}>
                {children}
            </a>
        );
    }

    return (
        <Link href={href} className={classes}>
            {children}
        </Link>
    );
}

function isExternal(href: string) {
    return /^https?:\/\//.test(href);
}
