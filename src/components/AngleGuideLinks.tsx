import { ANGLE_ROUTES } from '../data/angleRoutes';

export function AngleGuideLinks({ home = false }: { home?: boolean }) {
  return (
    <nav className={home ? 'arrival-angle-guides' : 'mys-mono-nav'} aria-label="Single-angle guides">
      {home && <strong>Explore one angle at a time</strong>}
      {ANGLE_ROUTES.map(guide => (
        <a key={guide.path} href={`${guide.path}/`}>{guide.planet} {guide.angle} line</a>
      ))}
    </nav>
  );
}
