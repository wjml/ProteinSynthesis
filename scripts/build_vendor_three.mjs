/**
 * scripts/build_vendor_three.mjs
 * Gera assets/js/vendor/three.bundle.mjs com tree-shaking ESM via esbuild (zero CDN, zero eval).
 * Usado diretamente em dev (SERVE_DIST=false) e bundlado em chunk lazy Tier V em dist/.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'assets', 'js', 'vendor', 'three.bundle.mjs');
const FORBIDDEN_EVAL_RE = /\beval\s*\(|\bnew\s+Function\s*\(/;
export const MAX_VENDOR_THREE_BYTES = 600_000;

const TREE_SHAKE_ENTRY = `
export {
  ACESFilmicToneMapping,
  AmbientLight,
  BackSide,
  Box3,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  FogExp2,
  FrontSide,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFSoftShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Raycaster,
  SRGBColorSpace,
  Scene,
  ShadowMaterial,
  Sphere,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer
} from 'three';
`;

export async function buildVendorThree({ silent = false } = {}) {
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  const res = await esbuild.build({
    stdin: {
      contents: TREE_SHAKE_ENTRY,
      resolveDir: ROOT,
      loader: 'js'
    },
    bundle: true,
    format: 'esm',
    target: ['es2022'],
    minify: true,
    treeShaking: true,
    legalComments: 'none',
    drop: ['debugger'],
    write: false
  });
  const code = res.outputFiles[0].text;
  if (FORBIDDEN_EVAL_RE.test(code)) {
    throw new Error('[build:vendor] Código proibido pela CSP (eval/new Function) encontrado no bundle three.');
  }
  const sizeBytes = Buffer.byteLength(code, 'utf8');
  if (sizeBytes >= MAX_VENDOR_THREE_BYTES) {
    throw new Error(`[build:vendor] three.bundle.mjs excedeu o teto de ${MAX_VENDOR_THREE_BYTES} B (${sizeBytes} B).`);
  }
  await esbuild.transform(code, { loader: 'js', format: 'esm', target: 'es2022', sourcefile: 'three.bundle.mjs' });
  fs.writeFileSync(OUT_FILE, code, 'utf8');
  if (!silent) {
    console.log(`[build:vendor OK] assets/js/vendor/three.bundle.mjs (${(sizeBytes / 1024).toFixed(1)} KB raw)`);
  }
  return { outFile: OUT_FILE, sizeBytes };
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isEntrypoint) {
  buildVendorThree().catch((err) => {
    console.error('[build:vendor FAIL]', err?.message || err);
    process.exit(1);
  });
}
