// Local metres into Mercator (D-019).
import { MercatorCoordinate, type CustomLayerInterface, type Map as MLMap } from 'maplibre-gl';
import * as THREE from 'three';
import { SITE_ORIGIN } from '../geo/projection';

interface MeshData {
  vertProperties: ArrayLike<number>;
  triVerts: ArrayLike<number>;
  numProp: number;
}

export interface ThreeLayer extends CustomLayerInterface {
  setMesh(name: string, data: MeshData | undefined, color: number, opacity: number): void;
}

function localToMercatorMatrix(): THREE.Matrix4 {
  const origin = MercatorCoordinate.fromLngLat([SITE_ORIGIN.lon, SITE_ORIGIN.lat], 0);
  const scale = origin.meterInMercatorCoordinateUnits();
  return new THREE.Matrix4()
    .makeTranslation(origin.x, origin.y, origin.z)
    .scale(new THREE.Vector3(scale, -scale, scale));
}

export function createThreeLayer(id: string): ThreeLayer {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const model = localToMercatorMatrix();
  const meshes = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>>();
  let renderer: THREE.WebGLRenderer | null = null;
  let map: MLMap | null = null;

  scene.add(new THREE.AmbientLight(0xffffff, 1.7));
  const sun = new THREE.DirectionalLight(0xfff4e5, 1.55);
  sun.position.set(-0.5, -0.8, 1).normalize();
  scene.add(sun);

  return {
    id,
    type: 'custom',
    renderingMode: '3d',
    onAdd(m, gl) {
      map = m;
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    render(_gl, args) {
      if (!renderer) return;
      camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix as number[]).multiply(model);
      renderer.resetState();
      renderer.render(scene, camera);
    },
    onRemove() {
      for (const mesh of meshes.values()) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      meshes.clear();
      renderer?.dispose();
      renderer = null;
      map = null;
    },
    setMesh(name, data, color, opacity) {
      let mesh = meshes.get(name);
      if (!data?.triVerts.length) {
        if (mesh?.visible) {
          mesh.visible = false;
          map?.triggerRepaint();
        }
        return;
      }
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.BufferGeometry(),
          new THREE.MeshLambertMaterial({
            transparent: true,
            side: THREE.DoubleSide,
          }),
        );
        mesh.frustumCulled = false;
        meshes.set(name, mesh);
        scene.add(mesh);
      }
      const size = data.triVerts.length * 3;
      let position = mesh.geometry.getAttribute('position');
      if (!position || position.array.length !== size) {
        mesh.geometry.dispose();
        position = new THREE.BufferAttribute(new Float32Array(size), 3).setUsage(THREE.DynamicDrawUsage);
        mesh.geometry.setAttribute('position', position);
        mesh.geometry.deleteAttribute('normal');
      }
      const array = position.array as Float32Array;
      for (let i = 0; i < data.triVerts.length; i++) {
        const offset = data.triVerts[i] * data.numProp;
        array[i * 3] = data.vertProperties[offset];
        array[i * 3 + 1] = data.vertProperties[offset + 1];
        array[i * 3 + 2] = data.vertProperties[offset + 2];
      }
      position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.material.color.setHex(color);
      mesh.material.opacity = opacity;
      mesh.visible = true;
      map?.triggerRepaint();
    },
  };
}
