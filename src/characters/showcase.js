// Showcase for ?show=characters : a line-up, a walker, a runner and the first-person rig on the wet stage.
// Extra URL parameters:  pose=aim | handsup | die | drive | hit | crouch   (applied to the line-up)
//                        lod=far (force the distant meshes)   peds=1 (line up all pedestrian variants)
import { create } from './index.js';

export async function showcase(G) {
  G.util.stage({ size: 60, sidewalk: true });
  const api = await create(G);
  G.characters = api; G.mods.characters = api;
  const P = G.params, pose = P.pose || '';
  if (P.turn) return turnStage(G, api);
  if (P.lineup) return lineupStage(G, api);
  // dusk street light: a sodium lamp overhead, a shop-window glow from the camera side, a cool sign
  G.render.addLight({ type: 'point', pos: [-0.5, 5.2, 2.2], color: 0xffc58a, intensity: 380, distance: 22, halo: false });
  G.render.addLight({ type: 'point', pos: [3.5, 2.4, 5.5], color: 0xffe6c8, intensity: 70, distance: 16 });
  G.render.addLight({ type: 'point', pos: [-3.5, 2.6, 5.0], color: 0xbcd4ff, intensity: 70, distance: 14 });
  G.render.addLight({ type: 'point', pos: [-9, 5.2, 4.2], color: 0xffb46a, intensity: 420, distance: 22 });
  G.render.addLight({ type: 'point', pos: [-5, 2.2, 7.5], color: 0x9fc4ff, intensity: 60, distance: 14 });
  G.render.addLight({ type: 'point', pos: [6.4, 2.6, 0.2], color: 0xffd9b0, intensity: 60, distance: 10 });

  const row = [];
  const lineup = P.peds ? [0, 1, 2, 3, 4, 5, 6, 7].map((v) => ['ped', v]) : [['player'], ['robber'], ['cop'], ['ped', 0], ['ped', 3]];
  lineup.forEach(([kind, variant], i) => row.push(api.spawn(kind, { x: (i - (lineup.length - 1) / 2) * 1.0, y: 0, z: 0, heading: 0, variant })));
  const walker = api.spawn('player', { x: -6, y: 0, z: 3, heading: -Math.PI / 2 });
  const runner = api.spawn('player', { x: -6, y: 0, z: 6, heading: -Math.PI / 2 });
  const walker2 = api.spawn('ped', { x: -4, y: 0, z: 8.5, heading: Math.PI / 2, variant: 2 });
  walker.setMotion({ speed: 1.5 }); runner.setMotion({ speed: 5.2 }); walker2.setMotion({ speed: 1.35 });
  const body = api.spawn('ped', { x: 3.6, y: 0, z: 3.4, heading: 0.6, variant: 4 });
  const driver = api.spawn('ped', { x: 5.2, y: 0, z: 6, heading: -0.5, variant: 1 });
  if (pose === 'die' || P.all) body.play('die');
  if (pose === 'drive' || P.all) driver.setState('driving');
  for (const c of row) {
    if (pose === 'aim') c.setMotion({ aiming: true, pitch: Number(P.pitch || 0) });
    if (pose === 'aimwalk') c.setMotion({ aiming: true, speed: 1.4 });
    if (pose === 'handsup') c.play('hands_up');
    if (pose === 'die') c.play('die');
    if (pose === 'drive') c.setState('driving');
    if (pose === 'crouch') c.setMotion({ crouch: 1 });
    if (pose === 'walk') c.setMotion({ speed: 1.5 });
  }
  // strobe=walk|run|aimwalk|idle|drive : eight copies of one character frozen an eighth of a stride apart, in a row at
  // z = -10 (a motion strip in one screenshot). who=player|robber|cop|ped  sv=<variant>  sh=<heading, rad>  sspeed=<m/s>
  //   side:   cam=0,1.2,-3,0,0.95,-10 fov=50      behind (sh=3.1416): cam=0,1.6,-3,0,0.9,-10
  if (P.strobe) {
    const who = P.who || 'player', h = Number(P.sh ?? Math.PI / 2), sp = Number(P.sspeed ?? ({ walk: 1.5, run: 5.2, aimwalk: 1.4, jog: 3.2 })[P.strobe] ?? 0);
    G.render.addLight({ type: 'point', pos: [-2, 5.2, -6.5], color: 0xffc58a, intensity: 420, distance: 24 });
    G.render.addLight({ type: 'point', pos: [4, 2.6, -5.5], color: 0xbcd4ff, intensity: 90, distance: 16 });
    for (let i = 0; i < 8; i++) {
      const c = api.spawn(who, { x: (i - 3.5) * 1.15, y: 0, z: -10, heading: h, variant: Number(P.sv ?? i) });
      c.anim.phase = i / 8; c.anim.t = i * 0.9;
      c.setMotion({ speed: sp, aiming: P.strobe === 'aimwalk' });
      if (P.strobe === 'drive') { if (i > 3) c.setState('driving'); else c.play('enter_car'); }
    }
  }
  // far=<metres>: the pedestrian variants (from pv0=<first variant>) in two rows at that distance, on their distant meshes if beyond 17 m
  if (P.far) {
    const d = Number(P.far), v0 = Number(P.pv0 || 0);
    G.render.addLight({ type: 'point', pos: [0, 5.2, -d + 3], color: 0xffc58a, intensity: 420, distance: 24 });
    G.render.addLight({ type: 'point', pos: [5, 2.6, -d + 4], color: 0xffe6c8, intensity: 120, distance: 16 });
    for (let i = 0; i < 16; i++) { const c = api.spawn('ped', { x: (i % 8 - 3.5) * 1.3 + (i > 7 ? 0.6 : 0), y: 0, z: -d - (i > 7 ? 2.5 : 0), heading: i > 7 ? Math.PI : 0, variant: v0 + i }); c.setMotion({ speed: i % 3 ? 1.4 : 0 }); c.anim.phase = i * 0.13; }
  }
  if (P.lod === 'far') for (const c of api.list) { c.near.visible = false; c.far.visible = true; }

  // first-person rig at one side; its own camera position is the group's origin
  const fp = api.createFirstPersonRig();
  fp.group.position.set(6, 1.65, 2); G.scene.add(fp.group);
  G.camera.layers.enable(2);
  if (P.fpaim) fp.setAim(true);

  let t = 0, fired = false;
  console.log('[characters] tris ' + JSON.stringify({ player: row[0].tris, robber: row[1].tris, cop: row[2].tris, fp: Math.round(fp.tris) }));
  return {
    cam: [0, 1.5, 4.6], target: [0, 1.0, 0], fov: 45,
    update(dt) {
      t += dt;
      if (P.lod !== 'far') api.update(dt); else { for (const c of api.list) { c.near.visible = false; c.far.visible = true; } api.update(dt); for (const c of api.list) { c.near.visible = false; c.far.visible = true; } }
      fp.update(dt);
      if (pose === 'hit' && !fired && t > 0.1) { fired = true; for (const c of row) c.play('hit'); }
      if (P.shoot && !fired && t > Number(P.shoot)) { fired = true; for (const c of row) c.play('shoot'); fp.fire(); }
    },
  };
}

// ?show=characters&lineup=1 : everybody in a row on the open stage, under the hour's own light (?tod=midday | night ...):
// the lead, the lead in the leather jacket, the cameo, the robber with the boxes, an officer, eight pedestrians.
//   peds=a,b,c...  which pedestrian variants (default eight different ones)   yaw=<degrees> turn them all
function lineupStage(G, api) {
  const P = G.params, vs = (P.peds && P.peds !== '1' ? P.peds.split(',').map(Number) : [2, 3, 6, 9, 5, 14, 7, 20]);
  const who = [['player'], ['player', 0, 'jacket'], ['robber', 0, 'boxes'], ['cop', 1], ...vs.map((v) => ['ped', v])];
  const yaw = Number(P.yaw || 0) * Math.PI / 180, row = [];
  if (G.tod?.name !== 'midday') { G.render.addLight({ type: 'point', pos: [-3, 5, 4], color: 0xffc58a, intensity: 420, distance: 24 }); G.render.addLight({ type: 'point', pos: [4, 5, 4], color: 0xffe0c0, intensity: 420, distance: 24 }); }
  who.forEach(([kind, variant, extra], i) => {
    const c = api.spawn(kind, { x: (i - (who.length - 1) / 2) * 0.92, y: 0, z: 0, heading: yaw, variant });
    if (extra === 'jacket') c.setJacket?.(true);
    if (extra === 'boxes') c.setProp?.('gpu_boxes', true);
    if (kind !== 'robber' && kind !== 'cop') c.hasGun = false;
    if (P.walk) c.setMotion({ speed: 1.3 });
    row.push(c);
  });
  console.log('[characters] lineup tris ' + JSON.stringify(row.map((c) => c.kind + ':' + (c.tris.near + (c.tris.jacket || 0)))));
  return { cam: [0, 1.0, 6.1], target: [0, 0.93, 0], fov: 44, update(dt) { api.update(dt); } };
}

// ?show=characters&turn=1 : the lead alone on a neutral grey stage, for judging form and materials.
//   yaw=<degrees>   turn him (0 faces the camera, 90 shows his right side, 180 his back)
//   pose=stand (default) | a | t | walk | run | aim | drive | die | hit | handsup
//   tc=x,y,z,tx,ty,tz   camera position and target in the stage's own frame (+Z toward the default camera)
// The time of day is midday unless ?tod= says otherwise; the stage is turned so the sun is a key light from front left.
function turnStage(G, api) {
  const THREE = G.THREE, P = G.params, pose = P.pose || 'stand';
  if (!P.tod) G.tod.set('midday');
  const grey = new THREE.MeshStandardMaterial({ color: 0x2b2c2e, roughness: 0.96, metalness: 0 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64).rotateX(-Math.PI / 2), grey); floor.receiveShadow = true; floor.position.y = 0.002; G.scene.add(floor);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 12, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a3b3d, roughness: 0.96, side: THREE.BackSide })); wall.position.y = 6; G.scene.add(wall);
  const sd = G.render.sunDir, az = Math.atan2(sd.x, sd.z) - 0.75, sa = Math.sin(az), ca = Math.cos(az);
  const W = (x, y, z) => [x * ca + z * sa, y, -x * sa + z * ca];   // stage frame -> world
  G.render.addLight({ type: 'point', pos: W(2.6, 1.5, 3.2), color: 0xdde6ff, intensity: 260, distance: 14 });
  G.render.addLight({ type: 'point', pos: W(-1.2, 1.2, 3.6), color: 0xfff0dc, intensity: 150, distance: 14 });
  G.render.addLight({ type: 'point', pos: W(1.8, 2.6, -3.0), color: 0xffffff, intensity: 420, distance: 14 });
  G.render.addLight({ type: 'point', pos: W(-2.6, 2.2, -2.4), color: 0xcfe0ff, intensity: 300, distance: 14 });
  const c = api.spawn(P.who || 'player', { x: 0, y: 0, z: 0, heading: az + Number(P.yaw || 0) * Math.PI / 180 });
  if (P.jacket === '1') c.setJacket?.(true);
  if (pose === 'walk') c.setMotion({ speed: 1.5 }); if (pose === 'run') c.setMotion({ speed: 5.2 }); if (pose === 'aim') c.setMotion({ aiming: true, pitch: Number(P.pitch || 0) });
  if (pose === 'drive') c.setState('driving'); if (pose === 'die') c.play('die'); if (pose === 'handsup') c.play('hands_up');
  if (P.phase) c.anim.phase = Number(P.phase);
  if (P.gun === '0') c.hasGun = false;
  const e = new THREE.Euler(), set = (b, x, y, z) => b.quaternion.setFromEuler(e.set(x, y, z));
  const tc = P.tc ? P.tc.split(',').map(Number) : [0, 0.98, 5.4, 0, 0.93, 0];
  let t = 0, fired = false;
  console.log('[characters] lead tris ' + JSON.stringify(c.tris));
  return {
    cam: W(tc[0], tc[1], tc[2]), target: W(tc[3] ?? 0, tc[4] ?? 0.93, tc[5] ?? 0), fov: Number(P.fov || 24),
    update(dt) {
      t += dt; api.update(dt);
      if (pose === 'hit' && !fired && t > 0.1) { fired = true; c.play('hit'); }
      if (pose === 'a' || pose === 't') {
        for (const x of c.boneList) { x.quaternion.identity(); x.position.copy(x.userData.rest); }
        const a = pose === 't' ? 1.42 : 0.44; set(c.bones.upperarmL, 0, 0, a); set(c.bones.upperarmR, 0, 0, -a);
        if (c.fingers) for (let i = 0; i < 15; i++) { c.fingers.L[i].quaternion.copy(c.fingers.q.open.L[i]); c.fingers.R[i].quaternion.copy(c.fingers.q.open.R[i]); }
        if (c.slide) c.slide.parent.visible = false;
      }
    },
  };
}
