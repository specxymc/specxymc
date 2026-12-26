export function Avatar({ name }: { name: string }) {
  const h = [...name].reduce((n, c) => n * 7 + c.charCodeAt(0), 0) % 360
  return (
    <svg viewBox="0 0 8 8" className="avatar" aria-hidden="true" shapeRendering="crispEdges">
      <rect width="8" height="8" fill="#dca382" />
      <path fill={'hsl(' + h + ',45%,32%)'} d="M0 0h8v4H7V3H5V2H4V3H2v1H0z" />
      <path fill={'hsl(' + h + ',48%,45%)'} d="M0 1h2v1H0zm4-1h2v1H4z" />
      <path fill="white" d="M1 4h2v1H1zm4 0h2v1H5z" />
      <path fill="#291e3d" d="M2 4h1v1H2zm3 0h1v1H5zM3 6h2v1H3z" />
    </svg>
  )
}
