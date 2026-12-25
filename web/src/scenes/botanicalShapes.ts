import * as THREE from 'three';

/** Featherlight curved botanical teardrop petal geometry (no chunky side walls). */
export function createThinPetalGeometry(length = 0.24, width = 0.12): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-width * 0.85, length * 0.22, -width * 0.94, length * 0.78, 0, length);
  shape.bezierCurveTo(width * 0.94, length * 0.78, width * 0.85, length * 0.22, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const curveZ = -Math.pow(y / Math.max(0.01, length), 1.9) * length * 0.2 + Math.abs(x) * 0.18;
    pos.setZ(i, curveZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Curved botanical teardrop petal geometry (pointing along +Y, base at origin). */
export function createPetalGeometry(length = 0.5, width = 0.24): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-width * 0.85, length * 0.22, -width * 0.92, length * 0.76, 0, length);
  shape.bezierCurveTo(width * 0.92, length * 0.76, width * 0.85, length * 0.22, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 14,
  });

  // Gentle organic cup curve along Z
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const curveZ = -Math.pow(y / Math.max(0.01, length), 2) * length * 0.16 + Math.abs(x) * 0.14;
    pos.setZ(i, pos.getZ(i) + curveZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Tapered veined leaf geometry (base at origin, tip at +Y). */
export function createLeafGeometry(length = 0.45, width = 0.19): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-width, length * 0.28, -width * 0.65, length * 0.78, 0, length);
  shape.bezierCurveTo(width * 0.65, length * 0.78, width, length * 0.28, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    pos.setZ(i, -Math.pow(y / Math.max(0.01, length), 1.8) * 0.08 + Math.abs(x) * 0.2);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Delicate sculpted butterfly wing pair (single side, mirrored for right wing). */
export function createButterflyWingGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  // Upper forewing sweep
  shape.bezierCurveTo(0.14, 0.28, 0.48, 0.36, 0.54, 0.14);
  shape.bezierCurveTo(0.56, 0.0, 0.34, -0.04, 0.2, -0.03);
  // Lower hindwing scallop
  shape.bezierCurveTo(0.36, -0.1, 0.32, -0.34, 0.12, -0.32);
  shape.bezierCurveTo(0.02, -0.28, 0.0, -0.12, 0, 0);
  return new THREE.ShapeGeometry(shape, 18);
}

/** Soft 5-point star shape geometry for celestial particles / halos. */
export function createStarGeometry(outerR = 0.22, innerR = 0.095): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

/** Sculpted pear-shaped porcelain body for Bloom using LatheGeometry. */
export function createBloomBodyGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, -0.34),
    new THREE.Vector2(0.18, -0.33),
    new THREE.Vector2(0.30, -0.22),
    new THREE.Vector2(0.35, -0.05),
    new THREE.Vector2(0.33, 0.12),
    new THREE.Vector2(0.27, 0.26),
    new THREE.Vector2(0.16, 0.35),
    new THREE.Vector2(0.0, 0.38),
  ];
  return new THREE.LatheGeometry(pts, 32);
}

/** Acorn / seedling body for Sprout using LatheGeometry. */
export function createSproutBodyGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, -0.29),
    new THREE.Vector2(0.19, -0.28),
    new THREE.Vector2(0.32, -0.14),
    new THREE.Vector2(0.34, 0.05),
    new THREE.Vector2(0.26, 0.22),
    new THREE.Vector2(0.12, 0.31),
    new THREE.Vector2(0.0, 0.33),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

/** Organic undulating terrain disk (sculpted hillock mound). */
export function createGardenTerrainGeometry(radius = 3.75): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius, radius * 0.9, 0.42, 56, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 0.05) {
      const r = Math.hypot(x, z);
      const wave =
        Math.sin(x * 0.85) * 0.08 +
        Math.cos(z * 0.95) * 0.07 +
        Math.sin((x + z) * 0.65) * 0.05;
      // Dip slightly for the lily pond basin near (-1.35, -0.45)
      const pondDist = Math.hypot(x + 1.35, z + 0.45);
      const basin = pondDist < 1.15 ? -0.14 * Math.cos((pondDist / 1.15) * (Math.PI / 2)) : 0;
      // Soft rolling rim
      const edgeDrop = r > radius * 0.82 ? -Math.pow((r - radius * 0.82) / (radius * 0.2), 2) * 0.14 : 0;
      pos.setY(i, y + wave + basin + edgeDrop);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
