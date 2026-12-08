import * as THREE from 'three';

export function buildCenteredTube(
  points: THREE.Vector3[],
  tubularSegs: number,
  radius: number,
  radialSegs = 10
): { geometry: THREE.TubeGeometry; center: THREE.Vector3 } {
  const curve = new THREE.CatmullRomCurve3(points);
  const center = curve.getPoint(0.5);
  const localPts = points.map((p) => p.clone().sub(center));
  const localCurve = new THREE.CatmullRomCurve3(localPts);
  const geometry = new THREE.TubeGeometry(localCurve, tubularSegs, radius, radialSegs, false);
  return { geometry, center };
}

export interface FusiformLoftOptions {
  tubularSegments?: number;
  radialSegments?: number;
  baseRadius: number;
  widthScale?: number;
  thicknessScale?: number;
  profile?: (t: number) => number;
}

/**
 * Generates an anatomically contoured, flattened fusiform muscle or tendon BufferGeometry
 * centered at curve midpoint (0.5) so mesh.position = center avoids scaling drift.
 * UV.x runs 0..1 along length (matches createNaturalMuscleTexture).
 */
export function buildFusiformLoftGeometry(
  curve: THREE.CatmullRomCurve3,
  options: FusiformLoftOptions
): { geometry: THREE.BufferGeometry; center: THREE.Vector3 } {
  const tSegs = options.tubularSegments ?? 30;
  const rSegs = options.radialSegments ?? 18;
  const wScale = options.widthScale ?? 1.45;
  const thScale = options.thicknessScale ?? 0.88;
  const profile =
    options.profile ??
    ((t: number) => {
      // Smooth spindle: narrow tendon ends (~0.26) -> broad muscle belly (~1.05)
      const sinBell = Math.sin(Math.PI * Math.pow(t, 0.92));
      return 0.24 + 0.82 * Math.pow(Math.max(0, sinBell), 0.78);
    });

  const center = curve.getPoint(0.5);
  const frames = curve.computeFrenetFrames(tSegs, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tSegs; i++) {
    const u = i / tSegs;
    const pt = curve.getPointAt(u).sub(center);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = options.baseRadius * profile(u);

    for (let j = 0; j <= rSegs; j++) {
      const v = j / rSegs;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const vx = pt.x + r * (wScale * cosT * N.x + thScale * sinT * B.x);
      const vy = pt.y + r * (wScale * cosT * N.y + thScale * sinT * B.y);
      const vz = pt.z + r * (wScale * cosT * N.z + thScale * sinT * B.z);

      positions.push(vx, vy, vz);
      uvs.push(u, v);
    }
  }

  const rowStride = rSegs + 1;
  // Determine outward side winding dynamically from first quad normal vs radial vector
  const p00 = new THREE.Vector3(positions[0], positions[1], positions[2]);
  const p10 = new THREE.Vector3(positions[rowStride * 3], positions[rowStride * 3 + 1], positions[rowStride * 3 + 2]);
  const p01 = new THREE.Vector3(positions[3], positions[4], positions[5]);
  const radial0 = p00.clone().sub(curve.getPointAt(0).sub(center));
  const testNrm = new THREE.Vector3().crossVectors(p10.clone().sub(p00), p01.clone().sub(p00));
  const flipSide = testNrm.dot(radial0) < 0;

  for (let i = 0; i < tSegs; i++) {
    for (let j = 0; j < rSegs; j++) {
      const a = i * rowStride + j;
      const b = (i + 1) * rowStride + j;
      const c = (i + 1) * rowStride + (j + 1);
      const d = i * rowStride + (j + 1);
      if (flipSide) {
        indices.push(a, d, b);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  // Cap proximal (u=0) and distal (u=1) ends with verified outward normal vs curve tangent
  const startCenter = curve.getPointAt(0).sub(center);
  const endCenter = curve.getPointAt(1).sub(center);
  const startCapIdx = positions.length / 3;
  positions.push(startCenter.x, startCenter.y, startCenter.z);
  uvs.push(0, 0.5);
  const endCapIdx = positions.length / 3;
  positions.push(endCenter.x, endCenter.y, endCenter.z);
  uvs.push(1, 0.5);

  const tanStart = curve.getTangentAt(0);
  const capTestN = new THREE.Vector3().crossVectors(p01.clone().sub(startCenter), p00.clone().sub(startCenter));
  const flipStartCap = capTestN.dot(tanStart) > 0; // must point along -tangent

  const lastRow = tSegs * rowStride;
  const q0 = new THREE.Vector3(positions[lastRow * 3], positions[lastRow * 3 + 1], positions[lastRow * 3 + 2]);
  const q1 = new THREE.Vector3(positions[(lastRow + 1) * 3], positions[(lastRow + 1) * 3 + 1], positions[(lastRow + 1) * 3 + 2]);
  const tanEnd = curve.getTangentAt(1);
  const endTestN = new THREE.Vector3().crossVectors(q0.clone().sub(endCenter), q1.clone().sub(endCenter));
  const flipEndCap = endTestN.dot(tanEnd) < 0; // must point along +tangent

  for (let j = 0; j < rSegs; j++) {
    if (flipStartCap) {
      indices.push(startCapIdx, j, j + 1);
    } else {
      indices.push(startCapIdx, j + 1, j);
    }
    if (flipEndCap) {
      indices.push(endCapIdx, lastRow + j + 1, lastRow + j);
    } else {
      indices.push(endCapIdx, lastRow + j, lastRow + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geometry: geo, center };
}

/**
 * Generates an anatomical triangular-wedge C-shaped meniscus (outer vascular wall -> thin inner free edge).
 */
export function buildWedgeMeniscusGeometry(
  rx: number,
  rz: number,
  outerHeight: number,
  radialWidth: number,
  arcSpan = Math.PI * 1.48,
  startAngle = 0
): THREE.BufferGeometry {
  const segs = 32;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = startAngle + u * arcSpan;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);

    // Taper smoothly near anterior & posterior horns
    const hornTaper = 0.35 + 0.65 * Math.sin(Math.PI * u);
    const w = radialWidth * hornTaper;
    const h = outerHeight * (0.45 + 0.55 * Math.sin(Math.PI * u));

    const outerX = rx * cosA;
    const outerZ = rz * sinA;
    const innerX = Math.max(0.002, rx - w) * cosA;
    const innerZ = Math.max(0.002, rz - w) * sinA;

    // 3 cross-section vertices per ring: outer-top, outer-bottom, inner-thin-edge
    positions.push(outerX, h * 0.55, outerZ);
    positions.push(outerX, -h * 0.45, outerZ);
    positions.push(innerX, -h * 0.1, innerZ);

    uvs.push(u, 1, u, 0, u, 0.5);
  }

  for (let i = 0; i < segs; i++) {
    const base = i * 3;
    const next = (i + 1) * 3;
    // Outer wall
    indices.push(base + 0, base + 1, next + 0);
    indices.push(base + 1, next + 1, next + 0);
    // Superior concave slope
    indices.push(base + 0, next + 0, base + 2);
    indices.push(next + 0, next + 2, base + 2);
    // Inferior tibial face
    indices.push(base + 1, base + 2, next + 1);
    indices.push(base + 2, next + 2, next + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
