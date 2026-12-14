import logo from '../../images/logo-perdrilaise.webp';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

const MESSAGES: Record<number, { title: string; text: string }> = {
    403: { title: 'Accès refusé', text: 'Vous n’avez pas accès à cette page.' },
    404: { title: 'Sortie de parcours', text: 'Cette page n’existe pas, ou elle a changé d’adresse.' },
    419: { title: 'Page expirée', text: 'La page est restée ouverte trop longtemps. Rechargez-la et réessayez.' },
    429: { title: 'Trop de tentatives', text: 'Patientez une minute avant de réessayer.' },
    503: { title: 'Site en pause', text: 'Le site est en maintenance. Revenez dans quelques minutes.' },
};

const FALLBACK = {
    title: 'Un caillou dans la chaussure',
    text: 'Une erreur est survenue de notre côté. Réessayez dans un instant.',
};

export default function Error({ error }: Props) {
    const { title, text } = MESSAGES[error.status] ?? FALLBACK;

    return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-5 py-12 text-center">
            <img src={logo} alt="La Perdrilaise" className="h-32 w-28 bg-white object-contain p-1.5" />
            <p className="display text-8xl text-brand-bright">{error.status}</p>
            <h1 className="band bg-paper text-4xl text-ink sm:text-5xl">{title}</h1>
            <p className="mt-2 max-w-md text-lg text-paper-dim">{text}</p>
            {/* A full page load, so a broken client-side state can't follow the visitor home. */}
            <a
                href="/"
                className="display inline-flex min-h-12 items-center bg-brand px-6 text-xl text-white hover:bg-brand-deep"
            >
                Retour à l’accueil
            </a>
        </main>
    );
}
