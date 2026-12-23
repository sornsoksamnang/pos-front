// Small 20px line icons, drawn for this app so we don't pull in an icon package.

type IconProps = React.SVGProps<SVGSVGElement>;

function Icon({ children, ...props }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="size-5 shrink-0"
      {...props}
    >
      {children}
    </svg>
  );
}

export const RegisterIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="9" width="14" height="8" rx="1.5" />
    <path d="M6 9V4h8v5M7 13h2M11 13h2" />
  </Icon>
);

export const ReceiptIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 2.5h10v15l-2-1.3-1.7 1.3-1.6-1.3-1.7 1.3L6.3 16.2 5 17.5z" />
    <path d="M8 7h4M8 10h4" />
  </Icon>
);

export const BoxIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 6.5 10 3l7 3.5v7L10 17l-7-3.5z" />
    <path d="M3 6.5 10 10l7-3.5M10 10v7" />
  </Icon>
);

export const ChartIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 17h14M5.5 14V9M10 14V4.5M14.5 14v-7" />
  </Icon>
);

export const PeopleIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="7.5" cy="7" r="2.8" />
    <path d="M2.5 16.5c.6-2.6 2.6-4 5-4s4.4 1.4 5 4M13 4.6a2.6 2.6 0 0 1 0 4.8M14.5 12.7c1.5.5 2.6 1.8 3 3.8" />
  </Icon>
);

export const KeyIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="7" cy="12.5" r="3.5" />
    <path d="m9.5 10 6-6M13.5 6l2 2" />
  </Icon>
);

export const ExitIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 3.5H4.5v13H8M12.5 6.5 16 10l-3.5 3.5M16 10H8" />
  </Icon>
);

export const SearchIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="9" cy="9" r="5.5" />
    <path d="m13 13 4 4" />
  </Icon>
);

export const TagIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 3.5h6.5l7.5 7.5-6 6-7.5-7.5z" />
    <circle cx="7" cy="7.5" r="1.2" />
  </Icon>
);

export const HomeIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 9 10 3.5 16.5 9v7.5h-4.5v-4.5h-4v4.5H3.5z" />
  </Icon>
);

export const PlusIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 4.5v11M4.5 10h11" />
  </Icon>
);

export const CartIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.5 3.5h2l1.8 9h8.9l1.6-6.5H5.4" />
    <circle cx="7.5" cy="16" r="1.2" />
    <circle cx="14" cy="16" r="1.2" />
  </Icon>
);

export const ChevronIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m7.5 4.5 5.5 5.5-5.5 5.5" />
  </Icon>
);

export const ClockIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="10" cy="10" r="7" />
    <path d="M10 6v4l2.5 2" />
  </Icon>
);

export const PersonIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="10" cy="7" r="3.2" />
    <path d="M3.8 17c.8-3.2 3.2-5 6.2-5s5.4 1.8 6.2 5" />
  </Icon>
);

export const DrawerIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="2.5" y="5" width="15" height="10" rx="1.5" />
    <circle cx="10" cy="10" r="2" />
    <path d="M5.5 8v4M14.5 8v4" />
  </Icon>
);

export const GearIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="10" cy="10" r="2.5" />
    <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
  </Icon>
);

export const BarcodeIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 5v10M6 5v10M8.5 5v10M12 5v10M14.5 5v10M17 5v10" />
  </Icon>
);

export const DownloadIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 3v9M6.5 8.5 10 12l3.5-3.5M4 15.5h12" />
  </Icon>
);

export const UndoIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7 5 3.5 8.5 7 12" />
    <path d="M3.5 8.5H12a4.5 4.5 0 0 1 0 9H9" />
  </Icon>
);

export const BagIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 7h12l-1 10H5L4 7Z" />
    <path d="M7.5 7V5.5a2.5 2.5 0 0 1 5 0V7" />
  </Icon>
);

export const StoreIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 8 5 3.5h10L16.5 8M3.5 8h13M3.5 8v8.5h13V8" />
    <path d="M8 16.5v-4h4v4" />
  </Icon>
);

export const MenuIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 6h13M3.5 10h13M3.5 14h13" />
  </Icon>
);

export const CloseIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Icon>
);

export const FilterIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 5.5h13M6 10h8M8.5 14.5h3" />
  </Icon>
);
