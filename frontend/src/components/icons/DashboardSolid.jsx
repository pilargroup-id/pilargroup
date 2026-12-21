// Filled dashboard icon (@untitledui/icons only ships outline icons).
function DashboardSolid({ size = 24, color = 'currentColor', ...props }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      {...props}
    >
      <rect x="2.5" y="2.5" width="8.5" height="11" rx="2" />
      <rect x="13" y="2.5" width="8.5" height="6.5" rx="2" />
      <rect x="13" y="11" width="8.5" height="10.5" rx="2" />
      <rect x="2.5" y="15.5" width="8.5" height="6" rx="2" />
    </svg>
  )
}

export default DashboardSolid
