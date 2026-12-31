#!/usr/bin/env node
/**
 * scripts/prune_evidence.mjs
 * Mantem localmente no maximo as 2 versoes mais recentes em docs/logs/evidence/
 * e remove pastas temporarias residuais do Playwright (tests/test-results, tests/report).
 */
import { pruneEvidence } from './lib/context_utils.mjs';

const keepArg = process.argv.indexOf('--keep');
const keep = keepArg !== -1 && process.argv[keepArg + 1] ? Math.max(1, Number(process.argv[keepArg + 1]) || 2) : 2;
const res = pruneEvidence(process.cwd(), { keep, cleanPlaywrightTmp: true });

console.log(`[evidence:prune] Mantidas: ${res.kept.join(', ') || '(nenhuma)'} | Removidas: ${res.removed.join(', ') || '(nenhuma)'} | Tmp limpo: ${res.cleanedTmp.join(', ') || '(nenhum)'}`);
