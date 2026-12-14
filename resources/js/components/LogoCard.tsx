interface Props {
    src: string;
    alt: string;
    tilt?: 'left' | 'right' | 'none';
    className?: string;
}

const TILTS = { left: '-rotate-3', right: 'rotate-3', none: '' };

/** The logos ship on a white background, so they sit on a white card like a sticker. */
export function LogoCard({ src, alt, tilt = 'none', className = '' }: Props) {
    return (
        <div className={`bg-white p-3 shadow-[8px_8px_0_rgba(0,0,0,0.35)] ${TILTS[tilt]} ${className}`}>
            <img src={src} alt={alt} loading="lazy" className="block h-full w-full object-contain" />
        </div>
    );
}
