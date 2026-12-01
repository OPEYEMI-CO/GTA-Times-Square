// Debug aid, not loaded by the game. Casts a ray down on a grid of points and compares what the
// street geometry has there with G.surfaceAt / G.groundY. Run from the screenshot tool:
//   node tools/shot.mjs --q "show=street" --eval "import('/src/world/street/selfcheck.js').then(m => m.run())"
// It reports through console.error so the tool prints the result.
export function run(step = 2.37) {
  const G = window.__G, THREE = G.THREE, st = G.street;
  const want = { road: 'street:asphalt_wet', sidewalk: 'street:sidewalk_concrete', alley: 'street:alley_concrete' };
  const meshes = st.group.children.filter((m) => Object.values(want).includes(m.name) || m.name === 'street:curb');
  const rc = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(0, -1, 0);
  let n = 0, bad = 0, holes = 0, nearKerb = 0; const ex = [];
  for (let x = -169.3; x < 170; x += step) for (let z = -149.3; z < 150; z += step * 0.97) {
    const s = G.surfaceAt(x, z); if (s === 'lot') continue;
    n++;
    o.set(x, 5, z); rc.set(o, d);
    const hit = rc.intersectObjects(meshes, false)[0];
    if (!hit) { holes++; if (ex.length < 14) ex.push('HOLE ' + s + ' ' + x.toFixed(1) + ',' + z.toFixed(1)); continue; }
    const y = hit.point.y, gy = G.groundY(x, z);
    const okMat = hit.object.name === want[s] || (s === 'sidewalk' && hit.object.name === 'street:curb');
    if (Math.abs(y - gy) > 0.012 || !okMat) {
      // expected differences: kerb ramps, driveway aprons, the rounded corners, the alley dish and its end ramps
      const explained = (s === 'sidewalk' && y < gy && y > -0.001) || (s === 'alley' && y > -0.06 && y < 0.151);
      if (explained) nearKerb++; else { bad++; if (ex.length < 14) ex.push(s + ' ' + x.toFixed(1) + ',' + z.toFixed(1) + ' y=' + y.toFixed(3) + ' on ' + hit.object.name.slice(7)); }
    }
  }
  console.error('SELFCHECK points=' + n + ' unexplained=' + bad + ' holes=' + holes + ' ramps/dish=' + nearKerb + ' :: ' + ex.join(' | '));
}
