import * as T from "three";
import recipes from "./recipes.json";

export const designs = Object.keys(recipes);
const up = new T.Vector3(0,1,0);

// Build only the requested design. Merge the solid parts before rendering.
export function buildDesign(name, box, batch, sign) {
  const root = new T.Group();
  root.name = name;
  const temporary = [];
  function geometry(g) { temporary.push(g); return g }
  for (const [type,color,x,y,z,w,h,d,r,end] of recipes[name]) {
    let mesh;
    switch(type) {
      case "b":
        mesh = box(root,color,x,y,z,w,h,d);
        if(r) mesh.rotation.set(...r.map(T.MathUtils.degToRad),"ZYX");
        break;
      case "s":
        box(root,color,x,y,z,w,h,d,geometry(new T.SphereGeometry(1,10,7)));
        break;
      case "c":
        mesh = box(root,color,x,y,z,1,1,1,geometry(new T.CylinderGeometry(end??w,w,h,r)));
        if(d==="x") mesh.rotation.z=-Math.PI/2;
        if(d==="z") mesh.rotation.x=Math.PI/2;
        break;
      case "t":
        mesh = box(root,color,x,y,z,1,1,1,geometry(new T.TorusGeometry(w,h,6,24)));
        if(d==="x") mesh.rotation.y=Math.PI/2;
        if(d==="y") mesh.rotation.x=Math.PI/2;
        break;
      case "l": {
        const a=new T.Vector3(...x), b=new T.Vector3(...y);
        mesh=box(root,color,...a.clone().lerp(b,.5).toArray(),z,a.distanceTo(b),z);
        mesh.quaternion.setFromUnitVectors(up,b.sub(a).normalize());
        break;
      }
      case "p": {
        const shape=new T.Shape(x.map(pt=>new T.Vector2(...pt)));
        const g=geometry(new T.ExtrudeGeometry(shape,{depth:z,bevelEnabled:false}));
        g.translate(0,0,-z/2);
        mesh=box(root,color,0,0,0,1,1,1,g);
        if(w==="zy"){mesh.rotation.y=-Math.PI/2;mesh.position.x=y}
        else if(w==="xz"){mesh.rotation.x=Math.PI/2;mesh.position.y=y}
        else mesh.position.z=y;
        break;
      }
      case "a":
        sign(root,[d].flat().join(" · "),end,color,x,y,z,w,h,({"+x":1,"-x":-1,"-z":2}[r]||0)*Math.PI/2);
        mesh=root.children.at(-1);
        mesh.scale.z=.001;
        if(r==="+y") mesh.rotation.x=-Math.PI/2;
    }
  }
  batch(root);
  temporary.forEach(g=>g.dispose());
  return root;
}

