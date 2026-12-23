import * as T from 'three'
// Spring-damped cable spine, anchored ferrules and finite reach.
export function flex(w,dt){
 const p=w.pos,b=w.goal
 if(!w.drag)p.lerp(b,1-Math.exp(-dt*16))
 if(!w.mid){w.mid=p.clone();w.vel=new T.Vector3()}
 const target=new T.Vector3((w.sx+p.x)/2+.17*Math.sin(2*w.j),1.55-.14*Math.abs(p.x-w.sx), (w.sz+p.z)/2)
 target.y=Math.max(target.y,p.y+.65)
 if(w.last.distanceTo(p)<.002&&w.mid.distanceTo(target)<.003&&w.vel.length()<.015)return
 w.vel.addScaledVector(target.clone().sub(w.mid),dt*160).multiplyScalar(Math.exp(-dt*12));w.mid.addScaledVector(w.vel,dt)
 w.last.copy(p);w.conn.position.copy(p)
 w.curve=new T.CatmullRomCurve3([new T.Vector3(w.sx,.83,w.sz),new T.Vector3(w.sx,1.06,w.sz+.08),w.mid.clone(),new T.Vector3(p.x,p.y+.72,p.z-.07),new T.Vector3(p.x,p.y+.46,p.z)])
 const next=new T.TubeGeometry(w.curve,30,.057,9,false)
 w.wire.geometry.dispose();w.wire.geometry=next
}
