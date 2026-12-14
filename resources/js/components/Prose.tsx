interface Props {
    text: string;
    className?: string;
}

type Block = { kind: 'heading' | 'paragraph'; text: string } | { kind: 'list'; items: string[] };

/**
 * Renders the plain text the association types in the admin: blank lines separate paragraphs,
 * `## ` starts a heading and `- ` starts a list item.
 */
export function Prose({ text, className = '' }: Props) {
    return (
        <div className={`flex max-w-3xl flex-col gap-5 text-lg leading-relaxed text-paper/90 sm:text-xl ${className}`}>
            {parse(text).map((block, index) => {
                if (block.kind === 'heading') {
                    return (
                        <h2 key={index} className="display mt-6 text-4xl text-paper sm:text-5xl">
                            {block.text}
                        </h2>
                    );
                }

                if (block.kind === 'list') {
                    return (
                        <ul key={index} className="list-disc space-y-2 pl-6">
                            {block.items.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    );
                }

                return <p key={index}>{block.text}</p>;
            })}
        </div>
    );
}

function parse(text: string): Block[] {
    return text
        .split(/\n\s*\n/)
        .map((chunk) => chunk.trim())
        .filter(Boolean)
        .map((chunk): Block => {
            const lines = chunk.split('\n').map((line) => line.trim());

            if (lines.every((line) => line.startsWith('- '))) {
                return { kind: 'list', items: lines.map((line) => line.slice(2)) };
            }

            if (chunk.startsWith('## ')) {
                return { kind: 'heading', text: chunk.slice(3) };
            }

            return { kind: 'paragraph', text: lines.join(' ') };
        });
}
