import type {Patrol} from './run'
import type {Strike} from './outings'
import type {Gear} from './patterns'
import type {Point} from './rules'
import type {C} from '../render/kit'
export function beginPaint(ctx:C,images:Map<string,HTMLImageElement>,charms:unknown[],night:boolean,reduced?:boolean):void
export function tell(a:Strike,t:number):void
export function warnEnemy(m:Patrol['enemies'][number],t:number,actor:Point,dashes:boolean):void
export function paintGear(states:Gear,front:boolean):void
export function weaponBadge(id:number):string
