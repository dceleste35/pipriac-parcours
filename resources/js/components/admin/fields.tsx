import { Form, Link } from '@inertiajs/react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

const CONTROL =
    'w-full border border-ink-line bg-ink px-3 py-2.5 text-base text-paper placeholder:text-paper-dim/60 focus:border-brand-bright';

interface FieldProps {
    label: string;
    name: string;
    error?: string;
    hint?: string;
    children: ReactNode;
}

function Field({ label, name, error, hint, children }: FieldProps) {
    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={name} className="font-semibold">
                {label}
            </label>
            {children}
            {hint && (
                <p id={`${name}-hint`} className="text-sm text-paper-dim">
                    {hint}
                </p>
            )}
            {error && (
                <p id={`${name}-error`} className="text-sm font-semibold text-brand-bright">
                    {error}
                </p>
            )}
        </div>
    );
}

function describedBy(name: string, error?: string, hint?: string) {
    return [error && `${name}-error`, hint && `${name}-hint`].filter(Boolean).join(' ') || undefined;
}

type Labelled = { label: string; name: string; error?: string; hint?: string };

export function TextInput({ label, name, error, hint, ...input }: Labelled & InputHTMLAttributes<HTMLInputElement>) {
    return (
        <Field label={label} name={name} error={error} hint={hint}>
            <input
                id={name}
                name={name}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy(name, error, hint)}
                className={CONTROL}
                {...input}
            />
        </Field>
    );
}

export function TextArea({
    label,
    name,
    error,
    hint,
    ...textarea
}: Labelled & TextareaHTMLAttributes<HTMLTextAreaElement>) {
    return (
        <Field label={label} name={name} error={error} hint={hint}>
            <textarea
                id={name}
                name={name}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy(name, error, hint)}
                className={`${CONTROL} min-h-32`}
                {...textarea}
            />
        </Field>
    );
}

type SelectProps = Labelled &
    SelectHTMLAttributes<HTMLSelectElement> & {
        options: { value: string | number; label: string }[];
        /** Label of the empty choice, when the field is optional. */
        empty?: string;
    };

export function SelectInput({ label, name, error, hint, options, empty, ...select }: SelectProps) {
    return (
        <Field label={label} name={name} error={error} hint={hint}>
            <select
                id={name}
                name={name}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy(name, error, hint)}
                className={CONTROL}
                {...select}
            >
                {empty && <option value="">{empty}</option>}
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </Field>
    );
}

interface FileProps extends Labelled {
    accept: string;
    /** URL of the file already saved, shown as a preview when it is an image. */
    current?: string | null;
    required?: boolean;
}

export function FileInput({ label, name, error, hint, accept, current, required }: FileProps) {
    return (
        <Field label={label} name={name} error={error} hint={hint}>
            <div className="flex flex-wrap items-center gap-4">
                {current && <img src={current} alt="" className="h-20 w-20 bg-white object-contain p-1" />}
                <input
                    id={name}
                    name={name}
                    type="file"
                    accept={accept}
                    required={required}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedBy(name, error, hint)}
                    className="max-w-full text-base file:mr-4 file:min-h-11 file:cursor-pointer file:border-0 file:bg-paper file:px-4 file:font-semibold file:text-ink"
                />
            </div>
        </Field>
    );
}

export function SubmitBar({ processing, cancelHref }: { processing: boolean; cancelHref: string }) {
    return (
        <div className="flex flex-wrap items-center gap-4 border-t border-ink-line pt-6">
            <button
                type="submit"
                disabled={processing}
                className="display min-h-12 bg-brand px-6 text-xl text-white hover:bg-brand-deep disabled:opacity-60"
            >
                {processing ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            <Link href={cancelHref} className="min-h-11 content-center underline underline-offset-4">
                Annuler
            </Link>
        </div>
    );
}

interface DeleteProps {
    action: string;
    label: string;
    /** The question asked before deleting. */
    confirm: string;
}

export function DeleteButton({ action, label, confirm }: DeleteProps) {
    return (
        <Form action={action} method="delete" onBefore={() => window.confirm(confirm)}>
            <button
                type="submit"
                className="min-h-11 border border-brand-bright px-4 font-semibold text-brand-bright hover:bg-brand hover:text-white"
            >
                {label}
            </button>
        </Form>
    );
}

export function NewLink({ href, children }: { href: string; children: ReactNode }) {
    return (
        <Link
            href={href}
            className="display inline-flex min-h-12 items-center bg-brand px-5 text-xl text-white hover:bg-brand-deep"
        >
            {children}
        </Link>
    );
}

export function EditLink({ href, label }: { href: string; label: string }) {
    return (
        <Link href={href} aria-label={label} className="inline-flex min-h-11 items-center underline underline-offset-4">
            Modifier
        </Link>
    );
}
