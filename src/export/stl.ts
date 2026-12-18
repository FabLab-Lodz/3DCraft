/**
 * Binary STL export of the voxel world.
 *
 * Only surface faces are written: a face between two solid blocks is
 * interior and never appears in the file, so the result is a closed shell
 * (no internal walls) that slicers accept as watertight.
 *
 * Coordinates: the app is Y-up, 3D printers are Z-up, so every vertex is
 * rotated 90° about X: (x, y, z) -> (x, -z, y).
 */

export interface Voxel {
    x: number
    y: number
    z: number
}

type Face = {
    nx: number; ny: number; nz: number
    corners: [number, number, number][]
}

// Corner order is counter-clockwise when seen from outside the cube.
const FACES: Face[] = [
    { nx: 1, ny: 0, nz: 0, corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
    { nx: -1, ny: 0, nz: 0, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
    { nx: 0, ny: 1, nz: 0, corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
    { nx: 0, ny: -1, nz: 0, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
    { nx: 0, ny: 0, nz: 1, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
    { nx: 0, ny: 0, nz: -1, corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
]

const isSolidAt = (solid: Set<string>, x: number, y: number, z: number): boolean =>
    solid.has(`${x},${y},${z}`)

export function buildBinarySTL(
    blocks: Iterable<Voxel>,
    mmPerBlock: number,
): ArrayBuffer {
    const list = [...blocks]
    const solid = new Set(list.map((b) => `${b.x},${b.y},${b.z}`))

    const triangles: { n: [number, number, number]; v: [number, number, number][] }[] = []
    for (const b of list) {
        for (const f of FACES) {
            if (isSolidAt(solid, b.x + f.nx, b.y + f.ny, b.z + f.nz)) continue

            // Y-up -> Z-up: (x, y, z) -> (x, -z, y), then scale to millimetres.
            const [nx, ny, nz] = [f.nx, -f.nz, f.ny]
            const v = f.corners.map(([ox, oy, oz]) => [
                (b.x + ox) * mmPerBlock,
                -(b.z + oz) * mmPerBlock,
                (b.y + oy) * mmPerBlock,
            ] as [number, number, number])
            triangles.push({ n: [nx, ny, nz], v: [v[0]!, v[1]!, v[2]!] })
            triangles.push({ n: [nx, ny, nz], v: [v[0]!, v[2]!, v[3]!] })
        }
    }

    const buffer = new ArrayBuffer(84 + triangles.length * 50)
    const view = new DataView(buffer)

    const header = '3D-Craft binary STL, units: mm'
    for (let i = 0; i < header.length && i < 80; i++) view.setUint8(i, header.charCodeAt(i))
    view.setUint32(80, triangles.length, true)

    let o = 84
    for (const t of triangles) {
        view.setFloat32(o, t.n[0], true)
        view.setFloat32(o + 4, t.n[1], true)
        view.setFloat32(o + 8, t.n[2], true)
        o += 12
        for (const p of t.v) {
            view.setFloat32(o, p[0], true)
            view.setFloat32(o + 4, p[1], true)
            view.setFloat32(o + 8, p[2], true)
            o += 12
        }
        view.setUint16(o, 0, true)
        o += 2
    }
    return buffer
}
