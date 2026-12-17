import type { ReactNode } from "react";

type P = { className?: string };

function Svg({
  className,
  fill = "none",
  children,
}: P & { fill?: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const CheckIcon = ({ className }: P) => (
  <Svg className={className}><path d="M20 6 9 17l-5-5" /></Svg>
);
export const PlusIcon = ({ className }: P) => (
  <Svg className={className}><path d="M5 12h14M12 5v14" /></Svg>
);
export const XIcon = ({ className }: P) => (
  <Svg className={className}><path d="M18 6 6 18M6 6l12 12" /></Svg>
);
export const ChevronLeftIcon = ({ className }: P) => (
  <Svg className={className}><path d="m15 18-6-6 6-6" /></Svg>
);
export const ChevronRightIcon = ({ className }: P) => (
  <Svg className={className}><path d="m9 18 6-6-6-6" /></Svg>
);
export const ChevronDownIcon = ({ className }: P) => (
  <Svg className={className}><path d="m6 9 6 6 6-6" /></Svg>
);
export const SunIcon = ({ className }: P) => (
  <Svg className={className}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4" />
  </Svg>
);
export const CalendarIcon = ({ className }: P) => (
  <Svg className={className}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </Svg>
);
export const GamepadIcon = ({ className }: P) => (
  <Svg className={className}>
    <rect x="2" y="7" width="20" height="11" rx="5" />
    <path d="M7 10.5v4M5 12.5h4" />
    <circle cx="16" cy="11.5" r=".6" />
    <circle cx="18.5" cy="13.5" r=".6" />
  </Svg>
);
export const ClockIcon = ({ className }: P) => (
  <Svg className={className}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </Svg>
);
export const PencilIcon = ({ className }: P) => (
  <Svg className={className}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </Svg>
);
export const TrashIcon = ({ className }: P) => (
  <Svg className={className}>
    <path d="M3 6h18" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </Svg>
);
export const StarIcon = ({ className, filled }: P & { filled?: boolean }) => (
  <Svg className={className} fill={filled ? "currentColor" : "none"}>
    <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />
  </Svg>
);
export const ImageIcon = ({ className }: P) => (
  <Svg className={className}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="9" cy="9" r="2" />
    <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
  </Svg>
);
export const SparklesIcon = ({ className }: P) => (
  <Svg className={className}>
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
    <path d="M19 17v4M17 19h4" />
  </Svg>
);
export const AlignLeftIcon = ({ className }: P) => (
  <Svg className={className}><path d="M17 10H3M21 6H3M21 14H3M17 18H3" /></Svg>
);
export const AlertIcon = ({ className }: P) => (
  <Svg className={className}>
    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <path d="M12 9v4M12 17h.01" />
  </Svg>
);

export const SearchIcon = ({ className }: P) => (
  <Svg className={className}>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </Svg>
);

export const ChartIcon = ({ className }: P) => (
  <Svg className={className}>
    <path d="M3 3v18h18" />
    <path d="M8 17v-6M13 17V7M18 17v-3" />
  </Svg>
);

export const MoreIcon = ({ className }: P) => (
  <Svg className={className}>
    <circle cx="5" cy="12" r="1" />
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
  </Svg>
);

export const RepeatIcon = ({ className }: P) => (
  <Svg className={className}>
    <path d="m17 2 4 4-4 4" />
    <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
    <path d="m7 22-4-4 4-4" />
    <path d="M21 13v1a4 4 0 0 1-4 4H3" />
  </Svg>
);
export const ArrowRightIcon = ({ className }: P) => (
  <Svg className={className}>
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </Svg>
);

export const ListIcon = ({ className }: P) => (
  <Svg className={className}>
    <path d="M8 6h13M8 12h13M8 18h13" />
    <path d="M3 6h.01M3 12h.01M3 18h.01" />
  </Svg>
);
export const CheckCircleIcon = ({ className }: P) => (
  <Svg className={className}>
    <circle cx="12" cy="12" r="10" />
    <path d="m9 12 2 2 4-4" />
  </Svg>
);

export const BellIcon = ({ className }: P) => (
  <Svg className={className}>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </Svg>
);

export const SpinnerIcon = ({ className }: P) => (
  <Svg className={className}>
    <path d="M21 12a9 9 0 1 1-6.2-8.55" />
  </Svg>
);

export const MinusIcon = ({ className }: P) => (
  <Svg className={className}><path d="M5 12h14" /></Svg>
);