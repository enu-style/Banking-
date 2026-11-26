'use strict';

// Usage:
//   node scripts/compile-demo.js              (built-in sample program)
//   node scripts/compile-demo.js program.bl   (your own BankLang file)
//
// Runs every compiler phase and prints its output. No database needed.

const fs = require('fs');
const { compile } = require('../src/compiler');

const SAMPLE = [
  'account ACC101 = 5000;',
  'deposit ACC101, 2000;',
  'withdraw ACC101, 500;',
  'balance ACC101;',
].join('\n');

const file = process.argv[2];
const source = file ? fs.readFileSync(file, 'utf8') : SAMPLE;

const heading = (t) => console.log(`\n=== ${t} ===`);
const r = compile(source);

heading('SOURCE');
console.log(source);

heading('PHASE 1: TOKENS');
console.table(r.tokens);

if (r.parseTreeText) {
  heading('PHASE 2: PARSE TREE');
  console.log(r.parseTreeText);
}

if (r.symbolTable.length) {
  heading('PHASE 3: SYMBOL TABLE');
  console.table(r.symbolTable);
}

if (r.tac) {
  heading('PHASE 4: THREE-ADDRESS CODE');
  console.log(r.tac.text);
}

if (r.optimizedTac) {
  heading('PHASE 5: OPTIMIZED CODE');
  console.log(r.optimizedTac.text);
  console.log('\nOptimizations applied:');
  r.optimizationLog.forEach((l) =>
    console.log(`  [${l.technique}] line ${l.line}: ${l.before}  =>  ${l.after}`)
  );
  console.log(`\nBehaviour check (original vs optimized): ${r.optimizationVerified ? 'PASSED' : 'FAILED'}`);
}

if (r.target) {
  heading('PHASE 6: TARGET CODE');
  console.log(r.target.text);
}

if (!r.success) {
  heading(`ERRORS (${r.failedPhase} phase)`);
  r.errors.forEach((e) => console.log(`  line ${e.line}, column ${e.column}: ${e.message}`));
  process.exitCode = 1;
} else {
  heading('RESULT');
  console.log('Compilation successful.');
}
