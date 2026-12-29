const STORAGE_KEY = 'sentinelFieldGuide';
const PROGRESS_TABLE = 'field_guide_progress';
const fallbackTheme = 'light';
let lessons = [];
let diagramData = {};
let projectModules = [];
let noteIndex = { notes: [] };
let sceneController = null;
let activeDrive = null;
let activeViewpoint = null;
let syncClient = null;
let syncUser = null;
let accountProgress = null;
let accountProgressSyncedFor = null;
let cloudWriteQueue = Promise.resolve();
let cloudWritesPending = 0;
let lastSyncedUserId = null;
let svgSequence = 0;

const $ = (selector, root = document) => root.querySelector(selector);
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

function uiIcon(name) {
  const paths = {
    check: '<path d="m3.5 8.2 3 2.9 6-6.2"/>',
    external: '<path d="M9 3h4v4M13 3 7.5 8.5"/><path d="M11 9v4.5H3.5v-9H8"/>',
    menu: '<path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/>',
    moon: '<path d="M12.6 10A5.5 5.5 0 0 1 6 3.4 5.5 5.5 0 1 0 12.6 10Z"/>',
    plus: '<path d="M8 3v10M3 8h10"/>',
    right: '<path d="M3 8h9M8 4l4 4-4 4"/>'
  };
  if (!paths[name]) return '';
  return '<svg class="ui-icon ui-icon-' + name + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' + paths[name] + '</svg>';
}

function readState() {
  try {
    const state = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const checks = state.checks && typeof state.checks === 'object' && !Array.isArray(state.checks)
      ? Object.fromEntries(Object.entries(state.checks).filter(([, value]) => typeof value === 'boolean'))
      : {};
    const checkTimestamps = state.checkTimestamps && typeof state.checkTimestamps === 'object' && !Array.isArray(state.checkTimestamps)
      ? Object.fromEntries(Object.entries(state.checkTimestamps).filter(([, value]) => Number.isFinite(value)).map(([key, value]) => [key, Number(value)]))
      : {};
    if ((state.progressVersion || 0) < 2 && Array.isArray(state.done)) {
      state.done.filter((index) => Number.isInteger(index) && index >= 0 && (!lessons.length || index < lessons.length))
        .forEach((index) => {
          const id = 'c' + index + '-quiz';
          checks[id] = true;
          checkTimestamps[id] = 0;
        });
      state.checks = checks;
      state.checkTimestamps = checkTimestamps;
      state.progressVersion = 2;
      delete state.done;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* Storage may be disabled. */ }
    }
    const linkedProgress = syncUser && accountProgress?.userId === syncUser.id
      ? accountProgress
      : null;
    return {
      checks: linkedProgress?.checks || checks,
      checkTimestamps: linkedProgress?.checkTimestamps || checkTimestamps,
      cloudOwner: linkedProgress?.userId || (typeof state.cloudOwner === 'string' ? state.cloudOwner : ''),
      last: Number.isInteger(state.last) ? state.last : 0,
      theme: state.theme === 'dark' ? 'dark' : fallbackTheme,
      sidebarHidden: state.sidebarHidden === true
    };
  } catch {
    return { checks: {}, checkTimestamps: {}, cloudOwner: '', last: 0, theme: fallbackTheme, sidebarHidden: false };
  }
}

function saveState(update) {
  const state = { ...readState(), ...update, progressVersion: 2 };
  const hasAccountProgress = syncUser && accountProgress?.userId === syncUser.id;
  const storedState = { ...state };
  if (hasAccountProgress) {
    accountProgress = {
      userId: syncUser.id,
      checks: state.checks || {},
      checkTimestamps: state.checkTimestamps || {}
    };
    if (accountProgressSyncedFor === syncUser.id) {
      delete storedState.checks;
      delete storedState.checkTimestamps;
      delete storedState.cloudOwner;
    }
  }
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(storedState)); } catch { /* Storage may be disabled. */ }
  return state;
}

function clearLocalProgress() {
  try {
    const state = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    delete state.checks;
    delete state.checkTimestamps;
    delete state.cloudOwner;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* Storage may be unavailable. */ }
}

function leaveCloudAccount() {
  const savedProgress = syncUser && accountProgress?.userId === syncUser.id
    ? accountProgress
    : null;
  const previousUserId = syncUser?.id || '';
  syncUser = null;
  accountProgress = null;
  accountProgressSyncedFor = null;
  lastSyncedUserId = null;
  if (savedProgress) {
    saveState({
      checks: savedProgress.checks,
      checkTimestamps: savedProgress.checkTimestamps,
      cloudOwner: previousUserId
    });
  }
}

function progressInput(id, label, disabled = false) {
  return '<input type="checkbox" class="progress-check" data-progress-id="' + escapeHTML(id) +
    '" aria-label="' + escapeHTML(label) + '"' + (disabled ? ' disabled' : '') + ' />';
}

function progressTask(id, label, options = {}) {
  return '<label class="progress-task' + (options.className ? ' ' + escapeHTML(options.className) : '') + '">' +
    progressInput(id, label, options.disabled === true) + '<span>' + escapeHTML(label) + '</span></label>';
}

function trackedLink(id, label, url, extraClass = '') {
  return '<span class="tracked-link ' + escapeHTML(extraClass) + '">' + progressInput(id, 'Mark “' + label + '” complete') +
    '<a class="resource" href="' + escapeHTML(url) + '" target="_blank" rel="noopener noreferrer">' +
    escapeHTML(label) + ' ' + uiIcon('external') + '</a></span>';
}

function linkMarkup(resources, chapterIndex) {
  return resources.map(([label, url], resourceIndex) =>
    trackedLink('c' + chapterIndex + '-further-' + resourceIndex, label, url)
  ).join('');
}

// passGroup 'earlier' or 'second' splits one exercise's notes between its two boxes.
function exerciseNoteSlot(exerciseId, passGroup) {
  return exerciseId
    ? '<div class="exercise-note-slot" data-exercise-id="' + escapeHTML(exerciseId) + '"' +
      (passGroup ? ' data-pass-group="' + passGroup + '"' : '') + '></div>'
    : '';
}

function preparationStepMarkup(item, chapterIndex, itemIndex) {
  const firstPassQuestions = (item.firstPassQuestions || []).map((question) =>
    '<li>' + escapeHTML(question) + '</li>'
  ).join('');
  const mathTopics = (item.mathTopics || []).map((topic, topicIndex) => {
    const resources = (topic.resources || []).map((resource, resourceIndex) =>
      '<li class="tracked-resource">' + progressInput('c' + chapterIndex + '-s' + itemIndex + '-math-' + topicIndex + '-r' + resourceIndex,
      'Mark “' + resource.label + '” complete') + '<div><a href="' + escapeHTML(resource.url) + '" target="_blank" rel="noopener noreferrer">' +
      escapeHTML(resource.label) + ' ' + uiIcon('external') + '</a>' +
      '<p>' + escapeHTML(resource.purpose) + '</p></div></li>'
    ).join('');
    return '<article class="math-topic"><h5>' + escapeHTML(topic.name) + '</h5><p>' +
      escapeHTML(topic.description) + '</p>' + progressTask('c' + chapterIndex + '-s' + itemIndex + '-math-' + topicIndex,
      'I understand ' + topic.name) + (resources ? '<ul>' + resources + '</ul>' : '') + '</article>';
  }).join('');
  const learningResources = (item.learningResources || []).map((resource, resourceIndex) =>
    '<li class="tracked-learning">' + progressInput('c' + chapterIndex + '-s' + itemIndex + '-learn-' + resourceIndex,
    'Mark “' + resource.label + '” complete') + '<span class="resource-kind">' + escapeHTML(resource.kind) + '</span><div><a href="' +
    escapeHTML(resource.url) + '" target="_blank" rel="noopener noreferrer">' +
    escapeHTML(resource.label) + ' ' + uiIcon('external') + '</a><p>' +
    escapeHTML(resource.purpose) + '</p></div>' + exerciseNoteSlot(resource.exerciseId) + '</li>'
  ).join('');
  const implementationReferences = (item.implementationReferences || []).map(([label, url], referenceIndex) =>
    trackedLink('c' + chapterIndex + '-s' + itemIndex + '-impl-' + referenceIndex, label, url)
  ).join('');
  const implementationNote = item.implementationNote
    ? '<p class="implementation-note">' + escapeHTML(item.implementationNote) + '</p>'
    : '';
  const miniProject = item.miniProject
    ? '<article class="course-mini-project"><span class="prep-detail-title">Mini-project · apply the lesson</span>' +
      '<p class="mini-project-guidance">Use the linked ROS2Lab lessons as prerequisites, then apply or extend them in a small practice package. Keep the evidence for comparison with the Sentinel-R milestone.</p>' +
      '<h4>' + escapeHTML(item.miniProject.title) + '</h4>' +
      '<p><strong>Build:</strong> ' + escapeHTML(item.miniProject.build) + '</p>' +
      '<p><strong>Evidence:</strong> ' + escapeHTML(item.miniProject.evidence) + '</p>' +
      exerciseNoteSlot(item.miniProject.exerciseId) +
      progressTask('c' + chapterIndex + '-s' + itemIndex + '-mini',
      'I completed the mini-project “' + item.miniProject.title + '” and saved its evidence') + '</article>'
    : '';
  const workedCheck = item.workedCheck?.length
    ? '<details class="worked-check"><summary>Reveal a worked check after trying it</summary><ol>' +
      item.workedCheck.map((line) => '<li>' + escapeHTML(line) + '</li>').join('') + '</ol></details>'
    : '';
  const course = item.courseUrl
    ? '<a href="' + escapeHTML(item.courseUrl) + '" target="_blank" rel="noopener noreferrer">' +
      escapeHTML(item.course) + ' ' + uiIcon('external') + '</a>'
    : '<strong>' + escapeHTML(item.course) + '</strong>';

  return '<li class="prep-step"><div class="prep-step-head"><span class="prep-number">' +
    String(itemIndex + 1).padStart(2, '0') + '</span><strong>' + escapeHTML(item.topic) + '</strong></div>' +
    '<div class="prep-step-body">' +
    '<aside class="prep-exercise first-pass"><span class="prep-detail-title">First pass · sketch before studying</span><p>' +
    escapeHTML(item.firstPass) + '</p><p class="exercise-guidance">If you get stuck, use these questions to explore different angles. They are prompts, not expected answers.</p><ul class="first-pass-questions">' +
    firstPassQuestions + '</ul><p class="exercise-guidance">Mark your guesses and unknowns, then note questions to investigate in the study material below.</p>' +
    progressTask('c' + chapterIndex + '-s' + itemIndex + '-first', 'I made a rough first pass and noted my questions') +
    exerciseNoteSlot(item.firstPassExerciseId, 'earlier') + '</aside>' +
    '<section class="prep-detail"><span class="prep-detail-title">Why learn this now?</span><p>' +
    escapeHTML(item.why) + '</p></section>' +
    '<section class="prep-detail"><span class="prep-detail-title">Build the concept first</span><p>' +
    escapeHTML(item.concept) + '</p></section>' +
    '<section class="prep-detail math-detail"><span class="prep-detail-title">Math to understand</span>' +
    '<div class="math-topic-list">' + mathTopics + '</div></section>' +
    (learningResources ? '<section class="prep-detail"><span class="prep-detail-title">Study resources and existing exercises</span>' +
      '<ul class="prep-learning-resources">' + learningResources + '</ul></section>' : '') +
    '<section class="prep-detail course-detail"><span class="prep-detail-title">Then connect it to ROS 2</span>' +
    '<p class="prep-course-line">ROS2Lab lesson or assignment: ' + course + '</p>' +
    progressTask('c' + chapterIndex + '-s' + itemIndex + '-course', 'I completed the linked ROS2Lab course lessons') +
    '<p class="prep-course-coverage"><strong>What the course covers:</strong> ' +
    escapeHTML(item.courseCoverage) + '</p>' + miniProject + '</section>' +
    '<section class="prep-project-use"><span class="prep-detail-title">Where it appears in Sentinel-R</span><p>' +
    escapeHTML(item.projectUse) + '</p>' + progressTask('c' + chapterIndex + '-s' + itemIndex + '-understood',
    'I can explain this concept and where it is used in Sentinel-R') + '</section>' +
    '<aside class="prep-exercise refined-pass"><span class="prep-detail-title">Second pass · return after studying</span><p class="exercise-guidance">Redo the exercise below or revise your first sketch. Use the concepts, math, and ROS lesson to resolve your questions; label any assumptions that remain.</p><p>' +
    escapeHTML(item.workByHand) + '</p>' + progressTask('c' + chapterIndex + '-s' + itemIndex + '-hand', 'I revisited and completed this exercise after studying') +
    exerciseNoteSlot(item.firstPassExerciseId, 'second') + '</aside>' + workedCheck +
    (implementationReferences ? '<div class="prep-implementation"><span class="prep-detail-title">Implementation references · use after the model makes sense</span>' +
      implementationNote + '<div class="prep-links">' + implementationReferences + '</div>' +
      exerciseNoteSlot(item.referenceNotes?.exerciseId) + '</div>' : '') +
    '</div></li>';
}

function projectPathMarkup(chapter) {
  const alignments = chapter.projectAlignment || [];
  if (!alignments.length) return '';
  const items = alignments.map((alignment) => {
    const module = projectModules.find((item) => item.number === alignment.module);
    if (!module) return '';
    return '<li><span class="project-path-number">M' + module.number + '</span><div><a href="' +
      escapeHTML(module.url) + '" target="_blank" rel="noopener noreferrer">Milestone ' + module.number +
      ' · ' + escapeHTML(module.title) + ' ' + uiIcon('external') + '</a><p>' +
      escapeHTML(alignment.focus) + '</p></div></li>';
  }).join('');
  return '<section class="chapter-project-path"><span class="prep-detail-title">Sentinel-R development path</span>' +
    '<p class="chapter-project-path-intro">These are the numbered project milestones this chapter prepares you for. Open a milestone for its build tasks and completion evidence.</p>' +
    '<ul>' + items + '</ul></section>';
}

function projectMilestoneBadgeMarkup(chapter) {
  const links = (chapter.projectAlignment || []).map((alignment) => {
    const module = projectModules.find((item) => item.number === alignment.module);
    if (!module) return '';
    return '<a href="' + escapeHTML(module.url) + '" target="_blank" rel="noopener noreferrer" ' +
      'aria-label="Open Sentinel-R Milestone ' + module.number + ': ' + escapeHTML(module.title) + '">M' +
      module.number + '</a>';
  }).join('');
  if (!links) return '';
  return '<span class="chapter-milestone-badge"><span class="chapter-milestone-label">SENTINEL-R MILESTONES</span>' +
    links + '</span>';
}

function chapterMarkup(chapter, index, diagram) {
  const terms = chapter.terms.map(([term, description]) =>
    '<div class="term"><dt>' + escapeHTML(term) + '</dt><dd>' + escapeHTML(description) + '</dd></div>'
  ).join('');
  const equations = (chapter.equations || []).map(([formula, description]) =>
    '<div class="equation"><code>' + escapeHTML(formula) + '</code><span>' + escapeHTML(description) + '</span></div>'
  ).join('');
  const steps = chapter.steps.map((step, stepIndex) => '<li>' + progressTask('c' + index + '-build-' + stepIndex, step) + '</li>').join('');
  const debugChecks = (chapter.debugChecks || []).map((item) => '<li>' + escapeHTML(item) + '</li>').join('');
  const evidence = (chapter.evidence || []).map((item, itemIndex) =>
    '<li>' + progressTask('c' + index + '-evidence-' + itemIndex, item) + '</li>'
  ).join('');
  const preparation = (chapter.preparation?.steps || []).map((item, itemIndex) =>
    preparationStepMarkup(item, index, itemIndex)
  ).join('');
  const extraReadings = (chapter.extraReadings || []).map((reading, readingIndex) =>
    '<article class="extra-reading-item"><div class="extra-reading-labels"><span class="extra-reading-flag">EXTRA · OPTIONAL</span>' +
    '<span class="extra-reading-kind">' + escapeHTML(reading.kind) + '</span></div><h4><a href="' + escapeHTML(reading.url) +
    '" target="_blank" rel="noopener noreferrer">' + escapeHTML(reading.title) + ' ' + uiIcon('external') + '</a></h4>' +
    '<p class="extra-reading-citation">' + escapeHTML(reading.citation) + '</p><p><strong>Why it is here:</strong> ' +
    escapeHTML(reading.why) + '</p><p><strong>What you should take away:</strong> ' + escapeHTML(reading.takeaway) +
    '</p><details class="reading-guide"><summary>A manageable reading route</summary><p>' + escapeHTML(reading.readingGuide) +
    '</p></details>' + progressTask('c' + index + '-extra-' + readingIndex, 'I read this optional extra and can explain its main idea') + '</article>'
  ).join('');
  const extraReadingPanel = extraReadings
    ? '<details class="extra-readings-card"><summary><span>Extra research and theory · optional</span><span class="extra-reading-count">' +
      (chapter.extraReadings.length === 1 ? '1 reading' : chapter.extraReadings.length + ' readings') + ' ' + uiIcon('plus') +
      '</span></summary><div class="extra-readings-body"><p class="extra-readings-note">These deepen the model behind the build. They are optional extensions; the chapter preparation and build checkpoint do not depend on finishing them.</p>' +
      extraReadings + '</div></details>'
    : '';
  const courseResume = chapter.preparation?.resume
    ? '<p class="prep-resume"><strong>After the build checkpoint:</strong> ' + escapeHTML(chapter.preparation.resume) +
      ' <a href="' + escapeHTML(chapter.preparation.resumeUrl) + '" target="_blank" rel="noopener noreferrer">Open course lesson map ' + uiIcon('external') + '</a></p>'
    : '';
  const key = (diagram.key || []).map((item) => '<li>' + escapeHTML(item) + '</li>').join('');
  const controls = diagramControls(diagram, index);
  const fallbackContent = diagram.type === 'robot3d'
    ? '<div class="robot-fallback" aria-hidden="true"><div class="fallback-body"><i></i><b></b></div><span>base</span><span>wheels</span><span>sensors</span></div>'
    : '<div class="diagram-svg" aria-label="' + escapeHTML(diagram.title) + '"></div>';
  const visual = diagram.type === 'robot3d'
    ? '<div class="model-viewer"><canvas aria-label="Rotatable 3D model of the inspection robot"></canvas>' + fallbackContent + '<span class="drag-hint">Drag to rotate model</span></div>'
    : '<div class="diagram-svg"></div>';
  return '<section class="chapter" id="chapter-' + (index + 1) + '" data-index="' + index + '"><details class="chapter-details">' +
    '<summary class="chapter-head"><div class="chapter-index"><div class="chapter-index-row"><span class="chapter-number">CHAPTER ' + escapeHTML(chapter.id) +
    '</span><span class="chapter-complete-icon">' + uiIcon('check') + '</span></div><span class="chapter-tag">' + escapeHTML(chapter.tag) + '</span></div><div><h2>' + escapeHTML(chapter.title) +
    '</h2><p class="chapter-intro">' + escapeHTML(chapter.intro) + '</p>' +
    '<div class="chapter-header-badges">' +
    (extraReadings ? '<span class="chapter-extra-badge">OPTIONAL READINGS · ' + chapter.extraReadings.length + '</span>' : '') +
    projectMilestoneBadgeMarkup(chapter) + '</div></div>' +
    '<span class="chapter-disclosure"><span class="closed-label">Open chapter guide</span><span class="open-label">Close guide</span>' +
    uiIcon('plus') + '</span></summary><div class="chapter-content">' +
    (preparation ? '<article class="lesson-card prep-card"><span class="card-label">THINK · STUDY · REVISIT</span><h3>Sketch first. Learn the model. Refine before building.</h3>' +
    '<p class="prep-intro">For each topic, make a rough first attempt before opening the references. Note what you are unsure about, then work through the concept, math, lecture or video, and ROS 2 lesson. Return to the same exercise and solve it carefully before revealing the optional worked check. Then build the matching Sentinel-R capability.</p>' +
    projectPathMarkup(chapter) + '<ol class="prep-list">' + preparation + '</ol></article>' : '') + extraReadingPanel +
    '<div class="chapter-grid"><figure class="visual-card" data-diagram="' + escapeHTML(chapter.slug) + '">' +
    '<figcaption><span class="card-label">VISUAL EXPLAINER</span><strong>' + escapeHTML(diagram.title) +
    '</strong><p>' + escapeHTML(diagram.caption) + '</p></figcaption>' + visual +
    controls + '<ul class="diagram-key">' + key + '</ul></figure>' +
    '<div class="lesson-stack"><article class="lesson-card"><span class="card-label">THE IDEA</span><h3>What is happening?</h3>' +
    '<p>' + escapeHTML(chapter.what) + '</p>' + (equations ? '<div class="equation-list">' + equations + '</div>' : '') +
    '<div class="why-box"><strong>Why this matters</strong><p>' +
    escapeHTML(chapter.why) + '</p></div></article>' +
    '<article class="lesson-card"><span class="card-label">BUILD CHECKPOINT</span><h3>Try it in Sentinel-R</h3>' +
    '<ol class="step-list">' + steps + '</ol><div class="done-box"><strong>Ready to move on when…</strong><p>' +
    escapeHTML(chapter.done) + '</p>' + progressTask('c' + index + '-checkpoint', 'I completed this chapter checkpoint') + '</div>' +
    (evidence ? '<section class="checkpoint-evidence"><strong>Evidence to save</strong><ul>' + evidence + '</ul></section>' : '') +
    (debugChecks ? '<details class="debug-checks"><summary>First checks when the robot does not behave as expected</summary><ul>' + debugChecks + '</ul></details>' : '') +
    courseResume + '</article>' +
    '<details class="terms-card"><summary>Terminology for this chapter ' + uiIcon('plus') + '</summary><dl>' + terms + '</dl></details>' +
    '<div class="resource-list" aria-label="Further learning">' + linkMarkup(chapter.resources, index) + '</div>' +
    '</div></div>' +
    '<section class="quiz-card" aria-labelledby="quiz-title-' + index + '"><div><span class="card-label">CHECK YOUR UNDERSTANDING</span>' +
    '<h3 id="quiz-title-' + index + '">' + escapeHTML(chapter.quiz.question) + '</h3></div><div class="quiz-options">' +
    chapter.quiz.options.map((option, optionIndex) => '<button type="button" data-answer="' + index + '-' + optionIndex +
    '">' + escapeHTML(option) + '</button>').join('') + '</div><p class="quiz-result" id="quiz-result-' +
    index + '" aria-live="polite"></p><div class="quiz-progress">' +
    progressTask('c' + index + '-quiz', 'Passed this chapter knowledge check', { disabled: true }) +
    '</div></section></div></details></section>';
}

function diagramControls(diagram, index) {
  if (diagram.type === 'drive-sim') {
    return '<div class="diagram-controls drive-controls" data-drive="' + index + '">' +
      slider('Left wheel speed', 'left', -diagram.wheelSpeedLimitRadPerSec, diagram.wheelSpeedLimitRadPerSec, 0.1, diagram.initialLeftRadPerSec, 'rad/s') +
      slider('Right wheel speed', 'right', -diagram.wheelSpeedLimitRadPerSec, diagram.wheelSpeedLimitRadPerSec, 0.1, diagram.initialRightRadPerSec, 'rad/s') +
      '<div class="motion-readout"><span>linear <b data-readout="linear">—</b> m/s</span><span>yaw <b data-readout="yaw">—</b> rad/s</span></div>' +
      '<button class="small-button" type="button" data-toggle-drive aria-pressed="true">Pause</button>' +
      '<button class="small-button" type="button" data-reset-drive>Reset path</button></div>';
  }
  if (diagram.type === 'sensor-chart') {
    return '<div class="diagram-controls">' + slider('Measurement noise', 'noise', 0, 0.8, 0.02, diagram.noiseStdDev, 'σ') + '</div>';
  }
  if (diagram.type === 'occupancy-map') {
    return '<div class="diagram-controls">' + slider('Obstacle inflation', 'inflation', 0, 3, 1, 1, 'cells') + '</div>';
  }
  if (diagram.type === 'camera-project') {
    return '<div class="diagram-controls camera-controls">' +
      slider('Pixel horizontal u', 'pixel-u', 0, diagram.imageWidthPixels, 1, diagram.initialUPixels, 'px') +
      slider('Pixel vertical v', 'pixel-v', 0, diagram.imageHeightPixels, 1, diagram.initialVPixels, 'px') +
      slider('Depth Z', 'depth', 0.4, 4, 0.05, diagram.initialDepthMeters, 'm') +
      '<div class="point-readout" aria-live="polite">Camera point: <b data-point-output>—</b></div></div>';
  }
  if (diagram.type === 'viewpoint-score') {
    return '<div class="diagram-controls view-controls"><span class="control-title">Choose a candidate view</span>' +
      diagram.candidates.map((candidate) => '<button class="view-choice" type="button" aria-pressed="false" data-view-choice="' +
        escapeHTML(candidate.id) + '">View ' + escapeHTML(candidate.id) + '</button>').join('') +
      '<output class="view-readout" aria-live="polite"></output></div>';
  }
  return '';
}

function slider(label, name, min, max, step, value, unit) {
  return '<label class="range-control"><span>' + escapeHTML(label) + '</span>' +
    '<input type="range" data-control="' + escapeHTML(name) + '" min="' + min + '" max="' + max +
    '" step="' + step + '" value="' + value + '" aria-label="' + escapeHTML(label) + '" />' +
    '<output data-output="' + escapeHTML(name) + '">' + value + ' ' + escapeHTML(unit) + '</output></label>';
}

function svgShell(content, label) {
  const id = ++svgSequence;
  const localContent = content
    .replaceAll('url(#arrow)', 'url(#arrow-' + id + ')')
    .replaceAll('url(#fineGrid)', 'url(#fineGrid-' + id + ')');
  return '<svg viewBox="0 0 760 360" role="img" aria-label="' + escapeHTML(label) +
    '" xmlns="http://www.w3.org/2000/svg"><defs><marker id="arrow-' + id + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#e8794a"/></marker><pattern id="fineGrid-' + id + '" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#e8ece4" stroke-width="1"/></pattern></defs>' + localContent + '</svg>';
}

function renderDiagram(slug, data, ...args) {
  const host = $('.chapter[data-index="' + lessons.findIndex((lesson) => lesson.slug === slug) + '"] .diagram-svg');
  if (!host || !data) return;
  const renderers = {
    graph: graphSVG, frames: framesSVG, 'drive-sim': driveSVG,
    'sensor-chart': sensorSVG, 'occupancy-map': mapSVG,
    'camera-project': cameraSVG, 'viewpoint-score': viewpointSVG, metrics: metricsSVG
  };
  const render = renderers[data.type];
  if (render) host.innerHTML = render(data, ...args);
}

function graphSVG(data) {
  const xStart = 28, boxW = 124, gap = 25, y = 135, boxH = 74;
  const nodes = data.nodes;
  const edges = nodes.slice(0, -1).map((node, i) => {
    const x1 = xStart + (boxW + gap) * i + boxW;
    const x2 = xStart + (boxW + gap) * (i + 1) - 6;
    return '<path d="M' + x1 + ' ' + (y + boxH / 2) + 'H' + x2 + '" class="edge" marker-end="url(#arrow)"/>' +
      '<text x="' + ((x1 + x2) / 2) + '" y="' + (y - 15) + '" text-anchor="middle" class="edge-label">' +
      escapeHTML(data.edges[i].label) + '</text>';
  }).join('');
  const boxes = nodes.map((node, i) => {
    const x = xStart + (boxW + gap) * i;
    return '<g><rect x="' + x + '" y="' + y + '" width="' + boxW + '" height="' + boxH +
      '" rx="9" class="node ' + escapeHTML(node.kind) + '"/><text x="' + (x + boxW / 2) + '" y="' +
      (y + 32) + '" text-anchor="middle" class="node-title">' + escapeHTML(node.label) +
      '</text><text x="' + (x + boxW / 2) + '" y="' + (y + 54) + '" text-anchor="middle" class="node-kind">' +
      escapeHTML(node.kind === 'device' ? 'hardware interface' : 'ROS 2 node') + '</text></g>';
  }).join('');
  return svgShell('<rect width="760" height="360" fill="url(#fineGrid)"/><text x="28" y="62" class="svg-kicker">DATA AND CONTROL MOVE BETWEEN SMALL RESPONSIBILITIES</text>' + edges + boxes +
    '<text x="28" y="285" class="svg-note">Topics carry data streams · the navigation goal is a long-running action</text>', data.title);
}

function framesSVG(data) {
  const labels = data.chain;
  const x0 = 18, boxW = 125, gap = 24, boxY = 100;
  const boxes = labels.map((label, i) => {
    const x = x0 + i * (boxW + gap);
    return '<g><rect class="frame-box frame-' + i + '" x="' + x + '" y="' + boxY + '" width="' + boxW + '" height="62" rx="8"/>' +
      '<text class="node-title" text-anchor="middle" x="' + (x + boxW / 2) + '" y="' + (boxY + 36) + '">' +
      escapeHTML(label) + '</text>' + (i < labels.length - 1 ? '<path class="edge" d="M' + (x + boxW + 3) +
      ' ' + (boxY + 31) + 'h' + (gap - 8) + '" marker-end="url(#arrow)"/>' : '') + '</g>';
  }).join('');
  const axis = data.axes.map((a, i) => '<g transform="translate(' + (260 + i * 100) + ' 250)">' +
    '<path d="M0 0' + (i === 0 ? 'h58' : i === 1 ? 'l-37 -37' : 'v-55') +
    '" stroke="' + a.color + '" stroke-width="4"/><circle cx="' + (i === 0 ? 58 : i === 1 ? -37 : 0) +
    '" cy="' + (i === 1 ? -37 : i === 2 ? -55 : 0) + '" r="5" fill="' + a.color +
    '"/><text class="axis-label" x="8" y="28">' +
    escapeHTML(a.axis + ' ' + a.direction) + '</text></g>').join('');
  return svgShell('<rect width="760" height="360" fill="url(#fineGrid)"/><text x="20" y="48" class="svg-kicker">TRANSFORMS CONNECT EACH PARENT TO ITS CHILD</text>' +
    boxes + '<text x="20" y="215" class="svg-kicker">BODY FRAME CONVENTION</text>' + axis +
    '<text x="20" y="326" class="svg-note">Camera optical axes differ: x right · y down · z forward</text>', data.title);
}

function driveSVG(data, state = { x: 0, y: 0, theta: 0, trail: [] }) {
  const scale = 46, originX = 350, originY = 180;
  const points = state.trail.map((p) => (originX + p.x * scale).toFixed(1) + ',' + (originY - p.y * scale).toFixed(1)).join(' ');
  const x = originX + state.x * scale, y = originY - state.y * scale;
  const theta = -state.theta * 180 / Math.PI;
  let grid = '';
  for (let gx = 0; gx <= 760; gx += 46) grid += '<path d="M' + gx + ' 0v360" class="grid-line"/>';
  for (let gy = 0; gy <= 360; gy += 46) grid += '<path d="M0 ' + gy + 'h760" class="grid-line"/>';
  const robot = '<g transform="translate(' + x + ' ' + y + ') rotate(' + theta + ')"><rect x="-25" y="-18" width="50" height="36" rx="9" class="robot-shape"/><path d="M7 -10 20 0 7 10z" class="robot-nose"/><rect x="-13" y="-22" width="26" height="6" rx="3" class="wheel-shape"/><rect x="-13" y="16" width="26" height="6" rx="3" class="wheel-shape"/></g>';
  return svgShell('<rect width="760" height="360" fill="#fbfcf8"/>' + grid +
    '<path d="M' + originX + ' 0v360M0 ' + originY + 'h760" class="axis-line"/>' +
    '<polyline points="' + points + '" class="trail-line"/>' + robot +
    '<circle cx="' + originX + '" cy="' + originY + '" r="4" class="start-dot"/>' +
    '<text x="18" y="30" class="svg-kicker">TOP VIEW · X FORWARD, Y LEFT</text>' +
    '<text x="18" y="340" class="svg-note">Trail shows integrated ideal motion; reset to restart at the origin.</text>', data.title);
}

function sensorSVG(data, noise = data.noiseStdDev) {
  const x0 = 72, y0 = 286, chartW = 630, chartH = 195;
  const range = Math.max(noise * 3.2, 0.1);
  const trueY = y0 - chartH / 2;
  const rawSamples = Array.from({ length: data.sampleCount }, (_, i) => {
    const pseudoNoise = Math.sin((i + 1) * 12.9898) * Math.cos((i + 7) * 4.1414);
    const pseudoNoise2 = Math.sin((i + 1) * 3.128) * 0.45;
    return pseudoNoise + pseudoNoise2;
  });
  const mean = rawSamples.reduce((sum, value) => sum + value, 0) / rawSamples.length;
  const spread = Math.sqrt(rawSamples.reduce((sum, value) => sum + (value - mean) ** 2, 0) / rawSamples.length);
  const dots = rawSamples.map((sample, i) => {
    const value = spread > 0 ? (sample - mean) * noise / spread : 0;
    const cx = x0 + (i / (data.sampleCount - 1)) * chartW;
    const cy = trueY - (value / range) * (chartH * 0.45);
    return '<circle class="sample-dot" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="5"><title>sample ' +
      (i + 1) + '</title></circle>';
  }).join('');
  return svgShell('<rect width="760" height="360" fill="#fbfcf8"/><path d="M' + x0 + ' ' + (y0 - chartH / 2) +
    'h' + chartW + 'M' + x0 + ' ' + y0 + 'h' + chartW + 'M' + x0 + ' ' + (y0 + chartH / 2) +
    'h' + chartW + '" class="chart-grid"/><path d="M' + x0 + ' ' + trueY + 'h' + chartW +
    '" class="truth-line"/>' + dots + '<text x="' + x0 + '" y="48" class="svg-kicker">REPEATED MEASUREMENTS OF ONE STATIONARY VALUE</text>' +
    '<text x="78" y="' + (trueY - 10) + '" class="svg-note">true value ' + data.trueValue.toFixed(1) + '</text>' +
    '<text x="72" y="326" class="svg-note">time →</text><text x="570" y="326" class="svg-note">illustrative samples, not a sensor model</text>', data.title);
}

const occupiedCells = [[3,2],[3,3],[3,4],[7,1],[7,2],[7,3],[10,5],[11,5],[12,5],[5,7],[6,7],[9,8],[10,8]];
const unknownCells = new Set(['13,0','14,0','13,1','14,1','13,2','14,2']);
function mapSVG(data, inflation = 1) {
  const cell = 30, x0 = 150, y0 = 27, occupied = new Set(occupiedCells.map(([x,y]) => x + ',' + y));
  let cells = '';
  for (let y = 0; y < data.height; y++) for (let x = 0; x < data.width; x++) {
    let isOccupied = occupied.has(x + ',' + y);
    let near = false;
    for (const [ox, oy] of occupiedCells) if (Math.abs(ox-x) + Math.abs(oy-y) <= inflation && !isOccupied) near = true;
    const cls = isOccupied ? 'map-occupied' : near ? 'map-inflated' :
      unknownCells.has(x + ',' + y) ? 'map-unknown' : 'map-free';
    cells += '<rect x="' + (x0 + x * cell) + '" y="' + (y0 + y * cell) + '" width="' + cell +
      '" height="' + cell + '" class="' + cls + '"/>';
  }
  return svgShell('<rect width="760" height="360" fill="#fbfcf8"/><text x="25" y="48" class="svg-kicker">A COSTMAP ADDS A SAFETY MARGIN AROUND OBSTACLES</text>' +
    cells + '<path d="M' + (x0 + 28) + ' ' + (y0 + 260) + ' C' + (x0 + 90) + ' ' + (y0 + 230) + ' ' +
    (x0 + 240) + ' ' + (y0 + 130) + ' ' + (x0 + 395) + ' ' + (y0 + 70) + '" class="planned-path"/>' +
    '<circle cx="' + (x0 + 28) + '" cy="' + (y0 + 260) + '" r="10" class="start-dot"/>' +
    '<path d="M' + (x0 + 385) + ' ' + (y0 + 53) + 'l13 13m0 -13 -13 13" class="goal-cross"/>' +
    '<text x="25" y="340" class="svg-note">Inflation radius: ' + inflation + ' cell(s) · illustrative 2D map</text>', data.title);
}

function cameraSVG(data, u = data.initialUPixels, v = data.initialVPixels, depth = data.initialDepthMeters) {
  const px = 470 + (u / data.imageWidthPixels) * 190;
  const py = 70 + (v / data.imageHeightPixels) * 142;
  const X = ((u - data.cxPixels) * depth / data.fxPixels);
  const Y = ((v - data.cyPixels) * depth / data.fyPixels);
  const endX = 170 + depth * 62;
  const endY = 189 + X * 42 - Y * 42;
  return svgShell('<rect width="760" height="360" fill="#fbfcf8"/><text x="25" y="42" class="svg-kicker">OPTICAL FRAME AND DEPTH IMAGE</text>' +
    '<g><path d="M82 146h55l26 26v34l-26 26H82z" class="camera-body"/><circle cx="159" cy="189" r="11" class="camera-lens"/>' +
    '<text x="72" y="255" class="svg-note">camera origin</text><path d="M170 189L' + endX.toFixed(1) + ' ' + endY.toFixed(1) +
    '" class="projection-ray" marker-end="url(#arrow)"/><circle cx="' + endX.toFixed(1) + '" cy="' + endY.toFixed(1) +
    '" r="7" class="point-marker"/><text x="' + (endX + 12).toFixed(1) + '" y="' + (endY - 11).toFixed(1) +
    '" class="svg-note">3D point</text><text x="277" y="178" class="svg-note">Zc = ' + depth.toFixed(2) + ' m</text></g>' +
    '<rect x="470" y="70" width="190" height="142" rx="3" class="image-plane"/><path d="M565 70v142M470 141h190" class="image-crosshair"/>' +
    '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="8" class="pixel-marker"/>' +
    '<text x="470" y="236" class="svg-note">depth image pixel (' + Math.round(u) + ', ' + Math.round(v) + ')</text>' +
    '<path d="M170 189 470 ' + py.toFixed(1) + '" class="projection-guide"/>' +
    '<text x="42" y="304" class="svg-kicker">BACK-PROJECTED CAMERA POINT (METRES)</text>' +
    '<text x="42" y="334" class="point-output">Xc ' + X.toFixed(3) + ' · Yc ' + Y.toFixed(3) + ' · Zc ' + depth.toFixed(3) + '</text>', data.title);
}

function viewpointScores(data) {
  return data.candidates.map((c) => ({
    ...c,
    score: data.weights.visibility * c.visibility -
      data.weights.travelCost * c.travelCost - data.weights.risk * c.risk
  }));
}

function viewpointSVG(data, selected = 'B') {
  const scored = viewpointScores(data);
  const cx = 380, cy = 185, r = 125;
  const points = scored.map((c) => {
    const angle = c.angleDegrees * Math.PI / 180 - Math.PI / 2;
    const x = cx + Math.cos(angle) * r, y = cy + Math.sin(angle) * r;
    const cls = 'candidate-point' + (selected === c.id ? ' chosen' : '');
    return '<g><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="24" class="' + cls + '"/>' +
      '<text x="' + x.toFixed(1) + '" y="' + (y + 6).toFixed(1) + '" text-anchor="middle" class="candidate-label">' +
      escapeHTML(c.id) + '</text><text x="' + x.toFixed(1) + '" y="' + (y + 43).toFixed(1) +
      '" text-anchor="middle" class="svg-note">' + c.score.toFixed(2) + '</text></g>';
  }).join('');
  return svgShell('<rect width="760" height="360" fill="url(#fineGrid)"/><circle cx="' + cx + '" cy="' + cy +
    '" r="' + r + '" class="view-ring"/><path d="M' + (cx - 23) + ' ' + (cy + 21) + 'v-29q23 -29 46 0v29z" class="target-shape"/>' +
    '<text x="' + cx + '" y="' + (cy + 42) + '" text-anchor="middle" class="svg-note">inspection target</text>' +
    '<path d="M' + cx + ' 86v48" class="occlusion-bar"/><circle cx="' + (cx - 150) + '" cy="' + (cy + 75) +
    '" r="43" class="risk-halo"/><text x="' + (cx + 14) + '" y="112" class="svg-note">pipe support</text>' +
    '<text x="25" y="38" class="svg-kicker">CANDIDATE SCORE = VISIBILITY − TRAVEL COST − RISK</text>' +
    points + '<text x="25" y="333" class="svg-note">Scores are examples; tune weights and constraints for the mission.</text>', data.title);
}

function metricsSVG(data) {
  const bars = data.metrics.map((metric, index) => {
    const y = 92 + index * 59;
    const numeric = metric.unit === 'm' ? metric.value / 0.4 : metric.value / 100;
    const width = Math.max(12, Math.min(420, numeric * 420));
    return '<text x="28" y="' + (y + 17) + '" class="metric-label">' + escapeHTML(metric.label) +
      '</text><rect x="285" y="' + y + '" width="420" height="25" rx="5" class="metric-track"/>' +
      '<rect x="285" y="' + y + '" width="' + width.toFixed(1) + '" height="25" rx="5" class="metric-bar metric-' +
      index + '"/><text x="718" y="' + (y + 18) +
      '" class="metric-value">' + metric.value + ' ' + escapeHTML(metric.unit) + '</text>';
  }).join('');
  return svgShell('<rect width="760" height="360" fill="#fbfcf8"/><text x="28" y="45" class="svg-kicker">EXAMPLE DASHBOARD VALUES · REPLACE WITH REPEATED TRIAL DATA</text>' +
    bars + '<text x="28" y="340" class="svg-note">Higher-is-better and lower-is-better directions are stated in the legend.</text>', data.title);
}

function mountThreeModel(card, data) {
  const canvas = $('canvas', card);
  if (!window.THREE || !canvas) {
    $('.robot-fallback', card).hidden = false;
    return;
  }
  try {
    const T = window.THREE;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(4.5, 3.2, 5.5);
    camera.lookAt(0, 0.55, 0);
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setClearColor(0xfbfaf5, 1);
    scene.add(new T.HemisphereLight(0xeaf4df, 0x385348, 2.2));
    const keyLight = new T.DirectionalLight(0xffffff, 2.5);
    keyLight.position.set(4, 8, 4);
    scene.add(keyLight);
    const floor = new T.GridHelper(8, 16, 0xb8c7bb, 0xe2e8df);
    floor.position.y = 0;
    scene.add(floor);
    const robot = new T.Group();
    scene.add(robot);
    const green = new T.MeshStandardMaterial({ color: 0x225c4c, roughness: 0.65 });
    const orange = new T.MeshStandardMaterial({ color: 0xe8794a, roughness: 0.55 });
    const lime = new T.MeshStandardMaterial({ color: 0xd7ef87, roughness: 0.3 });
    const chassis = new T.Mesh(new T.BoxGeometry(1.9, 0.42, 1.18), green);
    chassis.position.y = 0.57;
    robot.add(chassis);
    const wheelGeometry = new T.CylinderGeometry(0.31, 0.31, 0.16, 28);
    for (const side of [-1, 1]) {
      const wheel = new T.Mesh(wheelGeometry, orange);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(-0.05, 0.31, side * 0.69);
      robot.add(wheel);
    }
    for (const x of [-0.72, 0.72]) {
      const caster = new T.Mesh(new T.SphereGeometry(0.12, 14, 10), lime);
      caster.position.set(x, 0.16, 0);
      robot.add(caster);
    }
    const mast = new T.Mesh(new T.CylinderGeometry(0.075, 0.09, 0.62, 18), orange);
    mast.position.set(-0.35, 1.03, 0);
    robot.add(mast);
    const lidar = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.12, 24), lime);
    lidar.position.set(-0.35, 1.4, 0);
    robot.add(lidar);
    const cameraMount = new T.Mesh(new T.BoxGeometry(0.28, 0.18, 0.22), orange);
    cameraMount.position.set(0.74, 0.72, 0);
    robot.add(cameraMount);
    const lens = new T.Mesh(new T.SphereGeometry(0.09, 16, 12), lime);
    lens.position.set(0.89, 0.73, 0);
    robot.add(lens);
    const nose = new T.Mesh(new T.ConeGeometry(0.13, 0.3, 4), lime);
    nose.rotation.z = -Math.PI / 2;
    nose.position.set(1.06, 0.58, 0);
    robot.add(nose);
    const resize = () => {
      const rect = card.getBoundingClientRect();
      if (!rect.width) return;
      renderer.setSize(rect.width, 300, false);
      camera.aspect = rect.width / 300;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(card);
    let dragging = false, lastX = 0, lastY = 0;
    canvas.addEventListener('pointerdown', (event) => {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointerup', () => { dragging = false; });
    canvas.addEventListener('pointercancel', () => { dragging = false; });
    canvas.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      robot.rotation.y += (event.clientX - lastX) * 0.01;
      camera.position.y = Math.max(1.1, Math.min(6, camera.position.y + (lastY - event.clientY) * 0.018));
      lastX = event.clientX;
      lastY = event.clientY;
      camera.lookAt(0, 0.55, 0);
      renderer.render(scene, camera);
    });
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      $('.robot-fallback', card).hidden = false;
    });
    $('.robot-fallback', card).hidden = true;
    resize();
    sceneController = { renderer, scene, camera, resizeObserver, data };
  } catch (error) {
    console.warn('3D robot viewer unavailable; keeping the diagram fallback.', error);
    $('.robot-fallback', card).hidden = false;
  }
}

function setSceneTheme(theme) {
  if (!sceneController) return;
  sceneController.renderer.setClearColor(theme === 'dark' ? 0x17231d : 0xfbfaf5, 1);
  sceneController.renderer.render(sceneController.scene, sceneController.camera);
}

function setProgress() {
  const state = readState();
  const complete = lessons.reduce((count, _chapter, index) => count + (state.checks['c' + index + '-checkpoint'] === true ? 1 : 0), 0);
  $('#progressText').textContent = complete + ' / ' + lessons.length;
  const chapterBar = $('.progress-wrap > .progress-bar');
  chapterBar.setAttribute('aria-valuemax', lessons.length);
  chapterBar.setAttribute('aria-valuenow', complete);
  $('#progressBar').style.width = (lessons.length ? complete / lessons.length * 100 : 0) + '%';
  const checkboxes = $$('.progress-check');
  const checked = checkboxes.filter((checkbox) => checkbox.checked).length;
  $('#studyProgressText').textContent = checked + ' / ' + checkboxes.length;
  const studyBar = $('.study-progress-bar');
  studyBar.setAttribute('aria-valuemax', checkboxes.length);
  studyBar.setAttribute('aria-valuenow', checked);
  $('#studyProgressBar').style.width = (checkboxes.length ? checked / checkboxes.length * 100 : 0) + '%';
  lessons.forEach((_chapter, index) => {
    const section = $('.chapter[data-index="' + index + '"]');
    const link = $('.chapter-link[data-index="' + index + '"]');
    const isComplete = state.checks['c' + index + '-checkpoint'] === true;
    if (section) section.classList.toggle('complete', isComplete);
    if (link) link.classList.toggle('complete', isComplete);
  });
}

function setProgressCheck(id, checked) {
  const state = readState();
  const timestamp = Math.max(Date.now(), (state.checkTimestamps[id] || 0) + 1);
  const checks = { ...state.checks, [id]: checked === true };
  const checkTimestamps = { ...state.checkTimestamps, [id]: timestamp };
  saveState({ checks, checkTimestamps });
  $$('.progress-check').forEach((checkbox) => {
    if (checkbox.dataset.progressId === id) checkbox.checked = checked === true;
  });
  setProgress();
  scheduleCloudSync();
}

function refreshProgressCheckboxes() {
  const checks = readState().checks;
  $$('.progress-check').forEach((checkbox) => {
    checkbox.checked = checks[checkbox.dataset.progressId] === true;
  });
  restorePassedQuizzes();
  setProgress();
}

function restorePassedQuizzes() {
  const checks = readState().checks;
  lessons.forEach((chapter, chapterIndex) => {
    if (checks['c' + chapterIndex + '-quiz'] !== true) return;
    const buttons = $$('.quiz-options button').filter((button) => Number(button.dataset.answer.split('-')[0]) === chapterIndex);
    buttons.forEach((button) => {
      button.disabled = true;
      if (Number(button.dataset.answer.split('-')[1]) === chapter.quiz.answer) button.classList.add('selected-correct');
    });
    const result = $('#quiz-result-' + chapterIndex);
    result.className = 'quiz-result correct';
    result.textContent = 'Previously passed. ' + chapter.quiz.explanation;
  });
}

function bindProgress() {
  refreshProgressCheckboxes();
  document.addEventListener('change', (event) => {
    const checkbox = event.target.closest('.progress-check');
    if (!checkbox || checkbox.disabled) return;
    setProgressCheck(checkbox.dataset.progressId, checkbox.checked);
  });
}

function setSyncStatus(message) {
  const status = $('#syncStatus');
  if (status) {
    status.textContent = message;
    status.title = message;
  }
}

function renderExerciseNotes() {
  const passOrder = { reference: 0, 'first-pass': 1, review: 2, 'second-pass': 3 };
  $$('.exercise-note-slot').forEach((slot) => {
    const notes = (noteIndex.notes || []).filter((note) =>
      note.exerciseId === slot.dataset.exerciseId && String(note.owner || '').toLowerCase() === 'eqan' &&
      (!slot.dataset.passGroup || (note.pass === 'second-pass') === (slot.dataset.passGroup === 'second'))
    ).sort((a, b) => {
      const dateOrder = String(b.createdAt || b.created || '').localeCompare(String(a.createdAt || a.created || ''));
      if (dateOrder) return dateOrder;
      const passOrderDiff = (passOrder[b.pass] || 0) - (passOrder[a.pass] || 0);
      return passOrderDiff || String(b.id || b.title || '').localeCompare(String(a.id || a.title || ''));
    });
    if (!notes.length) {
      slot.innerHTML = '';
      return;
    }
    const items = notes.map((note) => {
      const markdownUrl = 'https://github.com/eqan/Sentinel-R/blob/main/' + note.path.split('/').map(encodeURIComponent).join('/');
      const kind = escapeHTML(note.kind || note.pass || 'Note');
      const pdfLink = note.pdf
        ? '<a href="https://github.com/eqan/Sentinel-R/blob/main/' + note.pdf.split('/').map(encodeURIComponent).join('/') + '" target="_blank" rel="noopener noreferrer">PDF</a>'
        : '';
      return '<li class="exercise-note-item"><div class="exercise-note-heading"><span class="exercise-note-kind">' + kind +
        '</span><a class="exercise-note-title" href="' + escapeHTML(markdownUrl) + '" target="_blank" rel="noopener noreferrer">' +
        escapeHTML(note.title) + '</a></div><div class="exercise-note-formats"><a href="' + escapeHTML(markdownUrl) +
        '" target="_blank" rel="noopener noreferrer">Markdown</a>' + pdfLink + '</div></li>';
    }).join('');
    slot.innerHTML = '<details class="exercise-notes"><summary>Eqan\'s Notes · ' + notes.length + '</summary><ul>' + items + '</ul></details>';
  });
}

function updateSyncControls() {
  const button = $('#syncButton');
  const signOut = $('#syncSignOut');
  if (!button || !signOut) return;
  if (syncUser) {
    const name = syncUser.user_metadata?.user_name || syncUser.user_metadata?.preferred_username || syncUser.email || 'your GitHub account';
    button.textContent = 'Connected';
    button.title = 'Progress sync connected as ' + name;
    button.disabled = true;
    signOut.hidden = false;
    setSyncStatus('Connected to Supabase as ' + name + '. Checkbox changes sync immediately.');
  } else if (syncClient) {
    button.textContent = 'Sign in';
    button.title = 'Sign in with GitHub to sync progress across devices';
    button.disabled = false;
    signOut.hidden = true;
    setSyncStatus('Sign in with GitHub to sync your progress across devices.');
  }
}

function mergeProgress(local, remote) {
  const checks = {};
  const checkTimestamps = {};
  const keys = new Set([
    ...Object.keys(local.checks || {}), ...Object.keys(remote.checks || {})
  ]);
  keys.forEach((id) => {
    const hasLocal = Object.hasOwn(local.checks || {}, id);
    const hasRemote = Object.hasOwn(remote.checks || {}, id);
    const localTime = Number(local.checkTimestamps?.[id] || 0);
    const remoteTime = Number(remote.checkTimestamps?.[id] || 0);
    let useRemote = hasRemote && !hasLocal;
    if (hasLocal && hasRemote) {
      useRemote = remoteTime > localTime || (remoteTime === localTime && remote.checks[id] !== local.checks[id] && remote.checks[id] === true);
    }
    const source = useRemote ? remote : local;
    checks[id] = source.checks[id] === true;
    checkTimestamps[id] = Number(source.checkTimestamps?.[id] || 0);
  });
  return { checks, checkTimestamps };
}

async function writeCloudProgress(user = syncUser) {
  if (!syncClient || !user) return false;
  cloudWritesPending += 1;
  setSyncStatus('Sending progress directly to Supabase…');
  const operation = cloudWriteQueue.catch(() => {}).then(async () => {
    if (!syncUser || syncUser.id !== user.id) return false;
    try {
      const { data, error: readError } = await syncClient.from(PROGRESS_TABLE)
        .select('checks, check_timestamps').eq('user_id', user.id).maybeSingle();
      if (readError) throw readError;

      const local = readState();
      const sameAccount = !local.cloudOwner || local.cloudOwner === user.id;
      const remote = data
        ? { checks: data.checks || {}, checkTimestamps: data.check_timestamps || {} }
        : { checks: {}, checkTimestamps: {} };
      const merged = sameAccount ? mergeProgress(local, remote) : remote;
      accountProgress = { userId: user.id, ...merged };
      saveState({ ...merged, cloudOwner: user.id });
      const state = readState();
      const { error } = await syncClient.from(PROGRESS_TABLE).upsert({
        user_id: user.id,
        checks: state.checks,
        check_timestamps: state.checkTimestamps,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' });
      if (error) throw error;
      accountProgressSyncedFor = user.id;
      clearLocalProgress();
      refreshProgressCheckboxes();
      if (cloudWritesPending === 1) setSyncStatus('Progress synced directly to Supabase just now.');
      return true;
    } catch (error) {
      setSyncStatus('Supabase sync failed. This change is not confirmed in your account; check the connection.');
      console.error('Could not sync field guide progress:', error);
      return false;
    }
  }).finally(() => { cloudWritesPending = Math.max(0, cloudWritesPending - 1); });
  cloudWriteQueue = operation;
  return operation;
}

function scheduleCloudSync() {
  if (!syncClient || !syncUser) return;
  void writeCloudProgress();
}

let syncInProgress = false;
async function syncProgressFromCloud(user, force = false) {
  if (!syncClient || !user || syncInProgress || (!force && lastSyncedUserId === user.id)) return;
  syncInProgress = true;
  lastSyncedUserId = user.id;
  setSyncStatus('Loading your saved progress…');
  try {
    const { data, error } = await syncClient.from(PROGRESS_TABLE)
      .select('checks, check_timestamps').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    if (!syncUser || syncUser.id !== user.id) return;
    const current = readState();
    const sameAccount = !current.cloudOwner || current.cloudOwner === user.id;
    const localProgress = sameAccount ? current : { checks: {}, checkTimestamps: {} };
    const remoteProgress = data
      ? { checks: data.checks || {}, checkTimestamps: data.check_timestamps || {} }
      : { checks: {}, checkTimestamps: {} };
    const merged = mergeProgress(localProgress, remoteProgress);
    syncUser = user;
    accountProgress = { userId: user.id, ...merged };
    saveState({ ...merged, cloudOwner: user.id });
    refreshProgressCheckboxes();
    updateSyncControls();
    await writeCloudProgress(user);
  } catch (error) {
    lastSyncedUserId = null;
    setSyncStatus('Could not load progress from Supabase; visible checks may be out of date.');
    console.error('Could not load field guide progress:', error);
  } finally {
    syncInProgress = false;
    if (syncUser && syncUser.id !== user.id) {
      window.setTimeout(() => { if (syncUser) void syncProgressFromCloud(syncUser); }, 0);
    }
  }
}

function initializeCloudSync() {
  const config = window.FIELD_GUIDE_SYNC_CONFIG;
  const button = $('#syncButton');
  const signOut = $('#syncSignOut');
  if (!config?.supabaseUrl || !config?.supabasePublishableKey || !window.supabase?.createClient) {
    button.disabled = true;
    button.textContent = 'Sync setup needed';
    button.title = 'Configure Supabase to enable cross-device progress sync';
    setSyncStatus('Progress saves in this browser. Finish the Supabase setup in docs/README.md to sync across devices.');
    return;
  }
  try {
    syncClient = window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey);
  } catch (error) {
    button.disabled = true;
    button.textContent = 'Sync setup needed';
    button.title = 'Check the Supabase settings';
    setSyncStatus('Supabase settings are invalid. Progress is still saved in this browser.');
    console.error('Could not initialize cloud progress sync:', error);
    return;
  }
  button.disabled = false;
  updateSyncControls();
  button.addEventListener('click', async () => {
    const { error } = await syncClient.auth.signInWithOAuth({
      provider: 'github',
      options: { redirectTo: window.location.href.split('#')[0] }
    });
    if (error) setSyncStatus('GitHub sign-in failed: ' + error.message);
  });
  signOut.addEventListener('click', async () => {
    const { error } = await syncClient.auth.signOut();
    if (error) setSyncStatus('Could not sign out: ' + error.message);
    else {
      leaveCloudAccount();
      updateSyncControls();
      setSyncStatus('Signed out. Progress remains on this device and in your account.');
    }
  });
  syncClient.auth.onAuthStateChange((_event, session) => {
    const nextUser = session?.user || null;
    if (!nextUser) {
      leaveCloudAccount();
    } else {
      if (accountProgress && accountProgress.userId !== nextUser.id) accountProgress = null;
      if (accountProgressSyncedFor && accountProgressSyncedFor !== nextUser.id) accountProgressSyncedFor = null;
      syncUser = nextUser;
    }
    updateSyncControls();
    if (syncUser) window.setTimeout(() => { void syncProgressFromCloud(syncUser); }, 0);
  });
  window.addEventListener('focus', () => {
    if (syncUser) void syncProgressFromCloud(syncUser, true);
  });
  window.addEventListener('online', () => {
    if (syncUser) void syncProgressFromCloud(syncUser, true);
  });
}

function renderNav() {
  $('#chapterNav').innerHTML = lessons.map((chapter, index) =>
    '<a class="chapter-link" data-index="' + index + '" href="#chapter-' + (index + 1) +
    '"><span class="num">' + escapeHTML(chapter.id) + '</span><span>' + escapeHTML(chapter.title) + '</span>' +
    '<span class="nav-check" aria-hidden="true">' + uiIcon('check') + '</span></a>'
  ).join('');
}

function renderProjectMap(content) {
  const packages = content.projectPackages.map(([name, description], index) =>
    '<article class="package-card"><span class="package-number">0' + (index + 1) +
    '</span><code>' + escapeHTML(name) + '</code><p>' + escapeHTML(description) + '</p></article>'
  ).join('');
  $('#projectMap').innerHTML = '<section class="project-map" aria-labelledby="projectMapTitle">' +
    '<div class="project-map-heading"><span class="card-label">HOW THE CHAPTERS BECOME A CODEBASE</span>' +
    '<h2 id="projectMapTitle">Sentinel-R package map</h2><p>' + escapeHTML(content.packageNote) +
    '</p><div class="stack-note"><strong>' + escapeHTML(content.recommendedStack) +
    '</strong><span>' + escapeHTML(content.stackNote) + '</span></div></div><div class="package-grid">' + packages + '</div></section>';
}

function renderMilestoneGuide(modules) {
  const items = (modules || []).map((module) =>
    '<a class="milestone-guide-item" href="' + escapeHTML(module.url) + '" target="_blank" rel="noopener noreferrer" ' +
    'aria-label="Open Sentinel-R Milestone ' + module.number + ': ' + escapeHTML(module.title) + '"><span>M' +
    module.number + '</span><span>' + escapeHTML(module.title) + '</span></a>'
  ).join('');
  $('#milestoneGuide').innerHTML = '<section class="milestone-guide" aria-labelledby="milestoneGuideTitle">' +
    '<p class="milestone-guide-copy"><strong id="milestoneGuideTitle">Sentinel-R has eight build milestones, numbered M0–M7.</strong> The linked M tags beside each chapter show which project stages that chapter prepares you for.</p>' +
    '<nav class="milestone-guide-list" aria-label="Sentinel-R project milestones">' + items + '</nav></section>';
}

function renderCredits(content) {
  if (!content) return;
  $('#creditsIntro').textContent = content.intro;
  $('#learningCredits').innerHTML = (content.groups || []).map((group) =>
    '<section class="credit-group"><h3>' + escapeHTML(group.title) + '</h3><ul>' +
    group.items.map(([name, url, description]) =>
      '<li><a href="' + escapeHTML(url) + '" target="_blank" rel="noopener noreferrer">' +
      escapeHTML(name) + ' ' + uiIcon('external') + '</a><p>' + escapeHTML(description) + '</p></li>'
    ).join('') + '</ul></section>'
  ).join('');
  $('#creditsNote').textContent = content.researchNote;
}

function bindQuizzes() {
  $$('.quiz-options button').forEach((button) => button.addEventListener('click', () => {
    const [chapterIndex, optionIndex] = button.dataset.answer.split('-').map(Number);
    const quiz = lessons[chapterIndex].quiz;
    const result = $('#quiz-result-' + chapterIndex);
    const isCorrect = optionIndex === quiz.answer;
    result.className = 'quiz-result ' + (isCorrect ? 'correct' : 'incorrect');
    result.textContent = (isCorrect ? 'Correct. ' : 'Try again. ') + quiz.explanation;
    if (isCorrect) {
      setProgressCheck('c' + chapterIndex + '-quiz', true);
      button.closest('.quiz-options').querySelectorAll('button').forEach((item) => {
        item.disabled = true;
        if (item === button) item.classList.add('selected-correct');
      });
    }
  }));
}

function bindControls() {
  $$('.chapter').forEach((section) => {
    const index = Number(section.dataset.index);
    const diagram = diagramData[lessons[index].slug];
    section.addEventListener('input', (event) => {
      const input = event.target.closest('input[data-control]');
      if (!input) return;
      const value = Number(input.value);
      const output = $('[data-output="' + input.dataset.control + '"]', section);
      if (output) output.textContent = value.toFixed(input.dataset.control === 'pixel-u' || input.dataset.control === 'pixel-v' || input.dataset.control === 'inflation' ? 0 : 2) +
        ' ' + ({ left: 'rad/s', right: 'rad/s', noise: 'σ', inflation: 'cells', 'pixel-u': 'px', 'pixel-v': 'px', depth: 'm' }[input.dataset.control] || '');
      if (diagram.type === 'drive-sim') updateDrive(index);
      if (diagram.type === 'sensor-chart') renderDiagram(lessons[index].slug, diagram, value);
      if (diagram.type === 'occupancy-map') renderDiagram(lessons[index].slug, diagram, value);
      if (diagram.type === 'camera-project') updateCamera(index, diagram);
    });
    const reset = $('[data-reset-drive]', section);
    if (reset) reset.addEventListener('click', () => {
      const controls = $('[data-drive]', section);
      controls.querySelectorAll('input').forEach((input) => input.value = input.dataset.control === 'left'
        ? diagram.initialLeftRadPerSec : diagram.initialRightRadPerSec);
      activeDrive = { index, x: 0, y: 0, theta: 0, trail: [], running: true };
      const toggle = $('[data-toggle-drive]', section);
      toggle.textContent = 'Pause';
      toggle.setAttribute('aria-pressed', 'true');
      updateDrive(index);
    });
    const toggle = $('[data-toggle-drive]', section);
    if (toggle) toggle.addEventListener('click', () => {
      if (!activeDrive || activeDrive.index !== index) {
        activeDrive = { index, x: 0, y: 0, theta: 0, trail: [], running: true };
      }
      activeDrive.running = !activeDrive.running;
      toggle.textContent = activeDrive.running ? 'Pause' : 'Resume';
      toggle.setAttribute('aria-pressed', String(activeDrive.running));
      if (activeDrive.running) updateMovingDiagram.lastTime = 0;
    });
    section.querySelectorAll('[data-view-choice]').forEach((button) => button.addEventListener('click', () => {
      activeViewpoint = button.dataset.viewChoice;
      renderDiagram(lessons[index].slug, diagram, activeViewpoint);
      updateViewReadout(section, diagram, activeViewpoint);
      section.querySelectorAll('[data-view-choice]').forEach((choice) => {
        const selected = choice.dataset.viewChoice === activeViewpoint;
        choice.classList.toggle('active', selected);
        choice.setAttribute('aria-pressed', String(selected));
      });
    }));
  });
}

function $$(selector, root = document) { return [...root.querySelectorAll(selector)]; }

function updateDrive(index, dt = 0) {
  const section = $('.chapter[data-index="' + index + '"]');
  const diagram = diagramData[lessons[index].slug];
  const left = Number($('[data-control="left"]', section).value);
  const right = Number($('[data-control="right"]', section).value);
  const v = diagram.wheelRadiusMeters * (right + left) / 2;
  const yaw = diagram.wheelRadiusMeters * (right - left) / diagram.trackWidthMeters;
  $('[data-readout="linear"]', section).textContent = v.toFixed(2);
  $('[data-readout="yaw"]', section).textContent = yaw.toFixed(2);
  if (!activeDrive || activeDrive.index !== index) activeDrive = { index, x: 0, y: 0, theta: 0, trail: [], running: true };
  if (dt > 0) {
    const step = Math.min(dt, 0.04);
    activeDrive.x += v * Math.cos(activeDrive.theta) * step;
    activeDrive.y += v * Math.sin(activeDrive.theta) * step;
    activeDrive.theta += yaw * step;
    activeDrive.trail.push({ x: activeDrive.x, y: activeDrive.y });
    if (activeDrive.trail.length > 260) activeDrive.trail.shift();
  }
  const host = $('.diagram-svg', section);
  host.innerHTML = driveSVG(diagram, activeDrive);
}

function updateCamera(index, diagram) {
  const section = $('.chapter[data-index="' + index + '"]');
  const u = Number($('[data-control="pixel-u"]', section).value);
  const v = Number($('[data-control="pixel-v"]', section).value);
  const depth = Number($('[data-control="depth"]', section).value);
  const X = (u - diagram.cxPixels) * depth / diagram.fxPixels;
  const Y = (v - diagram.cyPixels) * depth / diagram.fyPixels;
  $('[data-point-output]', section).textContent = '(' + X.toFixed(3) + ', ' + Y.toFixed(3) + ', ' + depth.toFixed(3) + ') m';
  renderDiagram(lessons[index].slug, diagram, u, v, depth);
}

function updateViewReadout(section, diagram, selected) {
  const choice = viewpointScores(diagram).find((candidate) => candidate.id === selected);
  const best = viewpointScores(diagram).sort((a, b) => b.score - a.score)[0];
  const output = $('.view-readout', section);
  output.textContent = 'View ' + selected + ': ' + choice.label + ' · score ' + choice.score.toFixed(2) +
    (selected === best.id ? ' · highest score' : ' · View ' + best.id + ' scores highest');
}

function bindNavigation() {
  const state = readState();
  const revealChapter = (index) => {
    const section = $('#chapter-' + (index + 1));
    if (!section || index < 0 || index >= lessons.length) return;
    const target = $('.chapter-details', section);
    $$('.chapter-details').forEach((details) => { details.open = details === target; });
    saveState({ last: index });
  };
  $$('.chapter-details').forEach((details, index) => details.addEventListener('toggle', () => {
    if (!details.open) return;
    $$('.chapter-details').forEach((other) => { if (other !== details) other.open = false; });
    saveState({ last: index });
    const section = details.closest('.chapter');
    requestAnimationFrame(() => {
      const top = section.getBoundingClientRect().top + window.scrollY - 16;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  }));
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#chapter-"]');
    if (!link) return;
    const match = link.getAttribute('href').match(/^#chapter-(\d+)$/);
    if (match) revealChapter(Number(match[1]) - 1);
  });
  document.body.classList.toggle('dark', state.theme === 'dark');
  $('#themeToggle').setAttribute('aria-label', state.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  const sidebarToggle = $('#sidebarToggle');
  const appShell = $('.app-shell');
  const updateSidebar = (hidden) => {
    appShell.classList.toggle('sidebar-hidden', hidden);
    sidebarToggle.setAttribute('aria-expanded', String(!hidden));
    sidebarToggle.setAttribute('title', hidden ? 'Show chapter sidebar' : 'Hide chapter sidebar');
    $('[data-toggle-label]', sidebarToggle).textContent = hidden ? 'Show chapters' : 'Hide chapters';
  };
  updateSidebar(state.sidebarHidden);
  sidebarToggle.addEventListener('click', () => {
    const hidden = !appShell.classList.contains('sidebar-hidden');
    updateSidebar(hidden);
    saveState({ sidebarHidden: hidden });
  });
  $('#themeToggle').addEventListener('click', () => {
    const dark = !document.body.classList.contains('dark');
    document.body.classList.toggle('dark', dark);
    saveState({ theme: dark ? 'dark' : 'light' });
    $('#themeToggle').setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    setSceneTheme(dark ? 'dark' : 'light');
  });
  $('#resumeButton').addEventListener('click', () => {
    const last = Math.max(0, Math.min(readState().last, lessons.length - 1));
    revealChapter(last);
    $('#chapter-' + (last + 1)).scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const index = Number(entry.target.dataset.index);
      saveState({ last: index });
      $$('.chapter-link').forEach((link) => link.classList.toggle('active', Number(link.dataset.index) === index));
    });
  }, { rootMargin: '-18% 0px -65% 0px' });
  $$('.chapter').forEach((chapter) => observer.observe(chapter));
}

function updateMovingDiagram(timestamp) {
  if (!activeDrive || activeDrive.running === false) return;
  const section = $('.chapter[data-index="' + activeDrive.index + '"]');
  if (!section) return;
  const rect = section.getBoundingClientRect();
  const visible = rect.bottom > 0 && rect.top < window.innerHeight;
  if (!visible || document.hidden) return;
  if (!updateMovingDiagram.lastTime) updateMovingDiagram.lastTime = timestamp;
  const dt = Math.min((timestamp - updateMovingDiagram.lastTime) / 1000, 0.04);
  updateMovingDiagram.lastTime = timestamp;
  updateDrive(activeDrive.index, dt);
}

function animate(timestamp) {
  updateMovingDiagram(timestamp);
  requestAnimationFrame(animate);
}

async function startBook() {
  try {
    const [contentResponse, diagramsResponse, notesResponse] = await Promise.all([
      fetch('./data/guide.json'), fetch('./data/diagrams.json'), fetch('./data/notes-index.json')
    ]);
    if (!contentResponse.ok || !diagramsResponse.ok) throw new Error('Could not load the guide manifest or diagram data.');
    const guide = await contentResponse.json();
    noteIndex = notesResponse.ok ? await notesResponse.json() : { notes: [] };
    projectModules = guide.projectModules || [];
    const diagramFile = await diagramsResponse.json();
    const chapterResponses = await Promise.all(guide.chapterFiles.map((file) => fetch('./data/' + file)));
    if (chapterResponses.some((response) => !response.ok)) throw new Error('Could not load one or more chapter data files.');
    lessons = await Promise.all(chapterResponses.map((response) => response.json()));
    diagramData = diagramFile.diagrams;
    $('#pageSubtitle').textContent = guide.subtitle;
    document.title = guide.title;
    renderProjectMap(guide);
    renderMilestoneGuide(guide.projectModules);
    renderCredits(guide.credits);
    renderNav();
    $('#chapters').innerHTML = lessons.map((chapter, index) =>
      chapterMarkup(chapter, index, diagramData[chapter.slug])
    ).join('');
    renderExerciseNotes();
    const hashMatch = window.location.hash.match(/^#chapter-(\d+)$/);
    const linkedChapter = hashMatch ? Number(hashMatch[1]) - 1 : -1;
    $$('.chapter-details').forEach((details, index) => { details.open = index === linkedChapter; });
    lessons.forEach((chapter) => {
      const diagram = diagramData[chapter.slug];
      if (diagram.type !== 'robot3d') renderDiagram(chapter.slug, diagram);
    });
    const modelIndex = lessons.findIndex((chapter) => diagramData[chapter.slug].type === 'robot3d');
    if (modelIndex >= 0) {
      const modelCard = $('.model-viewer', $('.chapter[data-index="' + modelIndex + '"]'));
      const model = diagramData[lessons[modelIndex].slug];
      mountThreeModel(modelCard, model);
      window.addEventListener('sentinel-three-ready', () => mountThreeModel(modelCard, model), { once: true });
    }
    bindProgress();
    bindQuizzes();
    bindControls();
    bindNavigation();
    window.addEventListener('sentinel-supabase-ready', initializeCloudSync, { once: true });
    initializeCloudSync();
    if (linkedChapter >= 0 && linkedChapter < lessons.length) {
      requestAnimationFrame(() => $('#chapter-' + (linkedChapter + 1)).scrollIntoView({ block: 'start', behavior: 'instant' }));
    }
    setSceneTheme(readState().theme);
    setProgress();
    updateCamera(lessons.findIndex((chapter) => chapter.slug === 'camera'), diagramData.camera);
    const viewIndex = lessons.findIndex((chapter) => chapter.slug === 'active-inspection');
    activeViewpoint = viewpointScores(diagramData['active-inspection']).sort((a, b) => b.score - a.score)[0].id;
    const viewSection = $('.chapter[data-index="' + viewIndex + '"]');
    renderDiagram('active-inspection', diagramData['active-inspection'], activeViewpoint);
    updateViewReadout(viewSection, diagramData['active-inspection'], activeViewpoint);
    viewSection.querySelectorAll('[data-view-choice]').forEach((choice) => {
      const selected = choice.dataset.viewChoice === activeViewpoint;
      choice.classList.toggle('active', selected);
      choice.setAttribute('aria-pressed', String(selected));
    });
    $('[data-control="noise"]')?.dispatchEvent(new Event('input', { bubbles: true }));
    $('[data-control="inflation"]')?.dispatchEvent(new Event('input', { bubbles: true }));
    updateDrive(lessons.findIndex((chapter) => chapter.slug === 'drive'));
    requestAnimationFrame(animate);
  } catch (error) {
    console.error(error);
    const errorBox = $('#loadError');
    errorBox.hidden = false;
    errorBox.innerHTML = '<strong>The chapter files did not load.</strong> Open this folder through a local web server so the page can read its JSON files. From the Sentinel-R project root, run <code>python3 -m http.server 8000 --directory docs</code>, then visit <code>http://localhost:8000</code>.';
  }
}

startBook();

// Support dialog: independent of the chapter data so it always works.
(function setupSupportDialog() {
  const dialog = $('#supportDialog');
  const opener = $('#supportButton');
  if (!dialog || !opener) return;
  opener.addEventListener('click', () => {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  });
  // Clicking the dimmed backdrop (outside the dialog box) closes it.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.querySelectorAll('[data-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      const text = button.dataset.copy;
      try {
        await navigator.clipboard.writeText(text);
      } catch (error) {
        // Fallback for browsers or contexts without clipboard access.
        const range = document.createRange();
        range.selectNodeContents(button.previousElementSibling);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        document.execCommand('copy');
      }
      button.textContent = 'Copied';
      button.classList.add('copied');
      setTimeout(() => { button.textContent = 'Copy'; button.classList.remove('copied'); }, 1600);
    });
  });
})();
