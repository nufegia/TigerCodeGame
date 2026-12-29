import React from 'react';
import extraGlyphSvgsData from '../data/extraGlyphSvgs.json';
import type { ExtraGlyphSvg } from '../engine/types';

const EXTRA_SVGS = extraGlyphSvgsData as Record<string, ExtraGlyphSvg>;

interface RadicalGlyphProps {
  text: string;
  className?: string;
}

export const RadicalGlyph: React.FC<RadicalGlyphProps> = ({
  text,
  className = '',
}) => {
  const chars = Array.from(text);

  return (
    <span className={`radical-font inline-flex items-center justify-center ${className}`}>
      {chars.map((ch, idx) => {
        const svgData = EXTRA_SVGS[ch];
        if (svgData) {
          return (
            <svg
              key={`${idx}-${ch}`}
              viewBox={svgData.viewBox}
              aria-label={svgData.name}
              className="inline-block w-[0.95em] h-[0.95em] align-[-0.1em] overflow-visible"
              fill="none"
              stroke="currentColor"
              strokeWidth={8.5}
              strokeLinecap="square"
              strokeLinejoin="miter"
            >
              {svgData.paths.map((d, pIdx) => (
                <path key={pIdx} d={d} />
              ))}
            </svg>
          );
        }
        return <span key={`${idx}-${ch}`}>{ch}</span>;
      })}
    </span>
  );
};
