import geometry from './course-geometry.json' with { type:'json' };
export const GEOMETRY = geometry;
const radians = degrees => degrees*Math.PI/180;
export function metresBetween(a,b) {
  const p=radians(a.latitude),q=radians(b.latitude),dl=radians(b.longitude-a.longitude);
  return 6371000*2*Math.asin(Math.min(1,Math.sqrt(Math.sin((q-p)/2)**2+Math.cos(p)*Math.cos(q)*Math.sin(dl/2)**2)));
}
export function initialBearing(a,b) {
  if(!a||!b||![a.latitude,a.longitude,b.latitude,b.longitude].every(Number.isFinite)||metresBetween(a,b)<1)return null;
  const p=radians(a.latitude),q=radians(b.latitude),dl=radians(b.longitude-a.longitude);
  return (Math.atan2(Math.sin(dl)*Math.cos(q),Math.cos(p)*Math.sin(q)-Math.sin(p)*Math.cos(q)*Math.cos(dl))*180/Math.PI+360)%360;
}
export function initialHoleHeading(points) {
  if(!Array.isArray(points)||points.length<2)return null;
  const start=points[0],aim=points.slice(1).find(p=>metresBetween(start,p)>=30);
  return aim?initialBearing(start,aim):null;
}
