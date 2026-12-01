// The pause map uses the same streets, piers and coordinate transform as the live radar.
export function makePauseMap(G, world, panel) {
  const canvas = panel.querySelector('canvas'), ctx = canvas.getContext('2d');
  const label = panel.querySelector('.map-place');
  let zoom = 2;

  function draw() {
    if (!canvas.clientWidth) return;
    const dpi = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpi); canvas.height = Math.round(canvas.clientHeight * dpi);
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    const w = canvas.width / dpi, h = canvas.height / dpi, map = world.hud.overview();
    const player = world.player.pos;
    const scale = Math.min(w / map.w, h / map.h) * zoom;
    const cx = zoom === 1 ? map.x0 + map.w / 2 : player.x;
    const cz = zoom === 1 ? map.z0 + map.h / 2 : player.z;
    const x = n => w / 2 + (n - cx) * scale, y = n => h / 2 + (n - cz) * scale;
    ctx.fillStyle = '#24282a'; ctx.fillRect(0,0,w,h);
    ctx.drawImage(map.canvas, x(map.x0), y(map.z0), map.w * scale, map.h * scale);
    // The diagram shows real street names and the player's position even when the time is frozen.
    ctx.font = '600 12px "Helvetica Neue", Arial'; ctx.textAlign = 'center'; ctx.lineWidth = 3;
    ctx.strokeStyle = '#191c1e'; ctx.fillStyle = '#e0e4e4';
    let lastX = -Infinity, lastY = -Infinity;
    for (const road of [...G.level.streets].sort((a,b)=>a.c-b.c)) {
      const vertical = road.axis === 'z', pos = vertical ? x(road.c) : y(road.c);
      if (vertical ? pos < 38 || pos > w-40 || pos-lastX < 86 : pos < 42 || pos > h-20 || pos-lastY < 38) continue;
      if (vertical) lastX=pos; else lastY=pos;
      const from=vertical ? y(road.from) : x(road.from), to=vertical ? y(road.to) : x(road.to);
      const extent=vertical ? h : w;
      if (to<22 || from>extent-22) continue;
      const anchor=Math.max(Math.max(22,from),Math.min(Math.min(extent-22,to),vertical ? h*.25 : w*.77));
      const ax=vertical ? pos : anchor, ay=vertical ? anchor : pos;
      ctx.save();ctx.translate(ax,ay);if(vertical) ctx.rotate(-Math.PI/2);
      ctx.strokeText(road.name,0,0); ctx.fillText(road.name,0,0);ctx.restore();
    }
    const px=x(player.x), py=y(player.z);
    ctx.save(); ctx.translate(px,py); ctx.rotate(Math.PI - world.player.yaw);
    ctx.fillStyle='#a4d883';ctx.strokeStyle='#fff';ctx.lineWidth=1.8;
    ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(7,7);ctx.lineTo(0,4);ctx.lineTo(-7,7);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    label.textContent = G.level.districtAt?.(player.x,player.z)?.name || G.level.name;
    for (const button of panel.querySelectorAll('[data-zoom]')) button.disabled = Number(button.dataset.zoom) > 0 ? zoom >= 4 : zoom <= 1;
  }
  function change(direction) { zoom = Math.max(1,Math.min(4,zoom * (direction > 0 ? 2 : .5))); draw(); }
  for (const button of panel.querySelectorAll('[data-zoom]')) button.addEventListener('click',()=>{
    G.audio?.ui?.('menuSelect'); change(Number(button.dataset.zoom));
  });
  new ResizeObserver(()=>{if(panel.offsetWidth) draw();}).observe(canvas);
  return {draw, change, reset() { zoom=2; draw(); }};
}
