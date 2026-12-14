import { Form, Head, Link } from '@inertiajs/react';

import logo from '../../../images/logo-perdrilaise.webp';
import { TextInput } from '../../components/admin/fields';

export default function Login() {
    return (
        <>
            <Head title="Connexion — La Perdrilaise" />

            <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-5 py-12">
                <img src={logo} alt="La Perdrilaise" className="h-32 w-28 bg-white object-contain p-1.5" />

                <Form action="/connexion" method="post" className="flex w-full max-w-sm flex-col gap-5">
                    {({ errors, processing }) => (
                        <>
                            <h1 className="display text-4xl">Administration</h1>
                            <TextInput
                                label="Adresse e-mail"
                                name="email"
                                type="email"
                                autoComplete="username"
                                required
                                autoFocus
                                error={errors.email}
                            />
                            <TextInput
                                label="Mot de passe"
                                name="password"
                                type="password"
                                autoComplete="current-password"
                                required
                                error={errors.password}
                            />
                            <label className="flex min-h-11 items-center gap-3">
                                <input type="checkbox" name="remember" value="true" className="h-5 w-5" />
                                Rester connecté sur cet appareil
                            </label>
                            <button
                                type="submit"
                                disabled={processing}
                                className="display min-h-12 bg-brand px-6 text-xl text-white hover:bg-brand-deep disabled:opacity-60"
                            >
                                Se connecter
                            </button>
                        </>
                    )}
                </Form>

                <Link href="/" className="underline underline-offset-4">
                    Retour au site
                </Link>
            </main>
        </>
    );
}
