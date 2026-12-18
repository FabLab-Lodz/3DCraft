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

  const edgeInnerHalf = 8
  const edgeColorHalf = 9
  const edgeSkinHalf = 10

  const cx = CHUNK_SIZE / 2
  const cz = CHUNK_SIZE / 2
  const cy = 2

  // inner box
  for (let x = -edgeInnerHalf; x < edgeInnerHalf; x++) {
    for (let z = -edgeInnerHalf; z < edgeInnerHalf; z++) {
      for (let y = 0; y < edgeInnerHalf*2; y++) {
        blocks.push({
          x: x + cx,
          y: y + cy,
          z: z + cz,
          color: 0xffffff,
        })
      }
    }
  }

  // colored walls
  // magenta
  for (let x = -edgeInnerHalf - 1; x < edgeInnerHalf + 1; x++) {
    for (let z = -edgeInnerHalf - 1; z < edgeInnerHalf + 1; z++) {
      blocks.push({
        x: x + cx,
        y: 1,
        z: z + cz,
        color: 0xff00ff,
      })
      blocks.push({
        x: x + cx,
        y: 18,
        z: z + cz,
        color: 0xff00ff,
      })
    }
  }

  // yellow
  for (let x = -edgeInnerHalf; x < edgeInnerHalf; x++) {
    for (let y = 2; y < edgeColorHalf * 2; y++) {
      blocks.push({
        x: x + cx,
        y: y,
        z: 8 + cz,
        color: 0xffff00,
      })
      blocks.push({
        x: x + cx,
        y: y,
        z: -9 + cz,
        color: 0xffff00,
      })
    }
  }
// cyan
  for (let z = -edgeInnerHalf-1; z < edgeInnerHalf+1; z++) {
    for (let y = 2; y < edgeColorHalf * 2; y++) {
      blocks.push({
        x: 8 + cx,
        y: y,
        z: z + cz,
        color: 0x00ffff,
      })
      blocks.push({
        x: -9 + cx,
        y: y,
        z: z + cz,
        color: 0x00ffff,
      })
    }
  }

  // skin
  for (let x = -edgeSkinHalf; x < edgeSkinHalf; x++) {
    for (let z = -edgeSkinHalf; z < edgeSkinHalf; z++) {
      blocks.push({
        x: x + cx,
        y: 0,
        z: z + cz,
        color: 0xffffff,
      })
    }
  }
  for (let x = -edgeSkinHalf; x < edgeSkinHalf; x++) {
    for (let z = -edgeSkinHalf; z < -3; z++) {
      blocks.push({
        x: x + cx,
        y: 19,
        z: z + cz,
        color: 0xffffff,
      })
      for (let z = 3; z < edgeSkinHalf; z++) {
        blocks.push({
          x: x + cx,
          y: 19,
          z: z + cz,
          color: 0xffffff,
        })
        }
    }
  }

  // yellow
  for (let y = 1; y < edgeSkinHalf * 2; y++) {
    for (let x = -edgeSkinHalf; x < edgeSkinHalf; x++) {
      blocks.push({
        x: x + cx,
        y: y,
        z: -10 + cz,
        color: 0xffffff,
      })
      for (let x = -edgeSkinHalf; x < -2; x++) {
        blocks.push({
          x: x + cx,
          y: y,
          z: 9 + cz,
          color: 0xffffff,
        })
        for (let x = 3; x < edgeSkinHalf; x++) {
          blocks.push({
            x: x + cx,
            y: y,
            z: 9 + cz,
            color: 0xffffff,
          })
        }
      }
    }
  }
// cyan
  for (let z = -edgeSkinHalf; z < edgeSkinHalf; z++) {
    for (let y = 1; y < edgeSkinHalf * 2; y++) {
      blocks.push({
        x: -10 + cx,
        y: y,
        z: z + cz,
        color: 0xffffff,
      })
      for (let y = 1; y < 7; y++) {
        blocks.push({
          x: 9 + cx,
          y: y,
          z: z + cz,
          color: 0xffffff,
        })
      }
      for (let y = 13; y < edgeSkinHalf*2; y++) {
        blocks.push({
          x: 9 + cx,
          y: y,
          z: z + cz,
          color: 0xffffff,
        })
      }
    }
  }

  return blocks
}

const key = (x: number, y: number, z: number): string => `${x},${y},${z}`

export class PlaceholderWorld {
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
}
