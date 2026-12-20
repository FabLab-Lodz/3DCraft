import * as THREE from 'three'
import type {SolidQuery} from "./collision";

/**
 * M0 placeholder for one 64³ chunk.
 * A hard-coded shape standing in for the real chunked volume + grid mesher (M1).
 * Instanced boxes are thrown away as soon as the mesher lands.
 */
export const CHUNK_SIZE = 64

export type Block = { x: number; y: number; z: number; color: number }

const PALETTE = [0x8a8f98, 0x6f7680, 0xa3a8b0, 0x5f666f]

/** Deterministic hard-coded shape: a low hill in the middle of the chunk. */
export function hardcodedShape(): Block[] {
  const blocks: Block[] = []

  const edge = 10

  const cx = CHUNK_SIZE / 2
  const cz = CHUNK_SIZE / 2

  // white
  for (let x = -edge; x < edge; x++) {
    for (let z = -edge; z < edge; z++) {
      blocks.push({
        x: x + cx,
        y: 0,
        z: z + cz,
        color: 0xffffff,
      })
    }
  }
  // magenta
  for (let x = -edge + 1; x < edge - 1; x++) {
    for (let z = -edge + 1; z < edge - 1; z++) {
      blocks.push({
        x: x + cx,
        y: 1,
        z: z + cz,
        color: 0xff00ff,
      })
    }
  }

  // cyan
  for (let x = -edge + 2; x < edge - 2; x++) {
    for (let z = -edge + 2; z < edge - 2; z++) {
      blocks.push({
        x: x + cx,
        y: 2,
        z: z + cz,
        color: 0x00ffff,
      })
    }
  }
  // yellow
  for (let x = -edge + 3; x < edge - 3; x++) {
    for (let z = -edge + 3; z < edge - 3; z++) {
      blocks.push({
        x: x + cx,
        y: 3,
        z: z + cz,
        color: 0xffff00,
      })
    }
  }
  return blocks
}

const key = (x: number, y: number, z: number): string => `${x},${y},${z}`

export class PlaceholderWorld {
  static clearAll() {
      throw new Error("Method not implemented.");
  }
  /** "x,y,z" -> colour. The one source of truth for what is solid. */
  private readonly blocks = new Map<string, number>()
  /** Add this to the scene. Holds the current InstancedMesh. */
  readonly group = new THREE.Group()

  private mesh: THREE.InstancedMesh | null = null
  private readonly geometry = new THREE.BoxGeometry(1, 1, 1)
  private readonly material = new THREE.MeshLambertMaterial({ color: 0xffffff })

  constructor() {
    for (const b of hardcodedShape()) {
      this.blocks.set(key(b.x, b.y, b.z), b.color)
    }
    this.rebuild()
  }

  readonly isSolid: SolidQuery = (x, y, z) => this.blocks.has(key(x, y, z))

  setBlock(x: number, y: number, z: number, color = PALETTE[0]!): void {
    this.blocks.set(key(x, y, z), color)
    this.rebuild()
  }

  removeBlock(x: number, y: number, z: number): void {
    if (this.blocks.delete(key(x, y, z))) this.rebuild()
  }

  /** Empty the whole build area. */
  clear(): void {
    if (this.blocks.size === 0) return
    this.blocks.clear()
    this.rebuild()
  }

  private rebuild(): void {
    if (this.mesh) {
      this.group.remove(this.mesh)
      this.mesh.dispose()
    }

    const count = this.blocks.size
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, count)
    const m = new THREE.Matrix4()
    const color = new THREE.Color()
    let i = 0
    for (const [k, hex] of this.blocks) {
      const [x, y, z] = k.split(',').map(Number) as [number, number, number]
      m.makeTranslation(x + 0.5, y + 0.5, z + 0.5)
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, color.setHex(hex))
      i++
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true

    this.mesh = mesh
    this.group.add(mesh)
  }

  get count(): number {
    return this.blocks.size
  }

  /** Every block, for export. */
  *entries(): IterableIterator<{ x: number; y: number; z: number; color: number }> {
    for (const [k, color] of this.blocks) {
      const [x, y, z] = k.split(',').map(Number) as [number, number, number]
      yield { x, y, z, color }
    }
  }
  public clearAll(): void {
    this.blocks.clear()
  }
}
