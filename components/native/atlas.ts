import { localToUtc, computePlanetaryLines, scoreCity, type CityLocation } from '../../src/engine'
import destinations from '../../src/data/relocationCities.json'
import locations from '../../src/data/birthplaces.json'
import land from '../../src/data/worldLand.json'
const base = Array.from(new Map((destinations as CityLocation[]).map(city=>[city.id,city])).values()).slice(0,500)
export const places = locations.map(([name,region,country,lat,lon,tz])=>({name:String(name),label:[name,region,country].filter(Boolean).join(', '),tz:String(tz),lat:Number(lat),lon:Number(lon)}))
export function findPlaces(query:string){
 const term=query.trim().toLowerCase()
 if(!term)return []
 return places.filter(p=>p.label.toLowerCase().startsWith(term)).slice(0,12)
}
export function calculate(date:string,time:string,zone:string){
 const utc=localToUtc(date,time,zone)
 const lines=computePlanetaryLines(utc.utcDate)
 const scores=cities.map(city=>scoreCity(lines,city))
 return {date,time,zone,utc,lines,scores}
}
export type Chart=ReturnType<typeof calculate>
export function trace(points:readonly (readonly number[])[]){return points.map(([x,y],i)=>`${i?'L':'M'}${(180+x).toFixed(2)},${(90-y).toFixed(2)}`).join('')}
export const continents=land.features.map(({geometry:g})=>{
 const polygons=(g.type==='Polygon'?[g.coordinates]:g.coordinates) as number[][][][]
 return polygons.map(p=>p.map(ring=>trace(ring)+'Z').join('')).join('')
}).join('')
const names=new Set(base.map(c=>c.name.toLowerCase()))
export const cities:CityLocation[]=[...base]
for(const p of places){
 if(cities.length>=500)break
 if(names.has(p.name.toLowerCase()))continue
 names.add(p.name.toLowerCase()); cities.push({...p,id:p.label,country:p.label.split(', ').at(-1)!})
}
