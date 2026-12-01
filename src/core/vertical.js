// Vertical (portrait) mode: a window taller than it is wide (a monitor turned on its side, recorded for short-form
// video) gets its own camera and layout. Landscape is untouched: with the window wider than tall, nothing here
// changes a single pixel (tools/vertical.mjs compares the picture with main's).
//
//   switch   G.vertical.on follows the window live (a resize, or the window moved to another monitor), both ways;
//            <html> carries the class "vertical" while it is on, and every portrait style hangs off that class.
//   lens     three.js's fov is vertical, so a 9:16 window kept at landscape's 58 degrees would see only about 34
//            degrees across. In portrait the camera instead holds the view across: whatever fov a camera asks for
//            (the shoulder camera's 58, aiming's 46, the chase camera's 57 widening with speed, a cut-scene's 44) is
//            read as a landscape design value and turned into the same width of view as the shoulder camera's 58
//            would give at HFOV degrees across, so every mode's own zoom stays a ratio on top (in tan space, the way
//            a lens zooms). The vertical fov then follows from the window's aspect (about 101 degrees at 9:16).
//   rise     the lens can be shifted (an architect's rise: the camera stays level, the picture slides) so the lead sits
//            low in the frame and the city fills the top, without tilting the view and converging the buildings.
//            camera.userData.vshift is the share of the picture height the content moves down (the player's camera
//            sets it per mode); the view's own axis, and so the crosshair, moves down with it.
// The camera keeps the fov it was asked for in camera.fov; camera.userData.vfov is the vertical fov it really renders
// in portrait (absent in landscape), for the few places that measure pixels from the fov.
import * as THREE from 'three';

export const VERT = {
  hfov: 70,      // degrees across, for the shoulder camera's 58
  ref: 58,       // the landscape fov that maps to hfov
};
const D2R = Math.PI / 180;
const K = Math.tan(VERT.hfov * D2R / 2) / Math.tan(VERT.ref * D2R / 2);

// the vertical fov (degrees) a camera that asks for fov renders at this aspect, in portrait
export function verticalFov(fov, aspect) {
  const tanH = Math.tan(fov * D2R / 2) * K;
  return 2 * Math.atan(tanH / aspect) / D2R;
}

export function makeVertical(G) {
  const root = document.documentElement, cam = G.camera, params = G.params || {};
  const size = () => [Number(params.w) || window.innerWidth, Number(params.h) || window.innerHeight];
  const api = { on: false };
  const proto = THREE.PerspectiveCamera.prototype.updateProjectionMatrix;
  let viewMine = false;
  // In portrait the projection is built from the converted fov and the rise; in landscape it is three's own, untouched.
  cam.updateProjectionMatrix = function () {
    if (!(this.aspect < 1)) {
      if (viewMine) { this.view = null; viewMine = false; delete this.userData.vfov; }
      return proto.call(this);
    }
    const asked = this.fov, k = this.userData.vshift || 0;
    const vfov = verticalFov(asked, this.aspect);
    if (k) {
      if (!this.view || !viewMine) { this.view = { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 }; viewMine = true; }
      this.view.offsetY = -k;
    } else if (viewMine) { this.view = null; viewMine = false; }
    this.fov = vfov; proto.call(this); this.fov = asked;
    this.userData.vfov = vfov;
  };
  function update() {
    const [w, h] = size(), on = h > w;
    if (on === api.on) return;
    api.on = on; root.classList.toggle('vertical', on);
    if (!on) { cam.userData.vshift = 0; }
    G.events?.emit?.('vertical', { on });
  }
  // (registered before main.js's own resize listener, which sets the camera's aspect and rebuilds the projection)
  window.addEventListener('resize', update);
  update();
  return api;
}
