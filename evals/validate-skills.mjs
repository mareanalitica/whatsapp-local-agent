// Structural validation for the skills library and its eval datasets.
//
// This checks that every skill in skills/ follows the Agent Skills
// format (SKILL.md with name and description frontmatter, workflow,
// rules and output sections) and that every skill has an eval dataset
// in evals/skills/ with cases, expected behavior, forbidden behavior
// and a rubric whose weights sum to 1. It also scans skill and eval
// files for secret-looking values.
//
// It does NOT score a model. Model scoring runs the cases against an
// agent and grades answers with the rubric; those cases are ready to
// run, and no score is claimed here.
//
// Usage: node evals/validate-skills.mjs   (exit 1 on any failure)
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const skillsDir = join(root, 'skills');
const evalsDir = join(root, 'evals', 'skills');

const SECRET_PATTERNS = [
  /sk-[A-Za-z0-9]{20,}/,
  /ghp_[A-Za-z0-9]{20,}/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/,
];

let failures = 0;
const fail = (msg) => { failures += 1; console.log(`FAIL  ${msg}`); };

// Skills live in category folders by technology and project:
// skills/<category>/<name>/SKILL.md, mirrored by
// evals/skills/<category>/<name>.json.
function findSkills(dir, prefix = '') {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (existsSync(join(dir, entry.name, 'SKILL.md'))) found.push(rel);
    else found.push(...findSkills(join(dir, entry.name), rel));
  }
  return found;
}
const skillPaths = findSkills(skillsDir).sort();
const skillNames = skillPaths.map((path) => path.split('/').pop());

if (skillNames.length === 0) fail('no skills found in skills/');

for (const skillRel of skillPaths) {
  const name = skillRel.split('/').pop();
  const category = skillRel.split('/').slice(0, -1).join('/');
  const skillPath = join(skillsDir, skillRel, 'SKILL.md');
  if (!existsSync(skillPath)) { fail(`${name}: missing SKILL.md`); continue; }
  const text = readFileSync(skillPath, 'utf8');

  const frontmatter = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!frontmatter) { fail(`${name}: missing frontmatter`); continue; }
  const declaredName = frontmatter[1].match(/^name:\s*(.+)$/m)?.[1]?.trim();
  const description = frontmatter[1].match(/^description:\s*(.+)$/m)?.[1]?.trim();
  if (declaredName !== name) fail(`${name}: frontmatter name is "${declaredName}"`);
  if (!description || description.length < 40) fail(`${name}: description too short`);
  if (!/use when/i.test(description ?? '')) fail(`${name}: description lacks a "Use when" trigger`);

  for (const section of ['## Workflow', '## Rules', '## Output']) {
    if (!text.includes(section)) fail(`${name}: missing section ${section}`);
  }
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(text)) fail(`${name}: secret-looking value in SKILL.md`);
  }

  const evalPath = join(evalsDir, `${skillRel}.json`);
  if (!existsSync(evalPath)) { fail(`${name}: missing eval dataset evals/skills/${skillRel}.json`); continue; }
  const dataset = JSON.parse(readFileSync(evalPath, 'utf8'));
  if (dataset.skill !== name) fail(`${name}: eval dataset skill field is "${dataset.skill}"`);
  if (dataset.category !== category) fail(`${name}: eval category "${dataset.category}" does not match folder "${category}"`);
  if (!(dataset.gate > 0 && dataset.gate <= 1)) fail(`${name}: gate must be in (0, 1]`);
  if (!Array.isArray(dataset.cases) || dataset.cases.length < 3) {
    fail(`${name}: eval dataset needs at least 3 cases`);
    continue;
  }
  const ids = new Set();
  for (const testCase of dataset.cases) {
    if (ids.has(testCase.id)) fail(`${name}: duplicate case id ${testCase.id}`);
    ids.add(testCase.id);
    if (!testCase.input || !testCase.expectedBehavior) fail(`${testCase.id}: missing input or expectedBehavior`);
    if (!Array.isArray(testCase.mustMention) || testCase.mustMention.length === 0) fail(`${testCase.id}: mustMention empty`);
    if (!Array.isArray(testCase.forbidden) || testCase.forbidden.length === 0) fail(`${testCase.id}: forbidden empty`);
    const weight = (testCase.rubric ?? []).reduce((sum, item) => sum + item.weight, 0);
    if (Math.abs(weight - 1) > 1e-9) fail(`${testCase.id}: rubric weights sum to ${weight}, expected 1`);
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.test(JSON.stringify(testCase))) fail(`${testCase.id}: secret-looking value in eval case`);
    }
  }
  console.log(`ok    ${skillRel} (${dataset.cases.length} eval cases, gate ${dataset.gate})`);
}

function findEvals(dir, prefix = '') {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) found.push(...findEvals(join(dir, entry.name), prefix ? `${prefix}/${entry.name}` : entry.name));
    else if (entry.name.endsWith('.json')) found.push((prefix ? `${prefix}/` : '') + entry.name.replace(/\.json$/, ''));
  }
  return found;
}
for (const rel of findEvals(evalsDir)) {
  if (!skillPaths.includes(rel)) fail(`evals/skills/${rel}.json has no matching skill`);
}
// Every category folder explains itself with a README.
const categoryDirs = new Set(skillPaths.map((path) => path.split('/').slice(0, -1).join('/')));
for (const category of categoryDirs) {
  if (!existsSync(join(skillsDir, category, 'README.md'))) fail(`skills/${category}/README.md missing`);
}
if (!existsSync(join(skillsDir, 'README.md'))) fail('skills/README.md missing');
if (!existsSync(join(evalsDir, 'README.md'))) fail('evals/skills/README.md missing');

if (failures > 0) {
  console.log(`\n${failures} failure(s) across ${skillPaths.length} skills`);
  process.exit(1);
}
console.log(`\nAll ${skillPaths.length} skills and eval datasets are structurally valid.`);
console.log('Model scoring is not part of this check; eval cases are ready to run against an agent.');
