import React from 'react';

const TraceView = ({ trace, theme }) => (
    <div className={`w-full flex-1 min-h-0 flex flex-col overflow-hidden ${theme.text}`}>
        <div className="flex-1 min-h-0 overflow-auto font-mono text-xs">
            {trace.length === 0 ? (
                <div className={`text-center mt-10 italic ${theme.textMuted}`}>
                    Run simulation to see execution history
                </div>
            ) : (
                <div className="min-w-[440px]">
                    <div className={`sticky top-0 z-10 flex items-center gap-2 text-[10px] font-bold ${theme.textMuted} ${theme.card} border-b ${theme.border} pb-2 pt-1 mb-1`}>
                        <div className="w-16 shrink-0">PC</div>
                        <div className="w-36 shrink-0">INSTRUCTION</div>
                        <div className="flex-1 whitespace-nowrap">REGISTERS (A, R0-R7)</div>
                    </div>
                    <div className="space-y-0.5 pb-2">
                        {trace.map((step, idx) => (
                            <div key={idx} className={`flex items-center gap-2 py-1 border-b ${theme.border} border-dashed opacity-85 hover:opacity-100`}>
                                <div className={`w-16 shrink-0 ${theme.accent}`}>
                                    {step.pc.toString(16).toUpperCase().padStart(4, '0')}H
                                </div>
                                <div className="w-36 shrink-0 font-bold truncate" title={step.inst}>
                                    {step.inst}
                                </div>
                                <div className={`flex-1 whitespace-nowrap ${theme.textMuted} text-[10px]`}>
                                    A:{step.A} R:{step.R.join(' ')}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    </div>
);

export default TraceView;
