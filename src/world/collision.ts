// src/world/collision.ts
import * as THREE from 'three'

/**
 * Player collision against the voxel grid (M0.5).
 *
 * The camera flies (no gravity), but it sits on a body: a slender box
 * 0.6 × 1.8 blocks wide and tall. The body cannot enter a solid block.
 *
 * Movement is resolved one axis at a time. That is the classic voxel trick:
 * if you are blocked on X you still move on Z, so sliding along a wall
 * happens for free without any physics maths.
 */

/**
 * A function that answers: is the unit cube at integer (x, y, z) solid?
 * Kept as a type alias so the camera does not need to know how the world
 * stores its blocks.
 */
export type SolidQuery = (x: number, y: number, z: number) => boolean

/** Half the player's width on X and Z (a 0.6-block-wide box). */
export const PLAYER_HALF_WIDTH = 0.3
/** Total player height in blocks. */
export const PLAYER_HEIGHT = 1.8
/** Where the camera eye sits above the feet. */
export const PLAYER_EYE_HEIGHT = 1.62

/** A tiny gap so a box resting on a face does not count as overlapping it. */
const SKIN = 1e-4

/** Largest distance covered per collision check — stops fast moves tunneling. */
const MAX_STEP = 0.4

/** 'x' | 'y' | 'z', the three axes we resolve independently. */
type Axis = 'x' | 'y' | 'z'

export class PlayerBody {
    /** Bottom-centre of the player box (the feet), in world units. */
    readonly position = new THREE.Vector3()

    constructor(x: number, y: number, z: number) {
        this.position.set(x, y, z)
    }

    /**
     * Try to move the body by (dx, dy, dz). Any part of the move that would
     * enter a solid block is stopped; the rest still happens.
     */
    move(dx: number, dy: number, dz: number, isSolid: SolidQuery): void {
        // A fast frame could jump right through a 1-block wall. Split the move
        // into short steps no longer than MAX_STEP (0.4 blocks).
        const longest = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz))
        const steps = Math.max(1, Math.ceil(longest / MAX_STEP))

        const stepX = dx / steps
        const stepY = dy / steps
        const stepZ = dz / steps

        for (let i = 0; i < steps; i++) {
            this.moveAxis('x', stepX, isSolid)
            this.moveAxis('y', stepY, isSolid)
            this.moveAxis('z', stepZ, isSolid)
        }
    }

    /** Move along one axis, then push the body back out if it hit something. */
    private moveAxis(axis: Axis, delta: number, isSolid: SolidQuery): void {
        if (delta === 0) return

        this.position[axis] += delta
        if (!this.overlapsSolid(isSolid)) return

        const [lo, hi] = this.bounds(axis)
        if (delta > 0) {
            // Moving towards +: the far face crossed into voxel k; its near face
            // is at k, so pull the box back to rest against k.
            const voxel = Math.floor(hi - SKIN)
            const extent = axis === 'y' ? PLAYER_HEIGHT : PLAYER_HALF_WIDTH
            this.position[axis] = voxel - extent - SKIN
        } else {
            // Moving towards −: the near face crossed into voxel k; its far face
            // is at k + 1, so rest the box against k + 1.
            const voxel = Math.floor(lo + SKIN)
            const extent = axis === 'y' ? 0 : PLAYER_HALF_WIDTH
            this.position[axis] = voxel + 1 + extent + SKIN
        }
    }

    /** The box's low and high coordinate on one axis. */
    private bounds(axis: Axis): readonly [number, number] {
        if (axis === 'y') {
            return [this.position.y, this.position.y + PLAYER_HEIGHT]
        }
        return [
            this.position[axis] - PLAYER_HALF_WIDTH,
            this.position[axis] + PLAYER_HALF_WIDTH,
        ]
    }

    /** True if any unit cube touched by the player box is solid. */
    private overlapsSolid(isSolid: SolidQuery): boolean {
        const minX = Math.floor(this.position.x - PLAYER_HALF_WIDTH + SKIN)
        const maxX = Math.floor(this.position.x + PLAYER_HALF_WIDTH - SKIN)
        const minY = Math.floor(this.position.y + SKIN)
        const maxY = Math.floor(this.position.y + PLAYER_HEIGHT - SKIN)
        const minZ = Math.floor(this.position.z - PLAYER_HALF_WIDTH + SKIN)
        const maxZ = Math.floor(this.position.z + PLAYER_HALF_WIDTH - SKIN)

        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                for (let z = minZ; z <= maxZ; z++) {
                    if (isSolid(x, y, z)) return true
                }
            }
        }
        return false
    }
}
