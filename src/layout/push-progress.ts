// The divider supplies the timeline. A stationary pointer does not advance it.
export type PushFrame = { phase: "drag" | "cancel" | "commit"; progress: number }
const frameEvent = "workspace:push-progress"

export function createPushTimeline(target: EventTarget) {
  let last: number | null = null
  function send(detail: PushFrame) {
    target.dispatchEvent(new CustomEvent(frameEvent, { detail }))
  }
  return {
    sample(progress: number | null) {
      if (progress === last) return
      last = progress
      if (progress === null) send({ phase: "cancel", progress: 0 })
      else send({ phase: "drag", progress })
    },
    finish(commit: boolean) {
      if (last === null) return
      last = null
      send(commit ? { phase: "commit", progress: 1 } : { phase: "cancel", progress: 0 })
    }
  }
}

// Structural subset of Cubism Web's CubismModel. The renderer owns the model
// and the parameter index, which can change when switching models.
interface CubismParameters {
  getParameterCount(): number
  getParameterMinimumValue(index: number): number
  getParameterMaximumValue(index: number): number
  getParameterValueByIndex(index: number): number
  setParameterValueByIndex(index: number, value: number, weight: number): void
}

export function bindPushParameter(
  target: EventTarget, model: CubismParameters, index: number, render: (frame: PushFrame) => void
) {
  if (!Number.isInteger(index) || index < 0 || index >= model.getParameterCount()) {
    throw new RangeError("Missing Cubism progress parameter")
  }
  const min = model.getParameterMinimumValue(index)
  const max = model.getParameterMaximumValue(index)
  let initial: number | undefined
  function restore() {
    if (initial === undefined) return
    model.setParameterValueByIndex(index, initial, 1)
    initial = undefined
  }
  function handle(event: Event) {
    const frame = (event as CustomEvent<PushFrame>).detail
    if (frame.phase === "cancel") restore()
    else {
      initial ??= model.getParameterValueByIndex(index)
      model.setParameterValueByIndex(index, min + (max - min) * frame.progress, 1)
    }
    render(frame)
    if (frame.phase === "commit") restore()
  }
  target.addEventListener(frameEvent, handle)
  return () => {
    target.removeEventListener(frameEvent, handle)
    restore()
  }
}
