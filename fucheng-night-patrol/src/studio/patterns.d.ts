import type {Patrol} from './run'
import type {Point} from './rules'
export type Gear=Map<number,unknown>
export function advance(states:Gear,r:Patrol,rate:number,deal:(m:Patrol['enemies'][number],damage:number,p:Point,push:number,id:number)=>void):boolean
export function heronPose(...args:number[]):unknown
export function heronJoints(p:unknown):unknown[]
