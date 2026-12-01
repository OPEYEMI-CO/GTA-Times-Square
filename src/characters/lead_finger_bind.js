// The private lead's modeled fingers are shorter than the generic hands. Their rotation axes remain those of rig.js.
import * as THREE from 'three';
import { BONE_INDEX, REST } from './rig.js';

export function fitLeadFingerBind(bones, skeleton, landmarks) {
  if(!landmarks)return;
  const joint=new THREE.Vector3(),parent=new THREE.Vector3();
  for(const side of ['L','R']){
    const measured=landmarks[side];
    for(let finger=0;finger<5;finger++){
      parent.copy(REST['hand'+side]);
      for(let segment=0;segment<3;segment++){
        const name=finger===4?'t'+side+segment:'f'+side+finger+segment;
        joint.fromArray(measured,3*(3*finger+segment));
        bones[name].position.copy(joint).sub(parent);
        bones[name].userData.rest.copy(bones[name].position);
        skeleton.boneInverses[BONE_INDEX[name]].makeTranslation(-joint.x,-joint.y,-joint.z);
        parent.copy(joint);
      }
    }
  }
}

// The scan already bends at rest. Apply only the missing rotation when it relaxes:
// rotating the entire generic grasp on top of that curvature curled the last phalanx back up.
export function relaxFittedFingers(rotations, side, landmarks) {
  if(!landmarks)return rotations;
  const m=landmarks[side>0?'L':'R'];
  const identity=new THREE.Quaternion();
  for(let digit=0;digit<4;digit++){
    const start=digit*9;
    const angle=(a,b)=>Math.atan2(-side*(m[b]-m[a]),m[a+1]-m[b+1])*180/Math.PI;
    const baseBend=Math.max(0,angle(start,start+3));
    const jointBend=Math.max(0,angle(start+3,start+6)-baseBend);
    const desired=[12+digit*4,22+digit*3,6+digit*1.7];
    const modeled=[baseBend,jointBend,Math.max(2,jointBend*.35)];
    for(let i=0;i<3;i++){
      const joint=rotations[digit*3+i],full=Math.max(1,joint.angleTo(identity)*180/Math.PI);
      const additional=THREE.MathUtils.clamp(desired[i]-modeled[i],2,full);
      joint.slerp(identity,1-additional/full);
    }
  }
  for(let i=12;i<15;i++)rotations[i].slerp(identity,.46);
  return rotations;
}
