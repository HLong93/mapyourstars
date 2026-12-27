/**
 * Verified count of GeoNames cities15000 settlements bundled in `src/data/birthplaces.json`.
 * Kept in a tiny module so editorial pages (e.g. MethodologyPage) never pull the 1.37 MB
 * birthplace index into the main application bundle.
 */
export const BIRTHPLACE_COUNT = 22926;
