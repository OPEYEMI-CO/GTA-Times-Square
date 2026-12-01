// Analytic depth behind the outer wall. Coordinates and smoothing widths are in metres,
// so a real sill catches light near the player and disappears gradually below a pixel.
export const TOWER_SURFACE = /* glsl */`
vec3 towerOpening(vec2 uv, vec2 bay, vec2 lo, vec2 hi, vec2 footprint, vec3 V, vec3 N, bool sideX, bool stone) {
  vec2 opening = (hi-lo) * bay;
  vec2 front = (uv-lo) * bay;
  vec2 cameraSide = vec2(sideX ? V.z : V.x, V.y);
  float depth = stone ? .38 : .18;
  vec2 back = front - clamp(cameraSide / max(.23, dot(V,N)), vec2(-2.3), vec2(2.3)) * depth;
  vec2 edge = min(back,opening-back);
  vec2 aa = max(footprint*bay*.72, vec2(.018));
  vec2 inside = smoothstep(-aa,aa,edge);
  float recessed = 1.0-inside.x*inside.y;
  float sill = 1.0-smoothstep(.055-aa.y,.055+aa.y,abs(front.y));
  float jamb = 1.0-smoothstep(.055-aa.x,.055+aa.x,abs(front.x));
  float resolved = 1.0-smoothstep(.26,.88,max(footprint.x,footprint.y));
  return vec3(recessed,sill,jamb)*resolved;
}`;

export const TOWER_MATERIALS = /* glsl */`
uniform sampler2D uCityHeights;
uniform sampler2D uTowerSky, uTowerOvercast;
uniform float uTowerRot, uTowerFlip, uTowerSkyGain, uTowerRot2, uTowerFlip2, uTowerOvercastGain, uTowerCloud;
vec2 towerSkyUv(vec3 dir,float rot,float flipV) {
  float v=asin(clamp(dir.y,-1.0,1.0))/3.14159+.5;
  return vec2(fract((atan(dir.z,dir.x)-rot)/6.283185+.5),mix(v,1.0-v,flipV));
}
vec3 cityReflection(vec3 ray,vec3 origin) {
  vec3 sky = texture2D(uTowerSky,towerSkyUv(ray,uTowerRot,uTowerFlip)).rgb;
  if(uTowerCloud>.001) sky=mix(sky,texture2D(uTowerOvercast,towerSkyUv(ray,uTowerRot2,uTowerFlip2)).rgb*uTowerOvercastGain,uTowerCloud);
  sky = min(sky,vec3(4.5))*uTowerSkyGain;
  vec3 reflected=sky;
  // Sample far to near so the nearest visible street wall wins. The height map is baked from
  // this map's footprints at load time. No second camera or per-frame render target.
  for(int i=3;i>=0;i--) {
    float travel=35.0+float(i)*54.0;
    vec3 pos=origin+ray*travel;
    vec2 uv=pos.xz/768.0+.5;
    vec2 block=texture2D(uCityHeights,clamp(uv,0.0,1.0)).rg;
    float inside=step(0.0,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.0);
    float mask=(1.0-smoothstep(-2.2,2.2,pos.y-block.r*320.0))*inside;
    float floors=.82+.18*sin(pos.y*1.53);
    reflected=mix(reflected,sky*(.16+.17*block.g)*floors+vec3(.014,.018,.024),mask);
  }
  return reflected;
}
`;

export const TOWER_ROOMS = /* glsl */`
// Each suite keeps its lights, shades and partitions as the viewer moves. The rear
// wall and ceiling are sampled behind the glass while the blind stays at the frame.
vec3 officeRooms(vec2 cell,vec2 uv,vec2 fw,vec2 lo,vec2 hi,vec2 sight,float seed,float face,float profile,float litP) {
  float floorId=cell.y;
  float stack = floor((cell.x+floor(mod(seed,4.0)))/5.0);
  float tenant = h21(vec2(stack+face*13.0,floor(floorId*.5)+seed));
  float wholeFloor = h21(vec2(floorId,seed+12.7));
  float density = clamp(litP*1.5+.12,.22,.75);
  float occupied = max(step(tenant, density),step(.89,wholeFloor))*step(.12,wholeFloor);
  float bay=h21(cell+vec2(seed,face*21.3));
  vec2 front=clamp((uv-lo)/(hi-lo),0.0,1.0);
  vec2 back=front-clamp(sight,vec2(-1.7),vec2(1.7))*vec2(.25,.32);
  float shade=mix(.02,.80,step(.53,bay)*fract(bay*9.4));
  float openShade=1.0-smoothstep(1.0-shade-.04,1.0-shade+.04,front.y);
  float ceiling=smoothstep(.28,.91,back.y);
  float jamb=smoothstep(.03,.21,min(front.x,1.0-front.x));
  float divider=1.0-.38*(1.0-smoothstep(.02,.085,abs(fract(back.x+tenant*.54)-.5)));
  float interior=mix(.28,.95,ceiling)*divider*(.76+.24*jamb);
  float blindFace=.30+.13*front.y;
  float detail=mix(blindFace,interior,openShade)*(.74+.25*bay);
  float resolve=1.0-smoothstep(.22,1.0,max(fw.x,fw.y));
  float temp=h21(vec2(stack+face,floor(floorId*.5)+seed*2.1));
  vec3 warm=profile==3.0 ? vec3(1.0,.61,.32) : vec3(1.0,.78,.55);
  vec3 lamp=mix(warm,vec3(.75,.86,1.0),smoothstep(.43,.76,temp));
  return lamp*mix(density*.56,occupied*detail,resolve)*2.0;
}`;
