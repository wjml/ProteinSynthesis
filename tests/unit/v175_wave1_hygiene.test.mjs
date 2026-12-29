import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { disposeObject3dTree, placeCylinderMatrix } from '../../assets/js/beta/three/mol_materials_3d.js';
import { renderAminoAcidSvg } from '../../assets/js/beta/aa_svg_structures.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

test('v175: disposeObject3dTree libera material.map nao compartilhado e protege shared/pooled', () => {
  let mapDisposed = 0;
  let sharedMapDisposed = 0;
  let matDisposed = 0;
  let sharedMatDisposed = 0;
  let geoDisposed = 0;
  let pooledGeoDisposed = 0;

  const root = {
    traverse(fn) {
      fn({
        geometry: { userData: {}, dispose: () => { geoDisposed++; } },
        material: {
          userData: {},
          map: { userData: {}, dispose: () => { mapDisposed++; } },
          dispose: () => { matDisposed++; }
        }
      });
      fn({
        geometry: { userData: { pooled: true }, dispose: () => { pooledGeoDisposed++; } },
        material: {
          userData: { shared: true },
          map: { userData: { shared: true }, dispose: () => { sharedMapDisposed++; } },
          dispose: () => { sharedMatDisposed++; }
        }
      });
    }
  };

  disposeObject3dTree(root);
  assert.equal(mapDisposed, 1, 'material.map nao compartilhado deve ser descartado');
  assert.equal(matDisposed, 1);
  assert.equal(geoDisposed, 1);
  assert.equal(sharedMapDisposed, 0);
  assert.equal(sharedMatDisposed, 0);
  assert.equal(pooledGeoDisposed, 0);
});

test('v175: placeCylinderMatrix produz matriz finita reutilizando scratch sem alocacoes', () => {
  const m = new THREE.Matrix4();
  const a = new THREE.Vector3(-1.2, 0.4, 0.8);
  const b = new THREE.Vector3(2.5, -0.9, -1.1);
  placeCylinderMatrix(THREE, m, a, b, 0.12);
  assert.equal(m.elements.every(Number.isFinite), true);
  assert.ok(Math.abs(m.elements[12] - 0.65) < 1e-4);
  // Segmento degenerado zera escala de forma segura
  placeCylinderMatrix(THREE, m, a, a, 0.12);
  assert.equal(m.elements[0], 0);
});

test('v175: renderAminoAcidSvg suporta STOP e opts.forDialog em ambiente Node-safe', () => {
  const stopSvg = renderAminoAcidSvg('STOP', '', { forDialog: true });
  assert.match(stopSvg, /STOP/);
  const gluSvg = renderAminoAcidSvg('GLU', 'Ácido', { forDialog: false });
  assert.match(gluSvg, /ZWITTERION/);
});

test('v175: sw.js em >= v175 e regras .three-stage-host migradas de utilities.css para three_view_mode.css lazy', () => {
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const m = swSrc.match(/protein-synthesis-beta-v(\d+)/);
  assert.ok(m && Number(m[1]) >= 175, 'sw.js deve estar em v175 ou superior');
  const utilCss = fs.readFileSync(path.join(ROOT, 'assets/style/beta/utilities.css'), 'utf8');
  assert.equal(utilCss.includes('.three-stage-host'), false, '.three-stage-host deve ficar lazy fora de utilities.css');
  const lazy3dCss = fs.readFileSync(path.join(ROOT, 'assets/style/beta/three_view_mode.css'), 'utf8');
  assert.equal(lazy3dCss.includes('.three-stage-host'), true);
  assert.equal(lazy3dCss.includes('#aa-dialog.is-aa-3d'), true);
  assert.ok(swSrc.includes('./assets/style/beta/three_view_mode.css'), 'three_view_mode.css deve estar em BETA_LAZY_ASSETS');
});
