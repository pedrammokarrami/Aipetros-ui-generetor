// Hotspot partitioning adapted from SombreroAP/InputOverlayBridge overlay/pad3d.js.
// Source repository: https://github.com/SombreroAP/InputOverlayBridge
// MIT License, Copyright (c) 2026 Sombrero (The Kennel).
//
// The bundled DualSense GLB is split across three material meshes and contains
// separate connected shells for the mapped parts. The source mapping's "shell"
// mode selects those connected shells through its normalised parts boxes; its
// "tri" mode is kept available for comparison. This prototype does not create
// replacement geometry or replacement buttons.

function boundsOf(primitives) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const primitive of primitives) {
    const { positions } = primitive;
    for (let i = 0; i + 2 < positions.length; i += 3) {
      for (let axis = 0; axis < 3; axis += 1) {
        const value = positions[i + axis];
        if (!Number.isFinite(value)) continue;
        if (value < min[axis]) min[axis] = value;
        if (value > max[axis]) max[axis] = value;
      }
    }
  }
  for (let axis = 0; axis < 3; axis += 1) {
    if (!Number.isFinite(min[axis]) || !Number.isFinite(max[axis])) {
      min[axis] = 0;
      max[axis] = 1;
    }
  }
  const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  return { min, max, size };
}

export function selectHotspots(primitives, mapping, { mode } = {}) {
  const parts = mapping?.parts ?? {};
  const partKeys = Object.keys(parts);
  const { min, size } = boundsOf(primitives);
  const nx = (value) => (value - min[0]) / (size[0] || 1);
  const ny = (value) => (value - min[1]) / (size[1] || 1);
  const nz = (value) => (value - min[2]) / (size[2] || 1);
  const forcedMode = typeof mode === 'string' ? mode : null;
  const modeFor = (key) => parts[key]?.select || forcedMode || mapping?.select || 'shell';

  const inside = (key, x, y, z) => {
    const selector = parts[key];
    if (!selector) return false;
    if (selector.box) {
      const box = selector.box;
      return x >= box[0] && x <= box[3]
        && y >= box[1] && y <= box[4]
        && z >= box[2] && z <= box[5];
    }
    if (selector.disc) {
      const [cx, cy, r, z0, z1] = selector.disc;
      return z >= z0 && z <= z1
        && Math.hypot(x - cx, (y - cy) * (size[1] / (size[0] || 1))) <= r;
    }
    return false;
  };

  let totalTriangles = 0;
  for (const primitive of primitives) {
    totalTriangles += Math.floor((primitive.indices?.length ?? 0) / 3);
  }
  const owners = primitives.map((primitive) => (
    new Int32Array(Math.floor((primitive.indices?.length ?? 0) / 3))
  ));
  const counts = new Array(partKeys.length).fill(0);
  const needsShells = partKeys.some((key) => modeFor(key) === 'shell');

  for (let primitiveIndex = 0; primitiveIndex < primitives.length; primitiveIndex += 1) {
    const { positions, indices } = primitives[primitiveIndex];
    const triangleCount = Math.floor((indices?.length ?? 0) / 3);
    if (!triangleCount) continue;
    const owner = owners[primitiveIndex];

    if (needsShells) {
      const vertexCount = Math.floor(positions.length / 3);
      const parent = new Int32Array(vertexCount);
      for (let i = 0; i < vertexCount; i += 1) parent[i] = i;
      const find = (start) => {
        let i = start;
        while (parent[i] !== i) {
          parent[i] = parent[parent[i]];
          i = parent[i];
        }
        return i;
      };
      const union = (a, b) => {
        const rootA = find(a);
        const rootB = find(b);
        if (rootA !== rootB) parent[rootA] = rootB;
      };
      const resolution = Math.max(size[0], size[1], size[2]) * 1e-5 || 1e-6;
      const seen = new Map();
      for (let i = 0; i < vertexCount; i += 1) {
        const key = `${Math.round(positions[i * 3] / resolution)},`
          + `${Math.round(positions[i * 3 + 1] / resolution)},`
          + `${Math.round(positions[i * 3 + 2] / resolution)}`;
        const other = seen.get(key);
        if (other === undefined) seen.set(key, i);
        else union(other, i);
      }
      for (let t = 0; t < triangleCount; t += 1) {
        union(indices[t * 3], indices[t * 3 + 1]);
        union(indices[t * 3 + 2], indices[t * 3]);
      }
      const shells = new Map();
      const triangleRoot = new Int32Array(triangleCount);
      for (let t = 0; t < triangleCount; t += 1) {
        const root = find(indices[t * 3]);
        triangleRoot[t] = root;
        let shell = shells.get(root);
        if (!shell) {
          shell = { triangles: 0, cx: 0, cy: 0, cz: 0 };
          shells.set(root, shell);
        }
        shell.triangles += 1;
        for (let corner = 0; corner < 3; corner += 1) {
          const vertex = indices[t * 3 + corner] * 3;
          shell.cx += positions[vertex];
          shell.cy += positions[vertex + 1];
          shell.cz += positions[vertex + 2];
        }
      }
      const shellOwner = new Map();
      for (const [root, shell] of shells) {
        if (shell.triangles > totalTriangles * 0.2) continue;
        const divisor = 3 * shell.triangles;
        const x = nx(shell.cx / divisor);
        const y = ny(shell.cy / divisor);
        const z = nz(shell.cz / divisor);
        for (let keyIndex = 0; keyIndex < partKeys.length; keyIndex += 1) {
          const key = partKeys[keyIndex];
          if (modeFor(key) === 'shell' && inside(key, x, y, z)) {
            shellOwner.set(root, keyIndex + 1);
            break;
          }
        }
      }
      if (shellOwner.size) {
        for (let t = 0; t < triangleCount; t += 1) {
          const value = shellOwner.get(triangleRoot[t]);
          if (value) {
            owner[t] = value;
            counts[value - 1] += 1;
          }
        }
      }
    }

    for (let t = 0; t < triangleCount; t += 1) {
      if (owner[t]) continue;
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (let corner = 0; corner < 3; corner += 1) {
        const vertex = indices[t * 3 + corner] * 3;
        cx += positions[vertex];
        cy += positions[vertex + 1];
        cz += positions[vertex + 2];
      }
      const x = nx(cx / 3);
      const y = ny(cy / 3);
      const z = nz(cz / 3);
      for (let keyIndex = 0; keyIndex < partKeys.length; keyIndex += 1) {
        const key = partKeys[keyIndex];
        if (modeFor(key) === 'tri' && inside(key, x, y, z)) {
          owner[t] = keyIndex + 1;
          counts[keyIndex] += 1;
          break;
        }
      }
    }
  }

  return {
    mode: forcedMode || mapping?.select || 'shell',
    partKeys,
    owners,
    counts,
    bounds: { min, size },
    totalTriangles,
  };
}
