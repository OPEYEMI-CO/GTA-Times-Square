// Surface fitted to the supplied lead3 mesh. The other hero variants retain their own materials and anatomy.
import * as THREE from 'three';
import { BONE_INDEX } from './rig.js';

const surfaceParts = ['optics', 'lids', 'curls', 'lashes', 'brows'];
const gaussian = (x, sigma) => Math.exp(-.5 * (x / sigma) ** 2);

function addExpression(geometry) {
  const p = geometry.attributes.position;
  const delta = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const front = THREE.MathUtils.smoothstep(z, .054, .099);
    const brow = gaussian(Math.abs(x) - .035, .019) * gaussian(y - 1.675, .0087);
    const nose = gaussian(Math.abs(x) - .016, .006) * gaussian(y - 1.62, .006);
    const mouth = gaussian(Math.abs(x) - .025, .012) * gaussian(y - 1.59, .009);
    const cheek = gaussian(Math.abs(x) - .045, .016) * gaussian(y - 1.615, .013);
    const asymmetry = x > 0 ? .78 : 1;
    // Corrugator draws the inside of the brow medially. A small lift of the cheek and one oral commissure
    // makes the expression affect the face, with no displacement of the jaw silhouette or aperture.
    delta[i*3] = front * Math.sign(x) * (-.0014*brow + .0009*mouth + .0008*nose);
    delta[i*3+1] = front * asymmetry * (-.0038*brow + .0029*mouth + .0018*cheek);
    delta[i*3+2] = front * (.0009*brow + .0007*cheek);
  }
  const morphs = geometry.morphAttributes.position ||= [];
  const attribute = new THREE.BufferAttribute(delta,3);
  attribute.name = 'expression';
  if (!geometry.morphTargetsRelative) {
    for(let i=0;i<p.count;i++) attribute.setXYZ(i,delta[3*i]+p.getX(i),delta[3*i+1]+p.getY(i),delta[3*i+2]+p.getZ(i));
  }
  (geometry.userData.morphs ||= {}).expression = morphs.length;
  morphs.push(attribute);
  // Three's texture layout indexes positions, normals and colours by the same morph index.
  for (const type of ['normal','color']) if (geometry.morphAttributes[type]?.length) {
    const source=geometry.attributes[type];
    geometry.morphAttributes[type].push(geometry.morphTargetsRelative ? new THREE.Float32BufferAttribute(new Float32Array(p.count*3),3) : source.clone());
  }
}

function repairHandGeometry(parts, level, read) {
  const {body,cloth}=parts;
  for(const [part,geo] of [['body',body],['cloth',cloth]]) for(const side of ['L','R']){
    const prefix=part+level+side;
    if (!geo.attributes.fingerChart) {
      const values=new Float32Array(geo.attributes.position.count*4);
      for(let i=0;i<geo.attributes.position.count;i++)values[4*i+3]=-4;
      geo.setAttribute('fingerChart',new THREE.Float32BufferAttribute(values,4));
    }
    const coordinates=read(prefix+'/chart',Int16Array), shape=read(prefix+'/shape',Int16Array);
    const surface=geo.attributes.fingerChart, positions=geo.attributes.position;
    const vertices=read(prefix+'/v',Uint16Array), joints=read(prefix+'/j',Uint8Array), weights=read(prefix+'/w',Uint16Array);
    const lookup=[BONE_INDEX['hand'+side]];
    for(let finger=0;finger<5;finger++)for(let joint=0;joint<3;joint++) lookup.push(BONE_INDEX[finger===4?'t'+side+joint:'f'+side+finger+joint]);
    const si=geo.attributes.skinIndex,sw=geo.attributes.skinWeight;
    for(let i=0;i<vertices.length;i++){
      const id=vertices[i],j=i*4;
      positions.setXYZ(id,positions.getX(id)+shape[3*i]*1e-6,positions.getY(id)+shape[3*i+1]*1e-6,positions.getZ(id)+shape[3*i+2]*1e-6);
      surface.setXYZW(id,coordinates[j]/1024,coordinates[j+1]/1024,coordinates[j+2]/1024,coordinates[j+3]/1024);
      const sum=weights[j]+weights[j+1]+weights[j+2]+weights[j+3] || 1;
      si.setXYZW(vertices[i],lookup[joints[j]],lookup[joints[j+1]],lookup[joints[j+2]],lookup[joints[j+3]]);
      sw.setXYZW(vertices[i],weights[j]/sum,weights[j+1]/sum,weights[j+2]/sum,weights[j+3]/sum);
    }
  }
  const moved=new Set(read('fingerSkin'+level,Uint16Array));
  if(!moved.size)return;
  const source=cloth.index.array, removed=[], remainder=[];
  for(let i=0;i<source.length;i+=3){
    const target=moved.has(i/3)?removed:remainder;
    target.push(source[i],source[i+1],source[i+2]);
  }
  const originals=Array.from(new Set(removed)),base=body.attributes.position.count;
  const renumber=new Map(originals.map((v,i)=>[v,base+i]));
  for(const [name,source] of Object.entries(body.attributes)){
    const added=cloth.attributes[name];
    const values=new source.array.constructor((base+originals.length)*source.itemSize);
    values.set(source.array);
    for(let i=0;i<originals.length;i++)for(let c=0;c<source.itemSize;c++)values[(base+i)*source.itemSize+c]=added.array[originals[i]*source.itemSize+c];
    body.setAttribute(name,new THREE.BufferAttribute(values,source.itemSize,source.normalized));
  }
  body.setIndex([...body.index.array,...removed.map(i=>renumber.get(i))]);
  cloth.setIndex(remainder);
}


function applyJawData(geometry, part, level, read) {
  const key = 'jaw/' + part + level + '/';
  const vertices = read(key + 'v', Uint16Array);
  const normals = read(key + 'normal', Int16Array);
  const shade = read(key + 'shade', Uint16Array);
  const ao = new Float32Array(geometry.attributes.position.count);
  const normal = geometry.attributes.normal;
  for (let i = 0; i < vertices.length; i++) {
    const id = vertices[i], k = 3*i;
    normal.setXYZ(id, normals[k]/32767, normals[k+1]/32767, normals[k+2]/32767);
    ao[id] = shade[i]/65535;
  }
  geometry.setAttribute('jawOcclusion', new THREE.BufferAttribute(ao, 1));
}

export function attachLeadSurface(buffer, lods) {
  const length = new DataView(buffer).getUint32(0,true);
  const layout = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)));
  const read = (name, type) => new type(buffer,4+length+layout[name][0],layout[name][1]);
  const fingerRest=Object.fromEntries(['L','R'].map(side=>[side,Array.from(read('fingerRest'+side,Float32Array))]));
  for (let li=0; li<lods.length; li++) {
    repairHandGeometry(lods[li],li,read);
    const {head,body,cloth} = lods[li];
    applyJawData(head, 'head', li, read);
    applyJawData(body, 'body', li, read);
    body.userData.fingerRest=cloth.userData.fingerRest=fingerRest;
    for(const geo of [head,body,cloth]) geo.setAttribute('surfacePoint',geo.attributes.position);
    const data=read('binding'+li,Uint16Array);
    if(data.length!==cloth.attributes.position.count) throw Error('lead3 binding and garment are from different models');
    cloth.setAttribute('seamDistance',new THREE.Float32BufferAttribute(Float32Array.from(data,v=>v*1e-6),1));
  }
  addExpression(lods[0].head);
  for (const part of surfaceParts) {
    const geometry = new THREE.BufferGeometry();
    for (const [attribute,size] of [['position',3],['normal',3],['uv',2],['color',3]]) {
      geometry.setAttribute(attribute,new THREE.BufferAttribute(read(part+'/'+attribute, Float32Array),size));
    }
    geometry.setIndex(new THREE.BufferAttribute(read(part+'/index', Uint16Array),1));
    const count=geometry.attributes.position.count;
    const indices=new Uint16Array(count*4), weights=new Float32Array(count*4);
    for(let i=0;i<count;i++){indices[i*4]=BONE_INDEX.head;weights[i*4]=1;}
    geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
    geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
    geometry.boundingSphere=lods[0].head.boundingSphere;
    geometry.morphTargetsRelative=true;
    if(part==='lashes' || part==='lids') {
      const blink=new THREE.BufferAttribute(read(part+'/blink',Float32Array),3);
      blink.name='blink';geometry.morphAttributes.position=[blink];geometry.userData.morphs={blink:0};
    }
    if(part==='brows')addExpression(geometry);
    lods[0][part]=geometry;
  }
}

function patch(material,key,uniforms,vertexPars,vertexMain,fragmentPars,replacements) {
  const previous=material.onBeforeCompile.bind(material), cacheKey=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    previous(shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader.replace('void main() {',vertexPars+'\nvoid main() {').replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertexMain);
    shader.fragmentShader=shader.fragmentShader.replace('void main() {',fragmentPars+'\nvoid main() {');
    for(const [chunk,after] of replacements)shader.fragmentShader=shader.fragmentShader.replace(chunk,chunk+'\n'+after);
  };
  material.customProgramCacheKey=()=>cacheKey+'_lead3_'+key;
}

const noise = `
float surfaceHash(vec3 p) {
  p=fract(p*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.x+p.y)*p.z);
}
float surfaceNoise(vec3 p){
  vec3 cell=floor(p),t=fract(p);t=t*t*(3.-2.*t);
  return mix(mix(mix(surfaceHash(cell),surfaceHash(cell+vec3(1,0,0)),t.x),mix(surfaceHash(cell+vec3(0,1,0)),surfaceHash(cell+vec3(1,1,0)),t.x),t.y),
             mix(mix(surfaceHash(cell+vec3(0,0,1)),surfaceHash(cell+vec3(1,0,1)),t.x),mix(surfaceHash(cell+vec3(0,1,1)),surfaceHash(cell+vec3(1)),t.x),t.y),t.z);
}
// Bump from a height field expressed in physical metres. The source normals and their tangent-space maps stay intact.
vec3 raisedSurface(vec3 n, float height) {
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 r1=cross(dy,n),r2=cross(n,dx);
  float det=dot(dx,r1);
  return normalize(abs(det)*n-sign(det)*(dFdx(height)*r1+dFdy(height)*r2));
}
`;
const vDecl='attribute vec3 surfacePoint; varying vec3 vSurfacePoint;';
const fDecl='varying vec3 vSurfacePoint;\n'+noise;
const setPoint='vSurfacePoint=surfacePoint;';
const mapChunk='#include <map_fragment>', roughChunk='#include <roughnessmap_fragment>',normalChunk='#include <normal_fragment_maps>';

export function finishLeadMaterials(mats) {
  for(const part of ['head','body']){
    const facial=part==='head';
    const zones=facial?`
      float ax=abs(p.x),front=smoothstep(.056,.103,p.z);
      vec2 lipUV=vec2(p.x/.031,(p.y-1.590)/.011);
      float lip=front*(1.-smoothstep(.58,1.22,dot(lipUV,lipUV))) * smoothstep(.54,.73,diffuseColor.b/max(diffuseColor.g,.007));
      float oil=front*(.62*exp(-pow(p.x/.021,2.))*exp(-pow((p.y-1.64)/.038,2.))+.33*exp(-pow((p.y-1.694)/.022,2.)));
      float hair=(1.-smoothstep(.013,.038,dot(diffuseColor.rgb,vec3(.30,.56,.14))))*smoothstep(1.669,1.704,p.y)
          *max(1.-smoothstep(.040,.077,p.z),smoothstep(1.705,1.734,p.y));
    `:'float lip=0.,oil=0.,hair=0.;';
    const handV=facial?'':'attribute vec4 fingerChart; varying vec4 vFingerChart;';
    const handF=facial?'':'varying vec4 vFingerChart;';
    patch(mats[part],part,{},vDecl+handV+'attribute float jawOcclusion; varying float vJawOcc;',
      setPoint+'vJawOcc=jawOcclusion;'+(facial?'':'vFingerChart=fingerChart;'),fDecl+handF+'varying float vJawOcc;',[
      [mapChunk,`vec3 p=vSurfacePoint;
        float jawTop=1.578+.037*smoothstep(.018,.068,abs(p.x));
        hJawG=smoothstep(1.416,1.462,p.y)*(1.-smoothstep(jawTop,jawTop+.020,p.y))
              *(1.-smoothstep(.087,.115,abs(p.x)))*smoothstep(-.065,-.025,p.z);
        ${zones}
        float nail=(1.-smoothstep(.855,.895,p.y))*smoothstep(.16,.20,abs(p.x))
          *smoothstep(.35,.66,diffuseColor.r)*smoothstep(.46,.68,diffuseColor.b/max(.018,diffuseColor.g));
        diffuseColor.rgb*=vec3(1.-.16*nail,1.-.12*nail,1.-.13*nail);
        float plate=0.,cuticle=0.,jointCrease=0.,edge=0.;
        ${facial?'':`
          vec4 f=vFingerChart;
          float hasHand=smoothstep(-.27,-.09,f.w);
          // Preserve a skin border on the rounded tip and taper toward the curved cuticle.
          float longitudinal=(f.y+.08)*1.17;
          float lateral=f.x*(1.17+.09*longitudinal);
          float outline=length(vec2(lateral, longitudinal*(.85+.15*abs(longitudinal))));
          float distal=smoothstep(.74,.84,f.w)*smoothstep(.04,.43,f.z)*hasHand;
          // The scan's pale nail colour crosses triangle edges. Recover the surrounding
          // skin using the median dorsal pigment sampled from this lead's ten proximal digits.
          vec3 nearbySkin=vec3(.275,.109,.059);
          float paleTip=smoothstep(.29,.48,diffuseColor.r)*smoothstep(.53,.74,diffuseColor.b/max(.02,diffuseColor.g));
          diffuseColor.rgb=mix(diffuseColor.rgb,nearbySkin,distal*paleTip*.88);
          float aa=max(fwidth(outline),.024);
          plate=(1.-smoothstep(.97-aa,1.+aa,outline))*smoothstep(.28,.78,f.z)*hasHand;
          cuticle=exp(-pow(abs(outline-1.015)/(.048+aa),2.))*smoothstep(.27,.7,f.z)*hasHand
            *(1.-smoothstep(-.18,.72,longitudinal));
          edge=plate*smoothstep(.77,.96,longitudinal);
          float ripples=.023*sin(lateral*4.8)+.019*lateral*lateral;
          float fold0=exp(-pow(abs(f.w-.045-ripples)/.016,2.));
          float fold1=exp(-pow(abs(f.w-.445-ripples)/.012,2.))+.54*exp(-pow(abs(f.w-.509-ripples*.6)/.014,2.));
          float fold2=exp(-pow(abs(f.w-.729-ripples*.42)/.0105,2.));
          jointCrease=hasHand*(fold0*.63+fold1+fold2*.77)*exp(-pow(abs(lateral)*.68,4.))*smoothstep(.07,.68,f.z);
          vec3 keratin=mix(diffuseColor.rgb,vec3(.389,.208,.164),.68);
          keratin*=1.+.026*sin(lateral*32.+longitudinal*.6);
          keratin=mix(keratin,vec3(.57,.423,.320),.50*edge);
          diffuseColor.rgb=mix(diffuseColor.rgb,keratin,plate*.94)*(1.-.075*cuticle-.15*jointCrease);
        `}
        float mm=max(length(dFdx(p)),length(dFdy(p)))*1000.;
        float fine=1.-smoothstep(.32,1.25,mm), coarse=1.-smoothstep(1.2,3.7,mm);
        float pore=surfaceNoise(p*1200.)-.5;
        float grain=surfaceNoise(p*420.+vec3(2.3,5.1,1.2))-.5;
        float follicle=smoothstep(.15,.35,pore)*fine;
        float blood=surfaceNoise(p*99.+vec3(1.,4.,2.))-.5;
        diffuseColor.rgb*=vec3(1.+.035*blood,1.+.010*blood,1.-.019*blood)*(1.+.055*grain*coarse-.037*follicle);
        float coil=surfaceNoise(p*899.+vec3(4.,1.3,7.4))-.5;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0090,.0064,.0055)*(1.+.40*coil),hair*.39);
      `],
      ['#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= 1. - .86*vJawOcc;
        reflectedLight.indirectSpecular *= 1. - .73*vJawOcc;`],
      [roughChunk,`roughnessFactor=mix(roughnessFactor,clamp(.535-.127*oil-.145*lip+.115*grain+.055*pore,.33,.65),.66);
        roughnessFactor=mix(roughnessFactor,.56+.18*coil,hair);roughnessFactor=mix(roughnessFactor,.40,nail);roughnessFactor=mix(roughnessFactor,.325,plate);`],
      [normalChunk,`float grooves=lip*.000020*sin(p.x*3100.+12.*sin(p.y*401.))*fine;
        float height=.000091*grain*coarse+(.000055*pore-.000048*follicle)*fine+grooves+hair*.00036*coil*coarse;
        normal=raisedSurface(normal,height*(1.-.86*plate)+.00020*plate+.00009*cuticle-.00024*jointCrease);`]
    ]);
  }
  patch(mats.cloth,'cloth',{},vDecl+'attribute float seamDistance;varying float vSeam;',setPoint+'vSeam=seamDistance;',
    fDecl+'varying float vSeam;',[
    [mapChunk,`vec3 p=vSurfacePoint;
       float mm=max(length(dFdx(p)),length(dFdy(p)))*1000.;
       float fine=1.-smoothstep(.24,.9,mm), mid=1.-smoothstep(.6,2.7,mm);
       float cotton=smoothstep(.43,.75,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)))*smoothstep(.987,1.029,p.y);
       float denim=smoothstep(.23,.68,p.y)*(1.-smoothstep(.92,1.00,p.y))*smoothstep(.002,.031,diffuseColor.b-diffuseColor.r);
       float theta=atan(p.x,p.z+.007);
       float hem=mix(p.y+.65*p.x+.45*p.z,theta*.125,1.-smoothstep(1.015,1.08,p.y));
       float angle=p.y*.3+.022*sin(p.x*19.)+.010*sin(p.y*23.+p.z*18.);
       float phase=(p.x*.81+p.z*.39+angle)*2220.;
       float field=.55*cos(phase*6.283)+.45*cos((p.y*1350.+p.x*130.)*6.283);
       float twill=cos((p.y*920.-p.x*1160.-p.z*690.)*6.283);
       float binding=(1.-smoothstep(.0005,.0015,abs(vSeam-.0038)))+.63*(1.-smoothstep(.0005,.00145,abs(vSeam-.0071)));
       float dash=pow(.5+.5*cos(hem*1780.),3.);
       float stitches=binding*(.34+.66*dash)*cotton*mid;
       // A side seam along each jeans leg follows its twisting outside plane, including the knee break.
       float side=abs(p.z+.018+.012*sin(p.y*7.));
       float leg=denim*smoothstep(.077,.15,abs(p.x));
       float seam=(1.-smoothstep(.00045,.0014,abs(side-.0027)))*leg;
       float jeansThread=seam*(.24+.76*pow(.5+.5*cos(p.y*1670.),2.))*mid;
       float wrinkles=sin(p.y*204.+2.6*sin(theta*2.+p.y*11.))*.5+.5;
       float hemFold=cotton*exp(-pow((p.y-1.059)/.049,2.))*wrinkles;
       diffuseColor.rgb*=1.-.12*cotton-.034*hemFold+.025*field*fine*cotton+.047*twill*fine*denim;
       diffuseColor.rgb*=1.-.10*stitches;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.125,.068),jeansThread*.52);
    `],
    [roughChunk,'roughnessFactor=mix(roughnessFactor,.84+.055*field*fine,cotton);roughnessFactor=mix(roughnessFactor,.83+.07*twill*fine,denim);'],
    [normalChunk,'normal=raisedSurface(normal,.000031*field*fine*cotton+.000062*twill*fine*denim+.00026*stitches+.00025*jeansThread+.00052*hemFold);']
  ]);
  for(const name of ['curls','lashes','brows']){
    mats[name]=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:name==='lashes'?.48:.65,metalness:0,envMapIntensity:.64});
    mats[name].name='lead3_'+name;
  }
}

export function fittedEyeMaterial(gaze) {
  // The tear film supplies the wet reflection. Its Fresnel term at normal incidence is about .021
  // (water against air), so scale Three's fixed .04 clearcoat lobe accordingly.
  const material=new THREE.MeshPhysicalMaterial({roughness:.52,metalness:0,clearcoat:.53,clearcoatRoughness:.105,
    specularIntensity:.08,transparent:true,depthWrite:false});
  material.name='lead3_cornea';
  const eyeVaryings='varying vec2 vIris;varying vec3 vLid;varying vec3 vEyeView;varying vec3 vEyeRight;varying vec3 vEyeUp;';
  patch(material,'cornea',gaze,eyeVaryings+'attribute vec3 color;',`
    vIris=uv;vLid=color;
    mat4 eyeFrame=modelViewMatrix*skinMatrix;
    vEyeRight=normalize(eyeFrame[0].xyz);vEyeUp=normalize(eyeFrame[1].xyz);
    vEyeView=normalize(normalize(-(eyeFrame*vec4(position,1.)).xyz)*mat3(eyeFrame));`,
    eyeVaryings+'uniform mat3 uGazeL;uniform mat3 uGazeR;',[
    [mapChunk,`vec3 gaze=(vLid.z>.5?uGazeL:uGazeR)*vec3(0.,0.,1.);
       // Refract the ray from the wet surface to the iris, 1.9 mm below its apex.
       vec2 inEye=normalize(vEyeView).xy/1.376;
       vec2 parallax=.0019*inEye/sqrt(max(.28,1.-dot(inEye,inEye)));
       vec2 q=(vIris-gaze.xy*.0068-parallax)/.00565;
       float radius=length(q), angle=atan(q.y,q.x);
       float landmark=sin(angle*7.+.8*sin(angle*13.));
       float fibers=.5+.5*sin(angle*53.+5.1*landmark+radius*(7.+3.*landmark));
       float spokes=.5+.5*sin(angle*19.-radius*10.+1.1*fibers);
       float lidShade=mix(.39,1.,1.-smoothstep(.28,.98,vLid.x));
       float collarette=exp(-pow((radius-.57-.047*sin(angle*9.))/.19,2.));
       vec3 iris=mix(vec3(.015,.006,.003),vec3(.094,.046,.021),(.17+.20*fibers+.15*spokes+.23*collarette));
       iris*=lidShade*(1.-.67*smoothstep(.77,1.,radius))
          *mix(.68,1.35,smoothstep(-.12,.84,-q.y));
       iris=mix(vec3(.004,.002,.0018)*lidShade,iris,smoothstep(.32,.40,radius));
       float corner=abs(vLid.y*2.-1.);
       vec3 sclera=mix(vec3(.34,.31,.272),vec3(.196,.117,.093),smoothstep(.33,.94,corner));
       // The upper lid shades the globe even when neither casts a resolved shadow-map texel.
       sclera*=mix(.40,.94,1.-smoothstep(.22,.92,vLid.x));
       float irisMask=1.-smoothstep(.94,1.04,radius);
       diffuseColor.rgb=mix(sclera,iris,irisMask);
       float aperture=smoothstep(0.,.065,vLid.x)*(1.-smoothstep(.92,1.,vLid.x));
       float canthus=1.-smoothstep(.71,.98,corner);
       diffuseColor.a=aperture*canthus*mix(.87,.98,irisMask);
    `],
    ['#include <clearcoat_normal_fragment_maps>',`// The cornea bulges ahead of the sclera. Trace the wet
       // normal from its curvature, independently of the refracted iris pattern underneath.
       vec3 right=normalize(vEyeRight),up=normalize(vEyeUp);
       mat3 eyeToView=mat3(right,up,normalize(cross(right,up)));
       vec2 cap=(vIris-gaze.xy*.0068)/.0078;
       vec3 capNormal=normalize(vec3(cap,sqrt(max(.035,1.-dot(cap,cap))))+vec3(gaze.xy,0.));
       float capWeight=1.-smoothstep(.0049,.0062,length(vIris-gaze.xy*.0068));
       clearcoatNormal=normalize(mix(normal,eyeToView*capNormal,capWeight));
       // The lower tear meniscus turns toward the sky at its lip. The existing street
       // lights, their shadows and the current sky texture light both wet surfaces.
       float meniscus=(1.-smoothstep(.015,.098,vLid.x))*canthus;
       clearcoatNormal=normalize(clearcoatNormal+up*.80*meniscus);
    `]
  ]);
  return material;
}
