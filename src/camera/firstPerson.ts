import * as THREE from 'three'
import {PLAYER_EYE_HEIGHT, PlayerBody, type SolidQuery} from "../world/collision";

export interface FirstPersonOptions {
  /** Blocks per second at full speed. */
  speed?: number
  /** Radians per pixel of mouse movement. */
  sensitivity?: number
  /** Element showing the "click to look around" hint. */
  hud?: HTMLElement | null
  /** For collision detection */
  isSolid?: SolidQuery
}

/**
 * Fly-style first-person camera: WASD on the ground plane, Space/Shift for
 * altitude, mouse look with pointer lock. No gravity, no collision (M0).
 *
 * If pointer lock is refused (embedded frame, permissions), it falls back to
 * click-and-drag looking so the camera is never dead.
 */
export class FirstPersonControls {
  private readonly speed: number
  private readonly sensitivity: number
  private readonly hud: HTMLElement | null
  private readonly isSolid: SolidQuery

  private body: PlayerBody

  private yaw = Math.PI/4
  private pitch = -Math.PI/4
  private readonly keys = new Set<string>()
  private readonly velocity = new THREE.Vector3()

  private readonly forward = new THREE.Vector3()
  private readonly right = new THREE.Vector3()
  private readonly wish = new THREE.Vector3()

  private dragging = false
  private dragFallback = false
  private hadLock = false

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly dom: HTMLCanvasElement,
    options: FirstPersonOptions = {},
  ) {
    this.speed = options.speed ?? 12
    this.sensitivity = options.sensitivity ?? 0.0022
    this.hud = options.hud ?? null
    this.isSolid = options.isSolid ?? (() => false)

    this.body = new PlayerBody(
        camera.position.x,
        camera.position.y - PLAYER_EYE_HEIGHT,
        camera.position.z,
    )


    // Listen on the window: the HUD overlay sits above the canvas, so a
    // canvas-only listener never fires while the overlay is visible.
    window.addEventListener('mousedown', this.onMouseDown)
    window.addEventListener('mouseup', this.onMouseUp)
    document.addEventListener('pointerlockchange', this.onPointerLockChange)
    document.addEventListener('pointerlockerror', this.onPointerLockError)
    document.addEventListener('mousemove', this.onMouseMove)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)
  }

  dispose(): void {
    window.removeEventListener('mousedown', this.onMouseDown)
    window.removeEventListener('mouseup', this.onMouseUp)
    document.removeEventListener('pointerlockchange', this.onPointerLockChange)
    document.removeEventListener('pointerlockerror', this.onPointerLockError)
    document.removeEventListener('mousemove', this.onMouseMove)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
  }

  private get locked(): boolean {
    return document.pointerLockElement === this.dom
  }

  private setHud(text: string | null): void {
    if (!this.hud) return
    if (text === null) {
      this.hud.classList.add('hidden')
    } else {
      this.hud.classList.remove('hidden')
      this.hud.innerHTML = text
    }
  }

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return
    if (this.locked) return
    // Only clicks on the canvas capture the mouse; clicks on the HUD,
    // the export panel or any other overlay must reach their own handlers.
    if (e.target !== this.dom) return
    if (!this.dragFallback) {
      // Pointer lock first; the drag fallback kicks in if this is refused.
      this.dragging = true
      const result = this.dom.requestPointerLock() as unknown as
        | Promise<void>
        | undefined
      if (result && typeof result.catch === 'function') {
        result.catch(() => this.enableDragFallback())
      }
      return
    }
    this.dragging = true
    this.setHud(null)
  }

  private onMouseUp = (): void => {
    if (this.dragFallback) {
      this.dragging = false
      this.setHud('Click and drag to look around')
    }
  }

  private onPointerLockChange = (): void => {
    if (this.locked) {
      this.hadLock = true
      this.setHud(null)
      return
    }
    this.keys.clear()
    if (this.hadLock) {
      // Esc (browser-handled) released the lock.
      this.setHud(
        '<strong>Click to look around</strong><br />' +
          '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp; ' +
          '<kbd>Space</kbd> up &nbsp; <kbd>Shift</kbd> down &nbsp; ' +
          '<kbd>Esc</kbd> release mouse',
      )
      this.hadLock = false
    }
  }

  private onPointerLockError = (): void => {
    this.enableDragFallback()
  }

  private enableDragFallback(): void {
    if (this.dragFallback) return
    this.dragFallback = true
    this.setHud(
      '<strong>Click and drag to look around</strong><br />' +
        '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp; ' +
        '<kbd>Space</kbd> up &nbsp; <kbd>Shift</kbd> down',
    )
  }

  private onMouseMove = (e: MouseEvent): void => {
    const active = this.locked || (this.dragFallback && this.dragging)
    if (!active) return
    this.yaw -= e.movementX * this.sensitivity
    this.pitch -= e.movementY * this.sensitivity
    const limit = Math.PI / 2 - 0.001
    this.pitch = Math.max(-limit, Math.min(limit, this.pitch))
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && (this.locked || this.dragging)) e.preventDefault()
    this.keys.add(e.code)
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code)
  }

  private onBlur = (): void => {
    this.keys.clear()
    this.dragging = false
  }

  /** Call once per frame with the frame delta in seconds. */
  update(dt: number): void {
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')

    this.forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw))
    this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw))

    this.wish.set(0, 0, 0)
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.wish.add(this.forward)
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.wish.sub(this.forward)
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.wish.add(this.right)
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.wish.sub(this.right)
    if (this.keys.has('Space')) this.wish.y += 1
    if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) this.wish.y -= 1
    if (this.wish.lengthSq() > 0) this.wish.normalize().multiplyScalar(this.speed)

    // Short smoothing so starts and stops don't snap.
    const blend = 1 - Math.exp(-dt * 14)
    this.velocity.lerp(this.wish, blend)
    this.body.move(this.velocity.x * dt, this.velocity.y * dt, this.velocity.z * dt, this.isSolid)
    this.camera.position.set(
        this.body.position.x,
        this.body.position.y + PLAYER_EYE_HEIGHT,
        this.body.position.z,
    )
  }
}
