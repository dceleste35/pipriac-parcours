interface Props {
    /** Tailwind text color class of the section that follows. */
    className: string;
    flip?: boolean;
}

/** Diagonal edge between two sections, drawn in the color of the section below it. */
export function Slash({ className, flip = false }: Props) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 100 10"
            preserveAspectRatio="none"
            className={`-mb-px block h-[5vw] max-h-20 min-h-6 w-full ${className}`}
        >
            <polygon points={flip ? '0,0 100,10 0,10' : '0,10 100,0 100,10'} fill="currentColor" />
        </svg>
    );
}
