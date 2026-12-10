import type { FootballClub } from '../shared/types';

interface ClubLogoProps {
  club: FootballClub;
  size?: number;
  className?: string;
}

export default function ClubLogo({ club, size = 34, className = '' }: ClubLogoProps) {
  const { primaryColor, secondaryColor, emblem, shortName } = club;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label={club.name}
    >
      {/* Classic football shield silhouette */}
      <path
        d="M20 2.5L34.5 7.2V19.6C34.5 28.4 28.4 34.9 20 37.8C11.6 34.9 5.5 28.4 5.5 19.6V7.2L20 2.5Z"
        fill={primaryColor}
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.5"
      />
      {/* Inner crest motif */}
      {emblem === 'stripes' && (
        <g clipPath={`url(#clip_${club.id})`}>
          <rect x="12" y="3" width="5" height="35" fill={secondaryColor} fillOpacity="0.88" />
          <rect x="23" y="3" width="5" height="35" fill={secondaryColor} fillOpacity="0.88" />
        </g>
      )}
      {emblem === 'chevron' && (
        <path
          d="M7 16L20 24L33 16V21L20 29L7 21V16Z"
          fill={secondaryColor}
          fillOpacity="0.9"
        />
      )}
      {emblem === 'cross' && (
        <>
          <rect x="18" y="6" width="4" height="27" fill={secondaryColor} fillOpacity="0.88" />
          <rect x="9" y="16" width="22" height="4" fill={secondaryColor} fillOpacity="0.88" />
        </>
      )}
      {emblem === 'diamond' && (
        <path
          d="M20 7.5L30 20L20 32.5L10 20L20 7.5Z"
          fill={secondaryColor}
          fillOpacity="0.24"
          stroke={secondaryColor}
          strokeWidth="1.4"
        />
      )}
      {emblem === 'star' && (
        <path
          d="M20 6.8L22.2 11.4L27.2 12.1L23.6 15.6L24.5 20.6L20 18.2L15.5 20.6L16.4 15.6L12.8 12.1L17.8 11.4L20 6.8Z"
          fill={secondaryColor}
          fillOpacity="0.28"
        />
      )}
      {emblem === 'crown' && (
        <path
          d="M12.5 14L15 9L20 12.2L25 9L27.5 14H12.5Z"
          fill="#facc15"
        />
      )}
      {emblem === 'sun' && (
        <circle cx="20" cy="14" r="5" fill={secondaryColor} fillOpacity="0.28" />
      )}
      {emblem === 'wings' && (
        <path
          d="M9 14C12.5 11.5 16.5 12 20 15C23.5 12 27.5 11.5 31 14L27 18.5H13L9 14Z"
          fill={secondaryColor}
          fillOpacity="0.26"
        />
      )}
      {emblem === 'leopard' && (
        <path
          d="M7.5 10.5L32.5 27.5"
          stroke={secondaryColor}
          strokeWidth="3.5"
          strokeOpacity="0.82"
        />
      )}
      {(emblem === 'crow' || emblem === 'shield') && (
        <circle
          cx="20"
          cy="19"
          r="9.5"
          stroke={secondaryColor}
          strokeOpacity="0.32"
          strokeWidth="1.3"
        />
      )}

      <defs>
        <clipPath id={`clip_${club.id}`}>
          <path d="M20 2.5L34.5 7.2V19.6C34.5 28.4 28.4 34.9 20 37.8C11.6 34.9 5.5 28.4 5.5 19.6V7.2L20 2.5Z" />
        </clipPath>
      </defs>

      {/* Center readable club badge plate */}
      <rect
        x="8"
        y="14"
        width="24"
        height="11.5"
        rx="3.2"
        fill="rgba(8, 14, 26, 0.86)"
        stroke={secondaryColor}
        strokeOpacity="0.6"
        strokeWidth="0.8"
      />
      <text
        x="20"
        y="22.1"
        textAnchor="middle"
        fill="#f8fafc"
        fontSize={shortName.length > 3 ? '7.2' : '8.2'}
        fontWeight="800"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        letterSpacing="0.4"
      >
        {shortName}
      </text>
    </svg>
  );
}
