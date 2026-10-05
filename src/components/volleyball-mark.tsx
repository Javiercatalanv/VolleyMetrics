import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';

/**
 * Vector alternative to the PNG the welcome overlay renders. To go back to the
 * drawn mark, swap the <Image> in welcome-overlay.tsx for:
 *
 *   <VolleyballMark size={112} seam={colors.primary} />
 *
 * Volleyball, not a beach ball. A real ball is a cube mapped onto a sphere: three
 * faces visible from the front, meeting at a Y, each face combed with parallel
 * strips running perpendicular to its neighbour's. Repeating one face at 120° and
 * 240° produces that pinwheel. Seams that instead fan around the centre read as a
 * wireframe globe, which is the trap here.
 */
export function VolleyballMark({ size, seam }: { size: number; seam: string }) {
  const face = (
    <>
      {/* Panel boundary: one arm of the Y. */}
      <Path d="M50 50 C 47 36 47 19 49 4" />
      {/* Two strips across the face, parallel to the neighbouring arm. */}
      <Path d="M62 57 C 65 40 65 22 62 6" />
      <Path d="M75 64 C 79 48 80 29 75 12" />
    </>
  );

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id="ball">
          <Circle cx={50} cy={50} r={46} />
        </ClipPath>
      </Defs>

      <Circle cx={50} cy={50} r={46} fill="#FFFFFF" />

      <G clipPath="url(#ball)" stroke={seam} strokeWidth={4.5} strokeLinecap="round" fill="none">
        <G>{face}</G>
        <G rotation={120} origin="50, 50">
          {face}
        </G>
        <G rotation={240} origin="50, 50">
          {face}
        </G>
      </G>
    </Svg>
  );
}
