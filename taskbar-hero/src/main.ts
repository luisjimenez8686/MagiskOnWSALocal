import { GameLoop } from './engine/GameLoop'
import { GameWorld } from './game/GameWorld'
import { ClickThroughController } from './input/ClickThroughController'
import { PointerInput } from './input/PointerInput'
import { Renderer } from './render/Renderer'

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('No se encontró el canvas #game')

const bridge = window.taskbarHero

const world = new GameWorld({ width: window.innerWidth, height: window.innerHeight })
const renderer = new Renderer(canvas)

const clickThrough = new ClickThroughController(canvas, (interactive) => {
  bridge?.setInteractive(interactive)
})
clickThrough.addHitTester((x, y) => world.isInteractiveAt(x, y))

new PointerInput(canvas, (x, y) => {
  world.click(x, y)
})

const loop = new GameLoop({
  update: (dt) => {
    world.update(dt)
    // El héroe se mueve bajo un cursor quieto: reevaluar el click-through cada frame.
    clickThrough.evaluate()
  },
  render: () => renderer.render(world),
})

function resize(): void {
  const width = window.innerWidth
  const height = window.innerHeight
  renderer.resize(width, height, window.devicePixelRatio || 1)
  world.resize({ width, height })
  renderer.render(world)
}
window.addEventListener('resize', resize)
resize()

let paused = false
function applyRunState(): void {
  const shouldRun = !paused && document.visibilityState === 'visible'
  clickThrough.setEnabled(!paused)
  if (shouldRun) loop.start()
  else loop.stop()
}

bridge?.onSetPaused((value) => {
  paused = value
  applyRunState()
})
document.addEventListener('visibilitychange', applyRunState)

applyRunState()
