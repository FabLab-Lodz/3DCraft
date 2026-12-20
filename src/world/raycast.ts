import type * as THREE from 'three'
import type { SolidQuery } from './collision'

/** The integer coordinates of the voxel the ray hit. */
export interface VoxelHit {
    x: number
    y: number
    z: number
    /** Distance along the ray, in blocks, to the face that was hit. */
    distance: number
    /** Outward normal of the face that was hit (one of ±1 on one axis). */
    nx: number
    ny: number
    nz: number
}

/**
 * Walk the ray one voxel boundary at a time (Amanatides & Woo, "A Fast
 * Voxel Traversal Algorithm"). Unlike stepping in fixed increments, this
 * never skips a voxel however thin or long the ray is.
 *
 * Returns the first solid voxel within maxDistance, or null.
 */
export function raycastVoxel(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    maxDistance: number,
    isSolid: SolidQuery,
): VoxelHit | null {
    // Start in the voxel that contains the origin.
    let x = Math.floor(origin.x)
    let y = Math.floor(origin.y)
    let z = Math.floor(origin.z)

    const stepX = direction.x > 0 ? 1 : direction.x < 0 ? -1 : 0
    const stepY = direction.y > 0 ? 1 : direction.y < 0 ? -1 : 0
    const stepZ = direction.z > 0 ? 1 : direction.z < 0 ? -1 : 0

    // Distance along the ray to the next boundary on each axis...
    const tDeltaX = stepX !== 0 ? Math.abs(1 / direction.x) : Infinity
    const tDeltaY = stepY !== 0 ? Math.abs(1 / direction.y) : Infinity
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / direction.z) : Infinity

    // ...and how far to the first boundary from the origin.
    let tMaxX = stepX === 0 ? Infinity : boundaryDistance(origin.x, x, stepX) * tDeltaX
    let tMaxY = stepY === 0 ? Infinity : boundaryDistance(origin.y, y, stepY) * tDeltaY
    let tMaxZ = stepZ === 0 ? Infinity : boundaryDistance(origin.z, z, stepZ) * tDeltaZ

    if (isSolid(x, y, z)) return { x, y, z, distance: 0, nx: 0, ny: 0, nz: 0 }

    let t = 0
    while (t <= maxDistance) {
        let nx = 0
        let ny = 0
        let nz = 0

        if (tMaxX < tMaxY && tMaxX < tMaxZ) {
            x += stepX
            t = tMaxX
            tMaxX += tDeltaX
            nx = -stepX
        } else if (tMaxY < tMaxZ) {
            y += stepY
            t = tMaxY
            tMaxY += tDeltaY
            ny = -stepY
        } else {
            z += stepZ
            t = tMaxZ
            tMaxZ += tDeltaZ
            nz = -stepZ
        }
        if (t > maxDistance) return null
        if (isSolid(x, y, z)) return { x, y, z, distance: t, nx, ny, nz }
    }
    return null
}

/** A cell on the y = 0 ground plane the ray crosses, for placing the first block. */
export interface GroundHit {
    x: number
    z: number
}

/**
 * Intersect the ray with the ground plane y = 0. Used when the build area is
 * empty, where raycastVoxel has nothing to hit yet. Returns the integer cell
 * under the ray within [0, size) on both axes and within maxDistance, or null.
 */
export function raycastGroundPlane(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    maxDistance: number,
    size: number,
): GroundHit | null {
    if (direction.y >= 0 || origin.y <= 0) return null // not looking down at the floor
    const t = -origin.y / direction.y
    if (t > maxDistance) return null
    const x = Math.floor(origin.x + direction.x * t)
    const z = Math.floor(origin.z + direction.z * t)
    if (x < 0 || x >= size || z < 0 || z >= size) return null
    return { x, z }
}

/** Distance from origin coordinate to the boundary in direction step. */
function boundaryDistance(origin: number, voxel: number, step: number): number {
    return step > 0 ? voxel + 1 - origin : origin - voxel
}
