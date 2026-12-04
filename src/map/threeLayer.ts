// three.js inside a MapLibre custom layer. Meshes are in local metres (D-019);
// one model matrix maps local (x east, y north, z up) to Mercator units.
import { MercatorCoordinate, type CustomLayerInterface, type Map as MLMap } from 'maplibre-gl';
import * as THREE from 'three';
import { SITE_ORIGIN } from '../geo/projection';

export interface ThreeLayer extends CustomLayerInterface {
  scene: THREE.Scene;
  setMesh(name: string, geom: THREE.BufferGeometry, color: number, opacity: number): void;
}

export function localToMercatorMatrix(): THREE.Matrix4 {
  const o = MercatorCoordinate.fromLngLat([SITE_ORIGIN.lon, SITE_ORIGIN.lat], 0);
  const s = o.meterInMercatorCoordinateUnits();
  return new THREE.Matrix4().makeTranslation(o.x, o.y, o.z).scale(new THREE.Vector3(s, -s, s));
}

export function createThreeLayer(id: string): ThreeLayer {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const model = localToMercatorMatrix();
  let renderer: THREE.WebGLRenderer | null = null;
  let map: MLMap | null = null;

  scene.add(new THREE.AmbientLight(0xffffff, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-0.5, -0.8, 1).normalize();
  scene.add(sun);

  return {
    id,
    type: 'custom',
    renderingMode: '3d',
    scene,
    onAdd(m, gl) {
      map = m;
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    render(_gl, args) {
      if (!renderer) return;
      const proj = new THREE.Matrix4().fromArray(
        args.defaultProjectionData.mainMatrix as ArrayLike<number> as number[],
      );
      camera.projectionMatrix = proj.multiply(model);
      renderer.resetState();
      renderer.render(scene, camera);
    },
    onRemove() {
      renderer?.dispose();
      renderer = null;
    },
    setMesh(name, geom, color, opacity) {
      const old = scene.getObjectByName(name);
      if (old) {
        scene.remove(old);
        (old as THREE.Mesh).geometry.dispose();
      }
      geom.computeVertexNormals();
      const mat = new THREE.MeshLambertMaterial({
        color,
        transparent: opacity < 1,
        opacity,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.name = name;
      scene.add(mesh);
      map?.triggerRepaint();
    },
  };
}

/** Manifold mesh (vertProperties with numProp ≥ 3, triVerts) → non-indexed BufferGeometry. */
export function meshToGeometry(m: {
  vertProperties: number[];
  triVerts: number[];
  numProp: number;
}): THREE.BufferGeometry {
  const pos = new Float32Array(m.triVerts.length * 3);
  for (let i = 0; i < m.triVerts.length; i++) {
    const v = m.triVerts[i] * m.numProp;
    pos[i * 3] = m.vertProperties[v];
    pos[i * 3 + 1] = m.vertProperties[v + 1];
    pos[i * 3 + 2] = m.vertProperties[v + 2];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return g;
}

/** A plain box (local metres) for the P0 map spike. */
export function boxGeometry(x0: number, y0: number, w: number, d: number, h: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, d, h);
  g.translate(x0 + w / 2, y0 + d / 2, h / 2);
  return g.toNonIndexed();
}
