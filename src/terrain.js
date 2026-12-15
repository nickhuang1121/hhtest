// The same height field is sampled by the mesh, footsteps and effects.
import * as T from 'three'
const {sin, cos, hypot, max, min} = Math
const impacts = [[-8,25,5],[11,12,8],[-22,5,7],[6,-25,7],[22,-11,4],[-9,-14,4],[-24,-28,9],[22,36,6]]
export function ground(x,z) {
  let y=.26*sin(x*.23+z*.11) + .19*cos(z*.28+x*.19) + .11*sin(z*.74-x*.32) + .04*cos(x*1.7+z*1.33)
  for(const [u,v,r] of impacts) {
    const d=((x-u)**2+(z-v)**2)/(r*r)
    if(d<1.5)y+=r*(.105*max(0,1-Math.abs(d-.72)*1.75)**2-.13*max(0,1-d)**2)
  }
  return y+min(1,max(0,(hypot(x,z)-42)/36))*(1.9*sin(x*.075-z*.15)+1.7*sin(x*.13+z*.17)+1.2)
}
export const beaconPos = new T.Vector3(0,ground(0,-6),-6)
export const obstacles = [[-12,18,2.9],[15,27,2.6],[-20,-10,3],[17,-19,3.1],[-30,22,3.8],[29,7,3.6],[-25,-33,3.1],[30,-32,4.4],[-28,38,3.5]]
export const limits = {left:-36,right:36,back:45,front:-42}
