import { expect, test } from "bun:test"
import { dividerAt } from "../src/layout/panel-layout"
import { bindPushParameter, createPushTimeline } from "../src/layout/push-progress"

function fixture(index = 0) {
  const target = new EventTarget()
  let value = 0.25
  const frames: [string, number][] = []
  const release = bindPushParameter(target, {
    getParameterCount: () => 1,
    getParameterMinimumValue: () => -1,
    getParameterMaximumValue: () => 1,
    getParameterValueByIndex: () => value,
    setParameterValueByIndex: (_, next) => { value = next }
  }, index, frame => frames.push([frame.phase, value]))
  const timeline = createPushTimeline(target)
  return {
    frames, release, value: () => value, finish: timeline.finish,
    drag(x: number) {
      const at = dividerAt(1200, x)
      timeline.sample(at.mask ? at.progress : null)
    }
  }
}

test("scrubbing holds the same pose, reverses, and restores the prior value on exit", () => {
  const p = fixture()
  for (const x of [700, 880, 960, 960, 1040, 920, 870, 800]) p.drag(x)
  p.finish(false)
  expect(p.frames).toEqual([["drag", -1], ["drag", 0], ["drag", 1], ["drag", -0.5], ["cancel", 0.25]])
  expect(p.value()).toBe(0.25)
})

test("a committed push reaches the last pose once and does not leak into the next gesture", () => {
  const p = fixture()
  p.drag(1080)
  p.finish(true)
  p.finish(false)
  expect(p.frames).toEqual([["drag", 1], ["commit", 1]])
  expect(p.value()).toBe(0.25)
  p.drag(960)
  p.finish(false)
  expect(p.frames.at(-1)).toEqual(["cancel", 0.25])
})

test("detaching the model during a push restores it and stops further writes", () => {
  expect(() => fixture(-1)).toThrow(RangeError)
  expect(() => fixture(1)).toThrow(RangeError)
  const p = fixture()
  p.drag(960)
  p.release()
  p.drag(1040)
  expect(p.value()).toBe(0.25)
  expect(p.frames).toEqual([["drag", 0]])
})
