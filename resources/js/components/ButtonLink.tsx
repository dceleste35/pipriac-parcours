import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

type Variant = 'primary' | 'light' | 'outline';

const VARIANTS: Record<Variant, string> = {
    primary: 'bg-brand text-white hover:bg-brand-deep',
    light: 'bg-paper text-ink hover:bg-white',
    outline: 'border-2 border-current hover:bg-paper hover:text-ink',
};

const SIZES = {
    normal: 'min-h-12 px-6 py-3 text-xl',
    compact: 'min-h-11 px-3.5 py-2 text-lg sm:min-h-12 sm:px-6 sm:py-3 sm:text-xl',
};

interface Props {
    href: string;
    variant?: Variant;
    /** Smaller on a phone, for narrow panels. */
    compact?: boolean;
    className?: string;
    children: ReactNode;
}

export function ButtonLink({ href, variant = 'primary', compact = false, className = '', children }: Props) {
    const classes = `display inline-flex items-center gap-2 tracking-wide transition-colors ${SIZES[compact ? 'compact' : 'normal']} ${VARIANTS[variant]} ${className}`;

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
