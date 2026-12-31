# Indice Compacto de Codigo — ProteinSynthesis 3.0 (v192)

> **Nivel 1.5 (sob demanda):** gerado por `npm run context:index`. Use para localizar modulos e exports sem varrer o repositorio.

## Core & Estado (52)
- `assets/js/beta/a11y_tts.js` (234L) — exports: normalizeScientificSpeech, getTtsRate, setTtsRate, cancelAllTts, bindTtsButton (+1)
- `assets/js/beta/aa_svg_structures.js` (388L) — exports: renderAminoAcidSvg, SUPPORTED_AA_CODES
- `assets/js/beta/app.js` (1111L) — side-effect/script
- `assets/js/beta/audio_synth.js` (189L) — exports: SOUND_PREF_KEY, BASE_FREQS, AA_VOICE_MAP, isSoundFxEnabled, setSoundFxEnabled (+9)
- `assets/js/beta/canvas_fx_layer.js` (248L) — exports: createThemePaletteReader, createBrownianParticles, drawBrownianField, drawShadedSphereAO, drawUvGelBand (+2)
- `assets/js/beta/clinical_triad_visuals.js` (211L) — exports: computeMultidoseBatemanSeries, renderPhiladelphiaTranslocSvg, renderMeiosisSplitCompareSvg, renderBayesRibbonSvg
- `assets/js/beta/core/app_prefs.js` (103L) — exports: SETTINGS_DEFAULTS, applyFontScale, getAppSettings, isReducedMotionPreferred, applyAnimSpeedToSelects (+1)
- `assets/js/beta/core/content_client.js` (162L) — exports: fetchQuizDeck, gradeQuizAnswer, startEnemExamVault, gradeEnemExamVault, fetchClinicalCasesVault (+3)
- `assets/js/beta/core/dom_shelf.js` (360L) — exports: ensureStylesheet, stylesForHost, ensureStylesForHost, isStaleModuleError, prefetchFragmentPack (+6)
- `assets/js/beta/core/dom_utils.js` (38L) — exports: $, smoothstep, isReducedMotion, shuffleCheckpointOptions, csvSafeCell
- `assets/js/beta/core/explorable_runtime.js` (339L) — exports: prefersReducedMotion, createSimLoop, makeSvgDraggable, estimateBpFromRf, createWrightFisherPool (+1)
- `assets/js/beta/core/glossary_tooltips.js` (129L) — exports: BASIC_GLOSSARY, initGlossaryTooltips
- `assets/js/beta/core/i18n_dom.js` (196L) — exports: translateSubtree, restoreSubtree, syncMutationObserver
- `assets/js/beta/core/i18n_flags.js` (62L) — exports: FLAG_SVGS, getFlagSvg, renderLanguageMenu
- `assets/js/beta/core/i18n.js` (408L) — exports: SUPPORTED_LANGS, normalizeLangCode, getLang, getLangMeta, isRtl (+12)
- `assets/js/beta/core/onboarding_hints.js` (152L) — exports: createOnboardingHints
- `assets/js/beta/core/projector.js` (264L) — exports: THEME_FAMILIES, createDisplayController
- `assets/js/beta/core/router.js` (308L) — exports: buildShareActivityUrl, LAYER_GUIDES, ALL_LAB_IDS, MOL_HEAVY_TRACK_IDS, createRouter
- `assets/js/beta/core/search_palette.js` (339L) — exports: initSearchPalette
- `assets/js/beta/core/session_client.js` (242L) — exports: fetchTimed, getEphemeralSessionToken, vaultFetch, syncOfflineAuthorizationWithSw, getAdminStatus (+4)
- `assets/js/beta/core/svg_export.js` (257L) — exports: elSvg, downloadBlob, serializeStandaloneSvg, exportSvgAsFile, exportSvgAsPng (+4)
- `assets/js/beta/core/telemetry.js` (188L) — exports: sanitizeClassCode, isBrowserPrivacySignalOn, isTelemetryOptedOut, setTelemetryOptOut, getClassCode (+4)
- `assets/js/beta/core/theme_boot.js` (48L) — side-effect/script
- `assets/js/beta/core/view_mode_3d.js` (366L) — exports: VIEW_MODE_STORAGE_KEY, VIEW_MODE_EVENT, normalizeViewMode, is2dVisible, is3dVisible (+10)
- `assets/js/beta/dna_glyphs.js` (359L) — exports: GROOVE_OFFSET, BASE_COLORS, buildContouredBasePath, buildLocalBasePath, baseInk (+7)
- `assets/js/beta/dogma_engine.js` (675L) — exports: RIBO_MODELS, getReleaseFactorFor, analyzeWobblePair, buildRibosomePopoverInfo, getCheckpointsForLayer (+9)
- `assets/js/beta/genomics_nextgen_engines.js` (420L) — exports: scoreSpliceSite5, scoreSpliceSite3, analyzeSequenceSplicing, designPrimeEditingPegRna, predictMmejDeletions (+1)
- `assets/js/beta/guides_data.js` (623L) — exports: APP_COMPLETE_GUIDE, TOUR_TRACK_CATALOG, ULTRA_TRACK_CATALOG, MODULE_MINI_GUIDES, MODULE_MINI_GUIDES_MAP
- `assets/js/beta/guides_hub.js` (445L) — exports: initGuidesHub
- `assets/js/beta/icons.js` (128L) — exports: hydrateIconEl, hydrateIcons, initLocalIcons
- `assets/js/beta/labs_extra.js` (377L) — exports: PEDIGREE_PATTERNS, computeBayesianCarrierRisk, renderPedigreeSvg, KARYOTYPE_CONDITIONS, DENVER_GROUPS (+2)
- `assets/js/beta/labs.js` (571L) — exports: findPamTargets, simulateCrisprRepair, checkHdrPamPreservation, computePunnett, computeDihybrid (+10)
- `assets/js/beta/linked_lens_bus.js` (154L) — exports: getActiveLensCodon, emitLensFocus, clearLensFocus, captureCodonRects, runFrameshiftFlip (+1)
- `assets/js/beta/motion_springs.js` (170L) — exports: SPRING_PRESETS, createSpring, createStudioClock, flipChildren
- `assets/js/beta/nextgen_synbio_studio.js` (482L) — exports: mountSynbioSubtab, mountRnaFoldingWidget, mountSplicingPwmSection, mountEvolutionMsaSection
- `assets/js/beta/pdb_ramachandran_engine.js` (573L) — exports: parsePdbOrCif, computeRamachandranAngles, projectBackbone3d, renderPdbBackboneSvg
- `assets/js/beta/qrcode_svg.js` (341L) — exports: renderQrCodeSvg, encodeQrMatrix
- `assets/js/beta/quiz_bank_static_clinical.js` (647L) — exports: STATIC_QUIZ_BANK_CLINICAL
- `assets/js/beta/quiz_bank_static_core.js` (724L) — exports: STATIC_QUIZ_BANK_CORE
- `assets/js/beta/quiz_bank.js` (438L) — exports: STATIC_QUIZ_BANK, getQuizHint, buildDynamicQuizItem, buildVisualRendererFromSpec
- `assets/js/beta/research_engines_bio.js` (684L) — exports: safeNumInput, designPrimerPair, HBB_DIAGNOSTIC_RFLP, HBB_PARALOG_LOCI, GEL_ENZYMES (+8)
- `assets/js/beta/research_engines.js` (739L) — exports: computeLodScore, analyzeThreePointEightClasses, simulateBulmerEffect, ACMG_CRITERIA, classifyAcmg2015 (+20)
- `assets/js/beta/research_studio.js` (826L) — exports: initResearchStudio, renderAgaroseGelSvg, computeSangerPhred, renderSangerSvg, renderQpcrMeltSvg (+2)
- `assets/js/beta/settings_modal.js` (692L) — exports: initSettingsModal, SETTINGS_DEFAULTS, applyFontScale, getAppSettings, isReducedMotionPreferred (+2)
- `assets/js/beta/store.js` (272L) — exports: addRecord, listRecords, deleteRecord, getPref, setPref (+8)
- `assets/js/beta/studio_transport.js` (145L) — exports: SPEED_PRESETS, clampSpeedMult, createStudioTransport
- `assets/js/beta/svg_3d_defs.js` (596L) — exports: build3dDefs, wrap3dDefs, classSphereFill, catmullRomPath, emit3dSphere (+6)
- `assets/js/beta/svg_scene_pool.js` (224L) — exports: createMemoCache, createSvgScenePool
- `assets/js/beta/synbio_phylo_engines.js` (739L) — exports: CODON_WEIGHT_TABLES, computeCodonAdaptationIndex, optimizeCodonUsage, GOLDEN_GATE_PRESETS, PHYLO_PRESETS (+6)
- `assets/js/beta/tour_engine.js` (813L) — exports: TOUR_STEP_BUILDERS, createTourEngine
- `assets/js/beta/visuals_labs.js` (867L) — exports: renderChromosomeSvg, renderKaryotypePreviewPairs, renderMeiosisSvg, renderCrisprMap, renderPhenotypeBars (+3)
- `assets/js/beta/visuals_mol.js` (18L) — exports: AA_DETAILS, anticodonFor, classColorForType, renderCompositionChart, openAaDialog (+3)

## Bioinformatica (3)
- `assets/js/beta/bio_worker.js` (11L) — side-effect/script
- `assets/js/beta/bio.js` (602L) — exports: fetchDiseases, analyzeDna, generateRandomCodingDna, alignNeedlemanWunsch, formatHgvsVariant (+18)
- `assets/js/shared/bioinformatics.js` (408L) — exports: CODON_TABLE, MITO_VERT_OVERRIDES, GENETIC_CODES, getCodonTable, DISEASE_CATALOG (+10)

## Estudios 2D (17)
- `assets/js/beta/advanced_genomics_renderers.js` (818L) — exports: renderOperonsSvg, renderRepairSvg, renderEpigeneticsSvg, renderNmdSvg, renderPgxSvg (+2)
- `assets/js/beta/dogma_central_renderer.js` (1055L) — exports: buildDogmaSceneLayers
- `assets/js/beta/dogma_central_studio.js` (1026L) — exports: initDogmaCentralStudio
- `assets/js/beta/nextgen_synbio_svg_renderers.js` (498L) — exports: renderRnaFoldingSvg, renderCaiProfileSvg, renderGoldenGatePlasmidSvg, renderSplicingTrackSvg, renderEvolutionMsaSvg
- `assets/js/beta/protein_structure_engine.js` (381L) — exports: CHOU_FASMAN, normalizeResidues, PROTEIN_STRUCTURE_PRESETS, predictSecondaryStructure, analyzeTertiaryForces (+1)
- `assets/js/beta/protein_structure_renderer.js` (795L) — exports: classColor, chemInk, upperKeepGreek, createProteinStructureRenderer, smoothstep
- `assets/js/beta/protein_structure_studio.js` (1022L) — exports: initProteinStructureController
- `assets/js/beta/replication_engine.js` (278L) — exports: COMP_DNA, BASE_COLORS, computeReplicationStepLimits, sampleRibbonAt, findMismatchBase (+4)
- `assets/js/beta/replication_primitives.js` (288L) — exports: REPL_ORG_MODELS, computeStrandAngle, drawPairCapsules, renderCalloutLane, drawSubstrateArrive (+2)
- `assets/js/beta/replication_renderer.js` (1083L) — exports: createReplicationSceneRenderer, REPL_ORG_MODELS
- `assets/js/beta/replication_studio.js` (959L) — exports: initReplicationController, computeReplicationStepLimits
- `assets/js/beta/research_svg_renderers.js` (1158L) — exports: renderQpcrStandardCurveSvg, renderAgaroseGelSvg, computeSangerPhred, renderSangerSvg, renderQpcrMeltSvg (+5)
- `assets/js/beta/ribosome_aa_meta.js` (241L) — exports: AA_DETAILS, CLASS_META, COMP_RNA, COMP_DNA, anticodonFor (+5)
- `assets/js/beta/ribosome_renderer.js` (654L) — exports: createRibosomeSceneRenderer
- `assets/js/beta/ribosome_studio.js` (1102L) — exports: initRibosomeController, AA_DETAILS, anticodonFor, classColorForType, renderCompositionChart (+1)
- `assets/js/beta/transcription_renderer.js` (659L) — exports: createTranscriptionRenderer
- `assets/js/beta/transcription_studio.js` (838L) — exports: initTranscriptionController

## Cenas & Engine 3D (26)
- `assets/js/beta/three/atlas_3d_bridge.js` (246L) — exports: disposeAtlas3d, updateAtlas3dIfActive, setAtlas3dMode, toggleAtlas3dStage
- `assets/js/beta/three/mol_annotations_3d.js` (511L) — exports: createAnnotationsLayer
- `assets/js/beta/three/mol_choreo_3d.js` (726L) — exports: clamp, easeInOutCubic, remap, applyActorPresence, updateCurveTubeGeometry (+8)
- `assets/js/beta/three/mol_dogma_actors_3d.js` (304L) — exports: BDNA_CONST, computeDnaHalfSpan, computeDnaOverviewRadius, sampleContinuousStrandPoint, updateSingleStrandBases (+5)
- `assets/js/beta/three/mol_export_3d.js` (218L) — exports: exportStageCanvasPng
- `assets/js/beta/three/mol_geom_pool_3d.js` (110L) — exports: getMolGeomPool
- `assets/js/beta/three/mol_materials_3d.js` (476L) — exports: readDetailLevel3d, readThemePalette3d, createStudioEnvMap, createContactAoMaterial, createMolMaterialBank (+2)
- `assets/js/beta/three/mol_primitives_3d.js` (712L) — exports: buildBishopRibbonGeometry, updateBishopRibbonInPlace, weldAndComputeSmoothNormals, buildOrganicSurfaceGeometry, buildDashedBondsInstanced (+4)
- `assets/js/beta/three/mol_stage_3d.js` (1193L) — exports: ensureLazy3dCss, ensureStage3dShell, createMolStage3d, createToggleable3dController, THREE (+2)
- `assets/js/beta/three/scene_aminoacid_3d.js` (599L) — exports: computeAminoAcidNetCharge, getAminoAcid3dTopologyKey, updateAminoAcid3dState, buildAminoAcid3dScene, updateAminoAcid3dFrame
- `assets/js/beta/three/scene_bdna_canon_3d.js` (190L) — exports: getBdnaCanon3dTopologyKey, updateBdnaCanon3dState, buildBdnaCanon3dScene, updateBdnaCanon3dFrame
- `assets/js/beta/three/scene_chromatin_3d.js` (494L) — exports: getChromatin3dTopologyKey, buildChromatin3dScene, updateChromatin3dState, updateChromatin3dFrame
- `assets/js/beta/three/scene_chromosome_3d.js` (606L) — exports: getChromosome3dTopologyKey, updateChromosome3dState, buildChromosome3dScene, updateChromosome3dFrame
- `assets/js/beta/three/scene_crispr_3d.js` (509L) — exports: getCrispr3dTopologyKey, updateCrispr3dState, buildCrispr3dScene, updateCrispr3dFrame
- `assets/js/beta/three/scene_dna_helix_3d.js` (796L) — exports: getReplication3dTopologyKey, buildReplication3dScene, updateReplication3dState, updateReplication3dFrame
- `assets/js/beta/three/scene_dna_repair_3d.js` (314L) — exports: getDnaRepair3dTopologyKey, updateDnaRepair3dState, buildDnaRepair3dScene, updateDnaRepair3dFrame
- `assets/js/beta/three/scene_dogma_3d.js` (963L) — exports: getDogma3dCameraTarget, getDogma3dTopologyKey, buildDogma3dScene, updateDogma3dState, updateDogma3dFrame
- `assets/js/beta/three/scene_operon_3d.js` (488L) — exports: getOperon3dTopologyKey, updateOperon3dState, buildOperon3dScene, updateOperon3dFrame
- `assets/js/beta/three/scene_pathology_3d.js` (438L) — exports: getPathology3dTopologyKey, updatePathology3dState, buildPathology3dScene, updatePathology3dFrame
- `assets/js/beta/three/scene_pdb_3d.js` (544L) — exports: getPdb3dTopologyKey, buildPdb3dScene, updatePdb3dState, highlightPdbResidue
- `assets/js/beta/three/scene_plasmid_3d.js` (333L) — exports: getPlasmid3dTopologyKey, updatePlasmid3dState, buildPlasmid3dScene, updatePlasmid3dFrame
- `assets/js/beta/three/scene_protein_3d.js` (987L) — exports: buildProtein3dScene, updateProtein3dState, getProtein3dTopologyKey, updateThermalVibration
- `assets/js/beta/three/scene_ribosome_3d.js` (483L) — exports: getRibosome3dTopologyKey, buildRibosome3dScene, updateRibosome3dState, updateRibosome3dFrame
- `assets/js/beta/three/scene_rna_3d.js` (537L) — exports: getRna3dTopologyKey, buildRna3dScene, updateRna3dState, updateRna3dFrame
- `assets/js/beta/three/scene_transcription_3d.js` (762L) — exports: getTranscription3dTopologyKey, buildTranscription3dScene, updateTranscription3dState, updateTranscription3dFrame
- `assets/js/beta/three/three_bridge.js` (25L) — exports: isWebGLAvailable

## Workbench & Labs (10)
- `assets/js/beta/advanced_genomics_engines.js` (821L) — exports: LAC_GENOTYPES, simulateLacOperon, simulateTrpOperon, DNA_REPAIR_PATHWAYS, evaluateSyntheticLethality (+10)
- `assets/js/beta/advanced_genomics_studio.js` (591L) — exports: initAdvancedGenomicsStudio
- `assets/js/beta/research_lab_extensions.js` (218L) — exports: initResearchLabExtensions
- `assets/js/beta/workbench/basic_labs_controller.js` (22L) — exports: createBasicLabsController
- `assets/js/beta/workbench/lab_crispr_karyo.js` (593L) — exports: createCrisprKaryoLabs
- `assets/js/beta/workbench/lab_mendel_popgen.js` (601L) — exports: createMendelPopgenLabs
- `assets/js/beta/workbench/missions_engine.js` (300L) — exports: MISSION_CATALOG, MISSION_TITLES, MISSION_TOTAL, notifyMissionDone, getMissionsForLab (+2)
- `assets/js/beta/workbench/molecular_controller.js` (1127L) — exports: enforceUppercaseInput, initMolecularWorkbench, MISSION_CATALOG, MISSION_TITLES, MISSION_TOTAL
- `assets/js/beta/workbench/molecular_editor.js` (497L) — exports: recordRecentSequence, renderRecentSequences, bindFastaDropZone, renderSnapshotsList, renderNotebookList (+5)
- `assets/js/beta/workbench/molecular_tracks.js` (614L) — exports: NT_COL_W, NT_BASE_GAP, NT_CODON_GAP, makeBaseShape, getActiveOrfMeta (+13)

## Atlas & Avaliacao (13)
- `assets/js/beta/atlas_extras.js` (557L) — exports: resolveAtlasChapterForQuestion, LEITNER_INTERVALS_MS, advanceLeitnerCard, ATLAS_GLOSSARY, computeNextLeitnerIndex (+4)
- `assets/js/beta/atlas_meta.js` (23L) — exports: ATLAS_CHAPTER_ORDER, ATLAS_CHAPTER_META
- `assets/js/beta/atlas_studio.js` (1128L) — exports: initAtlasStudio
- `assets/js/beta/evaluation_studio.js` (970L) — exports: generateDocenteList, formatDocenteListMarkdown, initEvaluationStudio, resolveAtlasChapterForQuestion
- `assets/js/beta/pedagogy_enem.js` (340L) — exports: initEnemMockExam
- `assets/js/beta/pedagogy_engines.js` (816L) — exports: escapeGiftText, formatMoodleGift, formatGoogleFormsCsv, BNCC_SKILL_DESCRIPTIONS, BNCC_LESSON_PLANS (+8)
- `assets/js/beta/pedagogy_studio.js` (802L) — exports: initPedagogyHub, bindTtsButton
- `assets/js/beta/pedagogy_visuals.js` (359L) — exports: inferVisualSpecForQuestion, renderEnemMicroVisual, renderProgressInsightsSvg, buildCaseEvidenceSvg, renderMasteryRadarSvg
- `assets/js/beta/visuals_atlas_clinical.js` (621L) — exports: renderAtlasRegulationSvg, renderAtlasClinicalSvg
- `assets/js/beta/visuals_atlas_cytogen.js` (415L) — exports: renderAtlasCytogenSvg, renderAtlasPedigreeSvg
- `assets/js/beta/visuals_atlas_dogma.js` (1052L) — exports: renderCodonWheel, renderCentralDogmaVisual
- `assets/js/beta/visuals_atlas_genetics.js` (785L) — exports: SVG_NS, getAtlasLayer, appendMarkupGroup, renderAtlasCrisprSvg, renderAtlasMendelSvg (+6)
- `assets/js/beta/visuals_atlas.js` (741L) — exports: renderDiseaseSvg, renderChargaffVisual, renderPurinePyrimidineSvg, renderSplicingDiagram, renderCodonWheel (+8)

## Servidor & API (13)
- `server.js` (786L) — exports: createApp, startServer
- `src/admin/admin.js` (465L) — side-effect/script
- `src/api/bioinformatics.js` (6L) — side-effect/script
- `src/api/content_vault.js` (464L) — exports: normalizeVaultLang, loadVaultLocale, clearVaultLocaleCache, wasQuestionDealtToSession, issueQuizReviewToken (+10)
- `src/server/admin_auth.js` (407L) — exports: hashAdminPassword, verifyAdminPassword, verifyAdminPasswordAsync, parseCookies, createAdminAuthController
- `src/server/analyze_pool.js` (127L) — exports: createAnalyzePool
- `src/server/analyze_worker.js` (20L) — side-effect/script
- `src/server/cluster.js` (51L) — side-effect/script
- `src/server/env.js` (226L) — exports: parseDotEnv, loadDotEnvFile, loadEnvConfig, getRedactedEnvSummary, env
- `src/server/security.js` (501L) — exports: BETA_CSP, CLASSIC_CSP, isBlockedProbePath, isRequestHttps, getClientIp (+6)
- `src/server/session.js` (166L) — exports: BOOT_COOKIE_NAME, computeUaHash, extractIpPrefix, issueBootCookieValue, verifyBootCookieValue (+3)
- `src/telemetry/forwarder.js` (79L) — exports: createTelemetryForwarder
- `src/telemetry/store.js` (685L) — exports: ALLOWED_EVENT_TYPES, sanitizeClassCode, classifyDevice, utcDayFromMs, computeDailyVisitorHash (+5)

## CSS Beta (17)
- `assets/style/beta/atlas_eval.css` (698L) — @layer components
- `assets/style/beta/base.css` (429L) — base/tokens
- `assets/style/beta/dialogs.css` (702L) — base/tokens
- `assets/style/beta/eval_pedagogy.css` (624L) — @layer components
- `assets/style/beta/guides.css` (624L) — @layer components
- `assets/style/beta/labs_research.css` (491L) — @layer components
- `assets/style/beta/labs.css` (563L) — @layer components
- `assets/style/beta/layout.css` (770L) — base/tokens
- `assets/style/beta/responsive.css` (701L) — base/tokens
- `assets/style/beta/studios_core.css` (723L) — @layer components
- `assets/style/beta/studios.css` (745L) — @layer components
- `assets/style/beta/three_view_mode.css` (392L) — @layer components
- `assets/style/beta/tokens.css` (1294L) — base/tokens
- `assets/style/beta/topbar.css` (747L) — base/tokens
- `assets/style/beta/utilities.css` (163L) — base/tokens
- `assets/style/beta/workbench_tracks.css` (672L) — base/tokens
- `assets/style/beta/workbench.css` (767L) — base/tokens

## Scripts & QA (22)
- `scripts/affected_tests.mjs` (82L) — side-effect/script
- `scripts/build_prod.mjs` (657L) — exports: minifyHtmlSafe, buildProd
- `scripts/build_vendor_three.mjs` (109L) — exports: MAX_VENDOR_THREE_BYTES, buildVendorThree, ACESFilmicToneMapping, AmbientLight, BackSide (+43)
- `scripts/deploy_check.mjs` (95L) — side-effect/script
- `scripts/gen_code_index.mjs` (144L) — side-effect/script
- `scripts/gen_dom_ids_map.mjs` (108L) — side-effect/script
- `scripts/hash_admin_password.mjs` (39L) — side-effect/script
- `scripts/hooks/pre_tool_guard.mjs` (112L) — side-effect/script
- `scripts/hooks/session_start.mjs` (118L) — side-effect/script
- `scripts/hooks/stop_log_reminder.mjs` (88L) — side-effect/script
- `scripts/i18n_audit.mjs` (138L) — side-effect/script
- `scripts/i18n_dom_audit.mjs` (244L) — side-effect/script
- `scripts/i18n_extract.mjs` (372L) — side-effect/script
- `scripts/install_git_hooks.mjs` (37L) — side-effect/script
- `scripts/lib/context_utils.mjs` (92L) — exports: detectSwVersion, countLines, parseProjectStateVersion, parseIndexTopVersion, pruneEvidence
- `scripts/lint_and_check.mjs` (364L) — side-effect/script
- `scripts/load_test.mjs` (174L) — exports: runLoadTest
- `scripts/log_release.mjs` (157L) — side-effect/script
- `scripts/playwright_evidence_reporter.mjs` (119L) — exports: PlaywrightEvidenceReporter
- `scripts/prune_evidence.mjs` (13L) — side-effect/script
- `scripts/qa_visual_animations.mjs` (947L) — side-effect/script
- `scripts/run_unit_group.mjs` (54L) — exports: GROUP_PATTERNS, resolveGroupFiles
