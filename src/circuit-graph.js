export function rowStatus({hole,channel,outputs,occupied,power,fuse=true}){
 if(!hole)return {kind:'loose',active:false};
 if(occupied.has(hole.id)&&occupied.get(hole.id)!==channel)return {kind:'occupied',active:false};
 if(!power)return {kind:'off',active:false};
 if(!fuse)return {kind:'fuse',active:false};
 if(hole.group.startsWith('rail:'))return {kind:'rail',active:false};
 return outputs[channel]===hole.group?{kind:'connected',active:true}:{kind:'open',active:false};
}
export function canSnap(hole,occupied,channel){return !!hole&&(!occupied.has(hole.id)||occupied.get(hole.id)===channel)}

// Re-evaluate the entire board after insertion and when USB power returns.
// A fault anywhere takes precedence over a valid display route.
export function traceBoard(wires, outputs, occupied, power, preferred = -1) {
  const groups = outputs.map(output => output.group)
  const connected = []
  for (const {key, terminal: hole} of wires) {
    const state = rowStatus({hole, channel:key, outputs:groups, occupied, power})
    if (state.kind === 'rail' || (state.kind === 'open' && groups.includes(hole.group))) {
      return {kind:'fault', channel:key}
    }
    if (state.active) connected.push(key)
  }
  if (!power) return {kind:'off'}
  const channel = preferred < 0 ? connected[0] : preferred
  return connected.includes(channel) ? {kind:'connected', channel} : {kind:'open'}
}
