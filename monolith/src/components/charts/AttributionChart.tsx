import { useState } from "react";

import { scaleLinear } from "d3";

import { motion, useReducedMotion } from "motion/react";

import type {
    Attribution
} from "../../lib/intelligence";

export default function AttributionChart({
    features
}: {
    features: Attribution[];
}) {

    const [selected, setSelected] =
        useState<Attribution | null>(null);

    const reduced = useReducedMotion() ?? false;

    const max = Math.max(
        ...features.map(f =>
            Math.abs(f.contribution)
        ),
        0.000001
    );

    const scale = scaleLinear()
        .domain([0, max])
        .range([0, 100]);

    return (
        <div className="attribution-chart">

            <div className="chart-legend">
                <span>← Opposes output</span>
                <span>Supports output →</span>
            </div>

            {features.map((f, i) => (

                <button
                    key={f.feature}
                    className="attribution-row"
                    onClick={() => setSelected(f)}
                    aria-label={`Inspect ${f.feature}`}
                >

                    <span className="feature-name">
                        {f.feature}
                    </span>

                    <div className="diverging-track">

                        <div className="negative-half">
                            {f.contribution < 0 && (
                                <motion.div
                                    initial={{width: 0}}
                                    animate={{
                                        width:
                                            `${scale(-f.contribution)}%`
                                    }}
                                    transition={{
                                        duration: reduced ? 0 : 0.35,
                                        delay: reduced ? 0 : i * 0.035
                                    }}
                                />
                            )}
                        </div>

                        <div className="positive-half">
                            {f.contribution >= 0 && (
                                <motion.div
                                    initial={{width: 0}}
                                    animate={{
                                        width:
                                            `${scale(f.contribution)}%`
                                    }}
                                    transition={{
                                        duration: reduced ? 0 : 0.35,
                                        delay: reduced ? 0 : i * 0.035
                                    }}
                                />
                            )}
                        </div>

                    </div>

                    <span className="contribution-value">
                        {f.contribution >= 0 ? "+" : ""}
                        {f.contribution.toFixed(3)}
                    </span>

                </button>

            ))}

            {selected && (
                <div className="feature-inspector">
                    <span className="micro">
                        SELECTED FEATURE
                    </span>
                    <strong>{selected.feature}</strong>
                    <span>
                        Observed value:
                        {" "}{String(selected.observed_value)}
                    </span>
                    <span>
                        Contribution:
                        {" "}{selected.contribution.toFixed(6)}
                    </span>
                    <button
                        className="text-button"
                        onClick={() => setSelected(null)}
                    >
                        Close inspection
                    </button>
                </div>
            )}

        </div>
    );
}
