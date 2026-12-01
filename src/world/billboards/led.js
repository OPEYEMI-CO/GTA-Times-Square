// The screen as a physical LED wall (wave 2, stage 1). ?led=0 turns all of it off (the old flat, fixed-brightness screen).
//
// What a real wall of LED cabinets does that a flat emissive rectangle does not:
//   - it runs on a light sensor, so against the exposure of the hour its white sits just under paper white
//     after dark (colour is held, nothing clips) and well under a sunlit wall by day, when the black face
//     of the wall also picks up some daylight and the picture loses its blacks (screenLevel, uWash);
//   - close to, the picture is a grid of lamps on a black face (2 cm apart here: ?ledpitch=0.02). The grid
//     is drawn filtered: each lamp's edge is as wide as a pixel, and as the lamps approach two pixels apart
//     the pattern is replaced by its own mean, so it dissolves with distance and never shimmers;
//   - it is brightest square on and dims and warms a little toward the side (the lamps sit in pockets);
//   - it is built of 0.96 m cabinets that never quite match: a few percent of brightness and tint from one
//     to the next, hairline seams between them, and now and then one that is going;
//   - what it shows has real darks (shadeAd: each advert is lit like a photograph, not filled like a flag).
export const LED = (G) => G.params.led !== '0';

// Screen white in scene units for a time-of-day preset, the daylight on the wall's face, and how much of a day it is (0..1).
export function screenLevel(p) {
  const c = p.sun.color, lum = ((c >> 16 & 255) * 0.2126 + (c >> 8 & 255) * 0.7152 + (c & 255) * 0.0722) / 255;
  const pre = (p.post.exposure ?? 1) * 0.32;                                        // scene units -> the tone curve's input
  const sunlit = (p.sun.intensity * 0.255 * lum + (p.sky.env ?? 1) * 0.6) * pre;    // a white wall in the sun, roughly
  const t = Math.min(1, Math.max(0, sunlit / 0.6)), day = t * t * (3 - 2 * t);
  const white = 0.93 + (0.53 - 0.93) * day;                                         // where screen white lands going into the curve
  const amb = (p.sun.intensity * 0.3 / Math.PI * lum + (p.sky.env ?? 1) * 0.5) * 0.02;   // daylight off the black face (louvred, black-masked: two percent reflective, so a dark advert keeps some black by day)
  return { k: white / pre, day, wash: [amb, amb, amb * 1.06] };
}

// Light an advert like a photograph: a pool of light somewhere in the frame, falling away to a quarter at the far corners.
export function shadeAd(ctx, x, y, w, h, r) {
  const cx = x + w * r.range(0.2, 0.8), cy = y + h * r.range(0.25, 0.75), R = Math.hypot(w, h) * r.range(0.62, 0.95);
  const g = ctx.createRadialGradient(cx, cy, R * 0.12, cx, cy, R), lo = Math.round(r.range(58, 112));
  g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#d2d2d2'); g.addColorStop(1, `rgb(${lo},${lo},${lo + 6})`);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
}

export const LED_VERT_PARS = 'attribute vec4 aLed; varying vec4 vLed; varying vec3 vView; ';
export const LED_VERT = ' vLed = aLed; vView = cameraPosition - position;';
export const LED_FRAG_PARS = 'uniform vec3 uWash; uniform float uPitch; uniform float uMirror; uniform float uSat; varying vec4 vLed; varying vec3 vView; ';
export const LED_FRAG = /* glsl */`
        #ifdef BB_LED
        {
          vec2 ledM = vLuv * abs( vLed.xy );                                  // metres across the face (x < 0: the store's own screens)
          float ledOwn = step( vLed.x, 0.0 );
          float ledMu = clamp( dot( normalize( vView ), vec3( vLed.z, 0.0, vLed.w ) ), 0.0, 1.0 );
          // cabinets: each its own brightness and tint, a hairline between them, one in seventy going dim
          vec2 cq = ledM / 0.96, ci = floor( cq ), cf = fract( cq ), cw = fwidth( cq );
          float ch = fract( sin( dot( ci + vAnim.w * 31.0, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ), ch2 = fract( ch * 57.31 );
          float cfade = 1.0 - smoothstep( 0.25, 0.6, max( cw.x, cw.y ) );
          bbC.rgb *= 1.0 + cfade * ( ( ch - 0.5 ) * 0.10 - step( 0.986, ch2 ) * 0.22 );
          bbC.rgb *= 1.0 + cfade * vec3( ch2 - 0.5, 0.0, 0.5 - ch2 ) * 0.04;
          vec2 ce = min( cf, 1.0 - cf );
          vec2 cs = ( 1.0 - smoothstep( vec2( 0.0016 ), vec2( 0.0016 ) + cw, ce ) ) * clamp( 0.0045 / max( cw, vec2( 1e-5 ) ), 0.0, 1.0 );   // (a 3 mm gap: by 20 m it is a few percent of a pixel)
          bbC.rgb *= 1.0 - 0.6 * max( cs.x, cs.y );
          // the lamps: a disc of light in each cell on a black face, mean 1 so the picture keeps its brightness as they dissolve
          vec2 lq = ledM / uPitch, lw = fwidth( lq );
          float lfw = max( lw.x, lw.y ), lfade = 1.0 - smoothstep( 0.2, 0.5, lfw );
          if ( lfade > 0.0 ) {
            float ld = length( fract( lq ) - 0.5 ), la = max( lfw * 0.6, 0.02 );
            float lamp = 1.0 - smoothstep( 0.40 - la, 0.40 + la, ld );
            bbC.rgb *= mix( 1.0, 0.25 + 1.49 * lamp, lfade );
          }
          // off axis: a third of the light is gone by about 70 degrees and a quarter is left edge on, blue goes first
          // (the store's own screens are built to be seen from up and down the avenue: wide-angle lamps, most of the light kept)
          float off = ( 1.0 - ledMu ) * ( 1.0 - 0.75 * ledOwn );
          bbC.rgb *= ( 0.25 + 0.75 * pow( 1.0 - off, 0.5 ) ) * vec3( 1.0, 1.0 - 0.10 * off, 1.0 - 0.20 * off );
          bbC.rgb = mix( vec3( dot( bbC.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), bbC.rgb, 1.0 - 0.18 * off * off );
          // by day the wall is driven harder in colour (a sunlit screen would otherwise read pastel), then daylight lands on its face
          bbC.rgb = max( mix( vec3( dot( bbC.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), bbC.rgb, uSat ), 0.0 );
          bbC.rgb += uWash * ( 1.0 + 1.2 * off * off * off );
        }
        #endif
        // (wave 3: the screens are drawn in the wet-road mirror exactly as seen. The mirror-only gain they had, 0.7x near
        // to 2.0x far with a cut for the store's blades near it, and its soft cap are gone: the road's own Fresnel, blur
        // and ceiling shape the reflection, materials/shader.js rfPlanarRadiance. uMirror stays in the interface, unused.)`;
