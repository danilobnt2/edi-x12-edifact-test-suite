import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const fixturesDir = path.join(root, 'fixtures');

function splitSegmentsEscaped(input, segTerm, release) {
  const segs = [];
  let cur = '';
  let esc = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (esc) {
      cur += (release || '') + ch;
      esc = false;
      continue;
    }
    if (release && ch === release) {
      esc = true;
      continue;
    }
    if (ch === segTerm) {
      const t = cur.replace(/^[\r\n\s]+|[\r\n\s]+$/g, '');
      if (t) segs.push(t);
      cur = '';
    } else {
      cur += ch;
    }
  }
  const rem = cur.replace(/^[\r\n\s]+|[\r\n\s]+$/g, '');
  if (rem) segs.push(rem);
  return segs;
}

function validateX12(raw) {
  const errors = [];
  const clean = raw.replace(/^\uFEFF/, '').trimStart();
  if (!clean.startsWith('ISA') || clean.length < 106) {
    return ['MISSING_OR_SHORT_ISA'];
  }
  const el = clean[3];
  const term = clean[105];
  const segs = clean
    .split(term)
    .map((s) => s.replace(/^[\r\n]+|[\r\n]+$/g, '').trim())
    .filter(Boolean)
    .map((s) => ({ raw: s, parts: s.split(el) }));

  const isa = segs.find((s) => s.parts[0] === 'ISA');
  const iea = [...segs].reverse().find((s) => s.parts[0] === 'IEA');
  if (!isa || !iea) errors.push('MISSING_ISA_IEA');
  if (isa && iea && (isa.parts[13] || '').trim() !== (iea.parts[2] || '').trim()) {
    errors.push('ENV_CTRL_MISMATCH');
  }

  let inTx = false;
  let txCount = 0;
  let stRef = '';
  let txSegs = 0;
  let txType = '';
  const seenHl = new Set();

  for (const s of segs) {
    const tag = s.parts[0];
    if (tag === 'ST') {
      inTx = true;
      txCount++;
      txType = s.parts[1] || '';
      stRef = s.parts[2] || '';
      txSegs = 1;
      seenHl.clear();
    } else if (inTx) {
      txSegs++;
      if (tag === 'HL' && txType === '856') {
        const id = (s.parts[1] || '').trim();
        const parent = (s.parts[2] || '').trim();
        if (parent && !seenHl.has(parent)) errors.push('HL_ORPHAN_PARENT');
        if (id) seenHl.add(id);
      }
      if (tag === 'SE') {
        const declared = parseInt((s.parts[1] || '').trim(), 10);
        const seRef = (s.parts[2] || '').trim();
        if (declared !== txSegs) errors.push('SEG_COUNT_MISMATCH');
        if (seRef !== stRef) errors.push('MSG_CTRL_MISMATCH');
        inTx = false;
      }
    }
  }
  if (inTx) errors.push('UNCLOSED_ST');

  const ge = [...segs].reverse().find((s) => s.parts[0] === 'GE');
  if (ge && parseInt((ge.parts[1] || '').trim(), 10) !== txCount) {
    errors.push('GE_COUNT_MISMATCH');
  }
  return errors;
}

function validateEdifact(raw) {
  const errors = [];
  let body = raw.replace(/^\uFEFF/, '').trimStart();
  let el = '+';
  let release = '?';
  let term = "'";
  if (body.startsWith('UNA') && body.length >= 9) {
    el = body[4];
    release = body[6] === ' ' ? undefined : body[6];
    term = body[8];
    body = body.slice(9).trimStart();
  }
  const segs = splitSegmentsEscaped(body, term, release).map((s) => ({
    raw: s,
    parts: s.split(el),
  }));
  const unb = segs.find((s) => s.parts[0] === 'UNB');
  const unz = [...segs].reverse().find((s) => s.parts[0] === 'UNZ');
  if (!unb || !unz) errors.push('MISSING_UNB_UNZ');
  if (unb && unz && unb.parts[5] !== unz.parts[2]) errors.push('ENV_CTRL_MISMATCH');

  let inMsg = false;
  let msgCount = 0;
  let unhRef = '';
  let msgSegs = 0;
  for (const s of segs) {
    const tag = s.parts[0];
    if (tag === 'UNH') {
      inMsg = true;
      msgCount++;
      unhRef = s.parts[1] || '';
      msgSegs = 1;
    } else if (inMsg) {
      msgSegs++;
      if (tag === 'UNT') {
        const declared = parseInt(s.parts[1] || '', 10);
        const untRef = s.parts[2] || '';
        if (declared !== msgSegs) errors.push('SEG_COUNT_MISMATCH');
        if (untRef !== unhRef) errors.push('MSG_CTRL_MISMATCH');
        inMsg = false;
      }
    }
  }
  if (inMsg) errors.push('UNCLOSED_UNH');
  if (unz && parseInt(unz.parts[1] || '', 10) !== msgCount) {
    errors.push('UNZ_COUNT_MISMATCH');
  }
  return errors;
}

const expectedInvalid = {
  'invalid/01_x12_se_count_and_ctrl_mismatch.x12': ['SEG_COUNT_MISMATCH', 'MSG_CTRL_MISMATCH'],
  'invalid/02_x12_856_orphan_hl_parent.x12': ['HL_ORPHAN_PARENT'],
  'invalid/03_x12_isa_iea_control_mismatch.x12': ['ENV_CTRL_MISMATCH'],
  'invalid/04_edifact_unt_count_and_ref_mismatch.edi': ['SEG_COUNT_MISMATCH', 'MSG_CTRL_MISMATCH'],
};

function walk(dir, prefix = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...walk(path.join(dir, entry.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

const files = walk(fixturesDir);
let passed = 0;
let failed = 0;

for (const rel of files) {
  const content = fs.readFileSync(path.join(fixturesDir, rel), 'utf8');
  const isX12 = rel.endsWith('.x12');
  const errs = isX12 ? validateX12(content) : validateEdifact(content);

  if (rel.startsWith('invalid/')) {
    const expected = expectedInvalid[rel] || [];
    const missing = expected.filter((code) => !errs.includes(code));
    if (missing.length === 0 && errs.length > 0) {
      console.log(`PASS (negative) ${rel} -> caught [${errs.join(', ')}]`);
      passed++;
    } else {
      console.error(`FAIL (negative) ${rel} -> expected [${expected.join(', ')}], got [${errs.join(', ')}]`);
      failed++;
    }
  } else if (errs.length === 0) {
    console.log(`PASS ${rel}`);
    passed++;
  } else {
    console.error(`FAIL ${rel} -> unexpected errors [${errs.join(', ')}]`);
    failed++;
  }
}

console.log(`\nValidated ${passed}/${files.length} commercial EDI fixtures (${failed} failed).`);
if (failed > 0 || files.length !== 20) {
  process.exit(1);
}
