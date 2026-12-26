export function rowStatus({hole,channel,outputs,occupied,power,fuse=true}){
 if(!hole)return {kind:'loose',active:false};
 if(occupied.has(hole.id)&&occupied.get(hole.id)!==channel)return {kind:'occupied',active:false};
 if(!power)return {kind:'off',active:false};
 if(!fuse)return {kind:'fuse',active:false};
 if(hole.group.startsWith('rail:'))return {kind:'rail',active:false};
 return outputs[channel]===hole.group?{kind:'connected',active:true}:{kind:'open',active:false};
}
export function canSnap(hole,occupied,channel){return !!hole&&(!occupied.has(hole.id)||occupied.get(hole.id)===channel)}
