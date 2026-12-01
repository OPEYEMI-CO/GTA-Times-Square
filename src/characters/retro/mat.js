// The one material every retro character is drawn with: its painted atlas, diffuse light only (the city's lamps,
// sun, shadows and sky light all still fall on it), and next to no specular return: the look of a console game
// of the early 2000s, where a character's shine and creases were painted, not lit.
// Texels: up close each texel of the small atlas is drawn as a crisp square with a one-pixel soft edge (no
// blurry bilinear smear, no blocky aliasing); from where a texel is smaller than a pixel it is sampled as usual
// with mipmaps, so a distant crowd does not shimmer.
import * as THREE from 'three';
import { CH_FILL } from '../mats.js';

const DIFF_KNEE = '0.350', DIFF_MAX = 0.8;
const SHADER = {
  map: `#ifdef USE_MAP
    { vec2 rtS = vec2( uRtTex ), rtP = vMapUv * rtS, rtW = max( fwidth( rtP ), vec2( 1e-4 ) ), rtI = floor( rtP - 0.5 ), rtF = rtP - 0.5 - rtI;
      vec2 rtE = clamp( ( rtF - 0.5 ) / rtW + 0.5, 0.0, 1.0 );                     // crisp step between texels, one pixel wide
      vec2 rtUv = ( rtI + 0.5 + rtE ) / rtS;
      rtUv = mix( rtUv, vMapUv, smoothstep( 0.6, 1.1, max( rtW.x, rtW.y ) ) );     // smaller than a pixel: plain filtering
      vec4 sampledDiffuseColor = textureGrad( map, rtUv, dFdx( vMapUv ), dFdy( vMapUv ) );
      diffuseColor *= sampledDiffuseColor; }
  #endif`,
  light: `#include <aomap_fragment>
    { vec3 chFn = inverseTransformDirection( normalize( vNormal ), viewMatrix );
      reflectedLight.indirectDiffuse += uChFill * diffuseColor.rgb * ( 0.42 + 0.58 * clamp( 0.5 + 0.5 * chFn.y, 0.0, 1.0 ) ) * ( vec3( 1.0 ) + 0.22 * chFn.x * vec3( 1.0, -0.15, -1.0 ) ); }
    reflectedLight.directSpecular *= uRtSpec; reflectedLight.indirectSpecular *= uRtSpec;
    // coloured light (a green shop front, a red screen) tints people only half as much as it would a wall: under neon a
    // painted face and jacket keep their own colours and stay readable; the light's brightness is kept
    { vec3 chW = vec3( 0.2126, 0.7152, 0.0722 ); reflectedLight.directDiffuse = mix( vec3( dot( reflectedLight.directDiffuse, chW ) ), reflectedLight.directDiffuse, uRtSat ); }
    { vec3 chD = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse; float chM = max( chD.r, max( chD.g, chD.b ) );
      if ( chM > ${DIFF_KNEE} ) { float chK = ( ${DIFF_KNEE} + ${(DIFF_MAX - Number(DIFF_KNEE)).toFixed(3)} * ( 1.0 - exp( -( chM - ${DIFF_KNEE} ) / ${(DIFF_MAX - Number(DIFF_KNEE)).toFixed(3)} ) ) ) / chM;
        reflectedLight.directDiffuse *= chK; reflectedLight.indirectDiffuse *= chK; } }`,
};

// map: the atlas texture (or null for the flat-colour version the far crowd uses: vertex colours instead)
export function retroMaterial(map, { name = 'ch_retro', spec = 0.05, side = THREE.FrontSide, crisp = true } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: !map, roughness: 0.92, metalness: 0, side, envMapIntensity: 1 });
  m.name = name;
  const texSize = map ? map.userData.texSize || map.image.width : 1;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uChFill = CH_FILL; sh.uniforms.uRtTex = { value: texSize }; sh.uniforms.uRtSpec = { value: spec }; sh.uniforms.uRtSat = { value: 0.5 };
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uChFill;\nuniform float uRtTex;\nuniform float uRtSpec;\nuniform float uRtSat;\nvoid main() {')
      .replace('#include <map_fragment>', crisp ? SHADER.map : '#include <map_fragment>').replace('#include <aomap_fragment>', SHADER.light);
  };
  // crisp: texels drawn as squares up close (the code-built atlases); the Blender-painted ones are filtered as the
  // consoles of the time filtered them, bilinear with mipmaps
  m.customProgramCacheKey = () => 'ch_retro3_' + (map ? (crisp ? 'map' : 'mapf') : 'vc');
  return m;
}
