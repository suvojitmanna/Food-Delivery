const BaseSvg = ({
  size = 20,
  color = "currentColor",
  strokeWidth = 2,
  fill = "none",
  viewBox = "0 0 24 24",
  className = "",
  children,
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox={viewBox}
    fill={fill}
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`inline-block shrink-0 align-middle ${className}`}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    {children}
  </svg>
);

export const ChevronDownIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
  </BaseSvg>
);

export const ArrowRightIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
  </BaseSvg>
);

export const PlusIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M12 4.5v15m7.5-7.5h-15" />
  </BaseSvg>
);
