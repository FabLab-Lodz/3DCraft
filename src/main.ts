import * as THREE from 'three'
import { CHUNK_SIZE, PlaceholderWorld } from './world/chunk'
import { PLAYER_EYE_HEIGHT, PLAYER_HALF_WIDTH, PLAYER_HEIGHT } from './world/collision'
import {raycastGroundPlane, raycastVoxel, type GroundHit, type VoxelHit} from './world/raycast'
import {FirstPersonControls} from "./camera/firstPerson";
import {buildBinarySTL} from "./export/stl";
import {Vector3} from "three";


const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(window.innerWidth, window.innerHeight)
document.body.appendChild(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x101418)

const camera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.05,
  400,
)
camera.position.set(CHUNK_SIZE-10, CHUNK_SIZE/2, CHUNK_SIZE-10)
camera.setRotationFromAxisAngle(new Vector3(1, -1, 1), 0)

// One light.
const sun = new THREE.DirectionalLight(0xffffff, 2.2)
sun.position.set(1, 2, 1)
scene.add(sun)
scene.add(new THREE.AmbientLight(0xffffff, 0.35))

const world = new PlaceholderWorld()
scene.add(world.group)

const grid = new THREE.GridHelper(CHUNK_SIZE, CHUNK_SIZE, 0x3a4a5a, 0x232c36)
grid.position.set(CHUNK_SIZE / 2, 0, CHUNK_SIZE / 2)
scene.add(grid)

const isSolid = world.isSolid

const controls = new FirstPersonControls(camera, renderer.domElement, {
  hud: document.getElementById('hud'),
  isSolid,
})

// Highlight: a wireframe box around the targeted block plus a faint patch
// on the face that was hit.
const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
    new THREE.LineBasicMaterial({ color: 0xffd166 }),
)
highlight.visible = false
scene.add(highlight)

const facePatch = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      color: 0xffd166, transparent: true, opacity: 0.16, depthWrite: false,
    }),
)
facePatch.visible = false
scene.add(facePatch)

const crosshair = document.getElementById('crosshair')
const stats = document.getElementById('stats')

let frames = 0
let statTimer = 0
let fps = 0


const REACH = 32 // blocks
const lookDirection = new THREE.Vector3()

// The voxel under the crosshair this frame; clicks act on it.
let hit: VoxelHit | null = null

// When the build area is empty there is nothing to raycast against, so the
// ray hits the y = 0 ground plane instead and the next block goes there.
let groundHit: GroundHit | null = null

/** True if the unit cube at (x, y, z) would overlap the player's body. */
function insidePlayer(x: number, y: number, z: number): boolean {
  const feetY = camera.position.y - PLAYER_EYE_HEIGHT
  const p = camera.position
  return (
      x + 1 > p.x - PLAYER_HALF_WIDTH && x < p.x + PLAYER_HALF_WIDTH &&
      y + 1 > feetY && y < feetY + PLAYER_HEIGHT &&
      z + 1 > p.z - PLAYER_HALF_WIDTH && z < p.z + PLAYER_HALF_WIDTH
  )
}

const MOUSE_HOLD_BUTTON_DELAY = 200 // ms between breaks while LMB is held

/** Apply one click action: button 0 breaks, button 2 places. */
function act(button: number): void {
  if (button === 0) {
    if (hit) world.removeBlock(hit.x, hit.y, hit.z)
    return
  }
  if (button !== 2) return

  // First block: place on the ground grid when the build area is empty.
  if (!hit) {
    if (!groundHit) return
    if (insidePlayer(groundHit.x, 0, groundHit.z)) return
    world.setBlock(groundHit.x, 0, groundHit.z)
    return
  }

  const x = hit.x + hit.nx
  const y = hit.y + hit.ny
  const z = hit.z + hit.nz
  if (y < 0) return // keep the world above the ground plane
  if (insidePlayer(x, y, z)) return
  world.setBlock(x, y, z)
}


let holdTimer: number | null = null

function stopHold(): void {
  if (holdTimer !== null) {
    clearInterval(holdTimer)
    holdTimer = null
  }
}

window.addEventListener('mousedown', (e) => {
  // Only while the mouse is captured, so the click that grabs the pointer
  // does not also break a block.
  if (document.pointerLockElement !== renderer.domElement) return

  act(e.button)

  // Holding the button keeps breaking: act now, then every DELAY ms.
  if (e.button === 0) {
    stopHold()
    holdTimer = window.setInterval(() => act(0), MOUSE_HOLD_BUTTON_DELAY)
  }

  if (e.button === 2) {
    stopHold()
    holdTimer = window.setInterval(() => act(2), MOUSE_HOLD_BUTTON_DELAY)
  }
})

window.addEventListener('mouseup', (e) => {
  if (e.button === 0 || e.button === 2) stopHold()
})

// Losing focus or pointer lock must stop the repeat, or it would run forever.
window.addEventListener('blur', stopHold)
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== renderer.domElement) stopHold()
})

// Right-click is "place block", so suppress the browser menu.
window.addEventListener('contextmenu', (e) => e.preventDefault())

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

const clock = new THREE.Clock()
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1)
  controls.update(dt)
  camera.getWorldDirection(lookDirection)
  hit = raycastVoxel(camera.position, lookDirection, REACH, isSolid)
  groundHit = world.count === 0
      ? raycastGroundPlane(camera.position, lookDirection, REACH, CHUNK_SIZE)
      : null

  if (hit) {
    highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5)
    highlight.visible = true
    // Sit the patch just outside the hit face, facing along its normal.
    facePatch.position.set(
        hit.x + 0.5 + hit.nx * 0.501,
        hit.y + 0.5 + hit.ny * 0.501,
        hit.z + 0.5 + hit.nz * 0.501,
    )
    facePatch.lookAt(
        hit.x + 0.5 + hit.nx * 2,
        hit.y + 0.5 + hit.ny * 2,
        hit.z + 0.5 + hit.nz * 2,
    )
    facePatch.visible = true
  } else if (groundHit) {
    // Ghost box on the ground cell where the first block would land.
    highlight.position.set(groundHit.x + 0.5, 0.5, groundHit.z + 0.5)
    highlight.visible = true
    facePatch.position.set(groundHit.x + 0.5, 0.005, groundHit.z + 0.5)
    facePatch.rotation.set(-Math.PI / 2, 0, 0)
    facePatch.visible = true
  } else {
    highlight.visible = false
    facePatch.visible = false
  }
  crosshair?.classList.toggle('on', hit !== null || groundHit !== null)

  // Stats, refreshed about twice a second.
  frames++
  statTimer += dt
  if (statTimer >= 0.5) {
    fps = Math.round(frames / statTimer)
    frames = 0
    statTimer = 0
    if (stats) {
      stats.textContent =
          `fps ${fps}\n` +
          `xyz ${camera.position.x.toFixed(1)} ${camera.position.y.toFixed(1)} ${camera.position.z.toFixed(1)}\n` +
          `blocks ${world.count}` +
          (hit ? `\ntarget ${hit.x} ${hit.y} ${hit.z}` : '')
    }
  }

  renderer.render(scene, camera)
})

const exportBtn = document.getElementById('export-btn') as HTMLButtonElement | null
const exportScale = document.getElementById('export-scale') as HTMLInputElement | null

function exportSTL(): void {
  const mmPerBlock = Math.max(0.4, Number(exportScale?.value) || 8)
  const buffer = buildBinarySTL(world.entries(), mmPerBlock)
  const blob = new Blob([buffer], { type: 'model/stl' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = '3d-craft.stl'
  a.click()
  URL.revokeObjectURL(url)
}

exportBtn?.addEventListener('click', exportSTL)

const clearBtn = document.getElementById('clear-btn') as HTMLButtonElement | null

clearBtn?.addEventListener('click', () => {
  stopHold()
  world.clear()
})