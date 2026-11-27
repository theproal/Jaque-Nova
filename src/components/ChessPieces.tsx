import React, { useId } from 'react';
import type { PieceColor, PieceSymbol } from '../types/chess';
import { GAME_STYLES, useGameStyle, type GameStyleId } from '../styles/gameStyles';

interface ChessPieceProps {
  color: PieceColor;
  piece: PieceSymbol;
  className?: string;
  styleId?: GameStyleId;
}

export const ChessPiece: React.FC<ChessPieceProps> = ({
  color,
  piece,
  className = 'w-full h-full',
  styleId,
}) => {
  const contextStyle = useGameStyle();
  const activeStyle = GAME_STYLES[styleId || contextStyle] || GAME_STYLES['classic-walnut'];
  const p = activeStyle.pieces;

  const uid = useId().replace(/:/g, '');
  const isWhite = color === 'w';

  const bodyGradId = `body-${uid}`;
  const baseGradId = `base-${uid}`;
  const sheenGradId = `sheen-${uid}`;

  const stroke = isWhite ? p.whiteStroke : p.blackStroke;
  const detailStroke = isWhite ? p.whiteDetail : p.blackDetail;
  const highlightStroke = isWhite ? '#FFFFFF' : p.blackHighlight;
  const grainStroke = isWhite ? p.whiteGrain : p.blackGrain;

  const renderDefs = () => (
    <defs>
      {isWhite ? (
        <>
          <linearGradient id={bodyGradId} x1="15%" y1="10%" x2="88%" y2="92%">
            <stop offset="0%" stopColor={p.whiteTop} />
            <stop offset="48%" stopColor={p.whiteMid} />
            <stop offset="100%" stopColor={p.whiteBot} />
          </linearGradient>
          <linearGradient id={baseGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.whiteBase0} />
            <stop offset="35%" stopColor={p.whiteBase1} />
            <stop offset="72%" stopColor={p.whiteBase2} />
            <stop offset="100%" stopColor={p.whiteBase3} />
          </linearGradient>
          <radialGradient id={sheenGradId} cx="35%" cy="28%" r="60%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.65)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </radialGradient>
        </>
      ) : (
        <>
          <linearGradient id={bodyGradId} x1="12%" y1="8%" x2="90%" y2="95%">
            <stop offset="0%" stopColor={p.blackTop} />
            <stop offset="45%" stopColor={p.blackMid} />
            <stop offset="100%" stopColor={p.blackBot} />
          </linearGradient>
          <linearGradient id={baseGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.blackBase0} />
            <stop offset="32%" stopColor={p.blackBase1} />
            <stop offset="68%" stopColor={p.blackBase2} />
            <stop offset="100%" stopColor={p.blackBase3} />
          </linearGradient>
          <radialGradient id={sheenGradId} cx="32%" cy="25%" r="58%">
            <stop offset="0%" stopColor="rgba(235,224,204,0.28)" />
            <stop offset="100%" stopColor="rgba(235,224,204,0)" />
          </radialGradient>
        </>
      )}
    </defs>
  );

  const svgStyle: React.CSSProperties = {
    filter: 'drop-shadow(0 2.5px 2.5px rgba(0, 0, 0, 0.42))',
  };

  switch (piece) {
    case 'p':
      return (
        <svg viewBox="0 0 45 45" className={className} style={svgStyle} aria-hidden="true">
          {renderDefs()}
          <path
            d="M 22.5,9 C 19.5,9 17.5,11.2 17.5,14 C 17.5,15.8 18.4,17.4 19.8,18.2 C 16.5,19.8 14.5,23.2 14.5,27 C 14.5,29 15.3,30.8 16.5,32 L 12.5,36.5 L 32.5,36.5 L 28.5,32 C 29.7,30.8 30.5,29 30.5,27 C 30.5,23.2 28.5,19.8 25.2,18.2 C 26.6,17.4 27.5,15.8 27.5,14 C 27.5,11.2 25.5,9 22.5,9 z"
            fill={`url(#${bodyGradId})`}
            stroke={stroke}
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="22.5" cy="14" r="4.2" fill={`url(#${sheenGradId})`} />
          {/* Subtle wood grain & collar */}
          <path
            d="M 18.2,18.6 C 20.5,19.3 24.5,19.3 26.8,18.6 M 17.2,26.5 C 20.5,27.3 24.5,27.3 27.8,26.5"
            fill="none"
            stroke={grainStroke}
            strokeWidth="1"
            strokeLinecap="round"
          />
          <path
            d="M 16.5,32.2 L 28.5,32.2"
            stroke={detailStroke}
            strokeWidth="1.15"
            strokeLinecap="round"
            opacity="0.7"
          />
          <rect
            x="10.5"
            y="36.5"
            width="24"
            height="3.4"
            rx="1.2"
            fill={`url(#${baseGradId})`}
            stroke={stroke}
            strokeWidth="1.5"
          />
          {!isWhite && (
            <path
              d="M 19.5,11.2 C 20.2,10.4 21.4,10.1 22.4,10.2"
              stroke={highlightStroke}
              strokeWidth="0.9"
              strokeLinecap="round"
              opacity="0.55"
              fill="none"
            />
          )}
        </svg>
      );

    case 'r':
      return (
        <svg viewBox="0 0 45 45" className={className} style={svgStyle} aria-hidden="true">
          {renderDefs()}
          <g
            fill={`url(#${bodyGradId})`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M 9,39.2 L 36,39.2 L 36,36 L 9,36 L 9,39.2 z" fill={`url(#${baseGradId})`} />
            <path d="M 12,36 L 12,32 L 33,32 L 33,36 L 12,36 z" fill={`url(#${baseGradId})`} />
            <path d="M 14,29.5 L 14,16.5 L 31,16.5 L 31,29.5 L 14,29.5 z" />
            <path d="M 11,14 L 11,9 L 15,9 L 15,11 L 20,11 L 20,9 L 25,9 L 25,11 L 30,11 L 30,9 L 34,9 L 34,14 L 11,14 z" />
            <path d="M 34,14 L 31,16.5 L 14,16.5 L 11,14" />
            <path d="M 31,29.5 L 32.5,32 L 12.5,32 L 14,29.5" />
          </g>
          {/* Carved masonry & wood sheen */}
          <path
            d="M 14.5,19.5 L 30.5,19.5 M 14.5,24.5 L 30.5,24.5 M 14.5,27.5 L 30.5,27.5"
            stroke={detailStroke}
            strokeWidth="1"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M 19,19.5 L 19,24.5 M 26,19.5 L 26,24.5 M 22.5,24.5 L 22.5,27.5"
            stroke={grainStroke}
            strokeWidth="1"
          />
          <rect x="14.5" y="16.8" width="5" height="12.2" fill={`url(#${sheenGradId})`} />
        </svg>
      );

    case 'n':
      return (
        <svg viewBox="0 0 45 45" className={className} style={svgStyle} aria-hidden="true">
          {renderDefs()}
          <g
            fill={`url(#${bodyGradId})`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" />
            <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" />
            <rect x="11" y="36.5" width="27" height="3.4" rx="1.2" fill={`url(#${baseGradId})`} />
          </g>
          {/* Mane & sculptural grain */}
          <path
            d="M 25.5,13.5 C 31,16.5 34.5,23 34.5,35 M 28,17.5 C 31.5,21.5 32.5,27 32.5,35"
            fill="none"
            stroke={grainStroke}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <circle cx="15.2" cy="15.5" r="1.15" fill={detailStroke} />
          <path
            d="M 9,26.8 C 9.4,26.1 10.1,26 10.5,26.4"
            stroke={detailStroke}
            strokeWidth="1"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );

    case 'b':
      return (
        <svg viewBox="0 0 45 45" className={className} style={svgStyle} aria-hidden="true">
          {renderDefs()}
          <g
            fill={`url(#${bodyGradId})`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              d="M 9,36 C 12.39,35.03 19.11,36.43 22.5,34 C 25.89,36.43 32.61,35.03 36,36 C 36,36 37.65,36.54 39,38 C 38.32,38.97 37.35,38.99 36,38.5 C 32.61,37.53 25.89,38.96 22.5,37.5 C 19.11,38.96 12.39,37.53 9,38.5 C 7.646,38.99 6.677,38.97 6,38 C 7.354,36.06 9,36 9,36 z"
              fill={`url(#${baseGradId})`}
            />
            <path d="M 15,32 C 17.5,34.5 27.5,34.5 30,32 C 30.5,30.5 30,30 30,30 C 30,27.5 27.5,26 27.5,26 C 33,24.5 33.5,14.5 22.5,10.5 C 11.5,14.5 12,24.5 17.5,26 C 17.5,26 15,27.5 15,30 C 15,30 14.5,30.5 15,32 z" />
            <circle cx="22.5" cy="8" r="2.5" />
          </g>
          <ellipse cx="20.5" cy="18" rx="4.5" ry="5.5" fill={`url(#${sheenGradId})`} />
          <path
            d="M 17.5,26 L 27.5,26 M 15.5,29.8 L 29.5,29.8 M 22.5,15.5 L 22.5,20.5 M 20,18 L 25,18"
            stroke={detailStroke}
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.8"
          />
          <path
            d="M 16.5,22 C 19.5,23.2 25.5,23.2 28.5,22"
            fill="none"
            stroke={grainStroke}
            strokeWidth="1"
          />
        </svg>
      );

    case 'q':
      return (
        <svg viewBox="0 0 45 45" className={className} style={svgStyle} aria-hidden="true">
          {renderDefs()}
          <g
            fill={`url(#${bodyGradId})`}
            stroke={stroke}
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="6" cy="12" r="2.3" />
            <circle cx="14" cy="9" r="2.3" />
            <circle cx="22.5" cy="8" r="2.3" />
            <circle cx="31" cy="9" r="2.3" />
            <circle cx="39" cy="12" r="2.3" />
            <path d="M 9,26 C 17.5,24.5 30,24.5 36,26 L 38.5,13.5 L 31,25 L 30.7,10.9 L 25.5,24.5 L 22.5,10 L 19.5,24.5 L 14.3,10.9 L 14,25 L 6.5,13.5 L 9,26 z" />
            <path
              d="M 9,26 C 9,28 10.5,28 11.5,30 C 12.5,31.5 12.5,31 12,33.5 C 10.5,34.5 10.5,36 10.5,36 C 9,37.5 11,38.5 11,38.5 C 17.5,39.5 27.5,39.5 34,38.5 C 34,38.5 35.5,37.5 34,36 C 34,36 34.5,34.5 33,33.5 C 32.5,31 32.5,31.5 33.5,30 C 34.5,28 36,28 36,26 C 27.5,24.5 17.5,24.5 9,26 z"
              fill={`url(#${baseGradId})`}
            />
          </g>
          <path
            d="M 11.5,30 C 16,28.8 29,28.8 33.5,30 M 12,33.5 C 18,32.3 27,32.3 33,33.5"
            stroke={detailStroke}
            strokeWidth="1.15"
            fill="none"
            opacity="0.78"
          />
          <path
            d="M 10.5,36.2 C 18,37.3 27,37.3 34.5,36.2"
            stroke={grainStroke}
            strokeWidth="1"
            fill="none"
          />
        </svg>
      );

    case 'k':
      return (
        <svg viewBox="0 0 45 45" className={className} style={svgStyle} aria-hidden="true">
          {renderDefs()}
          <g
            fill={`url(#${bodyGradId})`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M 22.5,11.63 L 22.5,6" />
            <path d="M 20,8 L 25,8" />
            <path d="M 22.5,25 C 22.5,25 27,17.5 25.5,14.5 C 25.5,14.5 24.5,12 22.5,12 C 20.5,12 19.5,14.5 19.5,14.5 C 18,17.5 22.5,25 22.5,25" />
            <path d="M 11.5,37 C 17,40.5 27,40.5 32.5,37 L 32.5,30 C 32.5,30 41.5,25.5 38.5,19.5 C 34.5,13 25,16 22.5,23.5 L 22.5,27 L 22.5,23.5 C 19,16 9.5,13 6.5,19.5 C 3.5,25.5 11.5,29.5 11.5,29.5 L 11.5,37 z" />
          </g>
          <ellipse cx="14.5" cy="21" rx="4" ry="4.5" fill={`url(#${sheenGradId})`} />
          <path
            d="M 11.5,30 C 17,27 27,27 32.5,30 M 11.5,33.5 C 17,30.5 27,30.5 32.5,33.5 M 11.5,37 C 17,34 27,34 32.5,37"
            stroke={detailStroke}
            strokeWidth="1.15"
            fill="none"
            opacity="0.82"
          />
          <path
            d="M 8.5,21.5 C 11,18 16,18 18.5,22 M 26.5,22 C 29,18 34,18 36.5,21.5"
            stroke={grainStroke}
            strokeWidth="1"
            fill="none"
          />
        </svg>
      );
  }
};
