// The only parts of three.js the course uses. tools/build-three.sh bundles this into
// vendor/three/fab-three.min.js (one classic script, window.FabTHREE), so the static site
// needs no build step and loads 3D only on the lessons that show it.
export {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, EdgesGeometry, Group, HemisphereLight,
  InstancedMesh, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, PerspectiveCamera, PlaneGeometry, PointLight, Scene, SphereGeometry, Vector3, WebGLRenderer,
} from 'three';
export { OrbitControls } from 'three/addons/controls/OrbitControls.js';
