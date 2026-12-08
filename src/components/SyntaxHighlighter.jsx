import React from 'react';
import { INSTRUCTION_SET, THEMES } from '../data/constants';

const SyntaxHighlighter = ({ code, isDark, theme, flow = false }) => {
    const activeTheme = theme || (isDark ? THEMES.dark : THEMES.light);
    const colors = activeTheme.syntax || (isDark ? THEMES.dark.syntax : THEMES.light.syntax);

    return (
        <div
            className={`${
                flow
                    ? 'relative w-max min-w-full'
                    : 'absolute top-0 left-0 w-max min-w-full min-h-full'
            } pointer-events-none p-4 pl-4 font-mono text-sm leading-6 whitespace-pre text-transparent`}
            aria-hidden="true"
        >
            {code.split('\n').map((line, i) => {
                const commentSplit = line.split(';');
                const codePart = commentSplit[0];
                const commentPart = commentSplit.length > 1 ? ';' + commentSplit.slice(1).join(';') : '';

                const parts = codePart.split(/([,\s]+)/).map((token, j) => {
                    if (!token) return null;
                    const upper = token.toUpperCase();
                    if (INSTRUCTION_SET[upper]) return <span key={j} className={`${colors.mnemonic} font-bold`}>{token}</span>;
                    if (token.endsWith(':')) return <span key={j} className={`${colors.label} font-bold`}>{token}</span>;
                    if (token.startsWith('#')) return <span key={j} className={colors.imm}>{token}</span>;
                    if (/^(?:0x[0-9A-Fa-f]+|[0-9][0-9A-Fa-f]*[Hh]|0b[01]+|[01]+[Bb])$/.test(token)) return <span key={j} className={colors.hex}>{token}</span>;
                    return <span key={j} className={colors.default}>{token}</span>;
                });
                return (
                    <div key={i} className="h-6 leading-6">
                        {parts}
                        {commentPart && <span className={`${colors.comment} italic`}>{commentPart}</span>}
                        {line.length === 0 && <span>&nbsp;</span>}
                    </div>
                );
            })}
        </div>
    );
};

export default SyntaxHighlighter;
