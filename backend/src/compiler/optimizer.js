'use strict';

/**
 * Phase 5: Code optimization on Three-Address Code.
 *
 * Techniques:
 *   1. Constant propagation + constant folding
 *        t1 = 5000 + 2000   =>   t1 = 7000
 *   2. Algebraic simplification
 *        t1 = x + 0         =>   t1 = x
 *   3. Dead code elimination
 *        - temporaries that are never used
 *        - balance stores that are overwritten before being read
 *
 * Safety: balances are only treated as known constants for accounts created
 * inside the program (`account X = n;`). Balances of accounts already in the
 * database can change at any time, so they are never folded.
 * The final store to each balance is always kept.
 */

const { toCents, fromCents } = require('../utils/money');
const { makeInstruction, parseOperand, operandsOf } = require('./tac');

const isConst = (operand) => operand !== undefined && parseOperand(operand).kind === 'const';
const isZero = (operand) => isConst(operand) && toCents(operand) === 0;

/* ------------------------------------------------------------------ */
/* Pass 1: constant propagation, folding and algebraic simplification  */
/* ------------------------------------------------------------------ */
function foldAndPropagate(instructions, log) {
  const knownTemps = new Map(); // t1 -> "7000"
  const knownBalances = new Map(); // ACC101 -> "7000" (program-created accounts only)
  const out = [];

  function resolve(operand) {
    if (operand === undefined) return undefined;
    const p = parseOperand(operand);
    if (p.kind === 'temp' && knownTemps.has(p.name)) return knownTemps.get(p.name);
    if (p.kind === 'mem' && knownBalances.has(p.account)) return knownBalances.get(p.account);
    return operand;
  }

  for (const original of instructions) {
    let ins = original;

    // Constant propagation: replace known temps / balances by their values
    const isCreate = ins.op === 'new_account'; // its argument is a name, not an operand
    const a1 = isCreate ? ins.arg1 : resolve(ins.arg1);
    const a2 = isCreate ? ins.arg2 : resolve(ins.arg2);
    if (a1 !== ins.arg1 || a2 !== ins.arg2) {
      const next = makeInstruction({ ...ins, arg1: a1, arg2: a2 });
      log.push({ technique: 'Constant propagation', line: ins.line, before: ins.text, after: next.text });
      ins = next;
    }

    // Constant folding / algebraic simplification
    if (ins.op === 'add' || ins.op === 'sub') {
      if (isConst(ins.arg1) && isConst(ins.arg2)) {
        const x = toCents(ins.arg1);
        const y = toCents(ins.arg2);
        const result = ins.op === 'add' ? x + y : x - y;
        if (result >= 0 && Number.isFinite(result)) {
          const next = makeInstruction({ op: 'copy', dest: ins.dest, arg1: fromCents(result), line: ins.line });
          log.push({ technique: 'Constant folding', line: ins.line, before: ins.text, after: next.text });
          ins = next;
        }
      } else if (
        (ins.op === 'add' && isZero(ins.arg2)) ||
        (ins.op === 'sub' && isZero(ins.arg2))
      ) {
        const next = makeInstruction({ op: 'copy', dest: ins.dest, arg1: ins.arg1, line: ins.line });
        log.push({ technique: 'Algebraic simplification', line: ins.line, before: ins.text, after: next.text });
        ins = next;
      } else if (ins.op === 'add' && isZero(ins.arg1)) {
        const next = makeInstruction({ op: 'copy', dest: ins.dest, arg1: ins.arg2, line: ins.line });
        log.push({ technique: 'Algebraic simplification', line: ins.line, before: ins.text, after: next.text });
        ins = next;
      }
    }

    // Update what is known after this instruction
    switch (ins.op) {
      case 'new_account':
        knownBalances.delete(ins.arg1);
        break;
      case 'store': {
        const account = parseOperand(ins.dest).account;
        if (isConst(ins.arg1)) knownBalances.set(account, ins.arg1);
        else knownBalances.delete(account);
        break;
      }
      case 'copy':
        if (isConst(ins.arg1)) knownTemps.set(ins.dest, ins.arg1);
        else knownTemps.delete(ins.dest);
        break;
      case 'add':
      case 'sub':
        knownTemps.delete(ins.dest);
        break;
      default:
        break;
    }

    out.push(ins);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Pass 2: dead code elimination                                       */
/* ------------------------------------------------------------------ */

// Remove temporaries that are assigned but never used.
function removeDeadTemps(instructions, log) {
  const live = new Set();
  const kept = [];
  for (let i = instructions.length - 1; i >= 0; i -= 1) {
    const ins = instructions[i];
    const definesTemp = ins.op === 'copy' || ins.op === 'add' || ins.op === 'sub';
    if (definesTemp && !live.has(ins.dest)) {
      log.push({
        technique: 'Dead code elimination',
        line: ins.line,
        before: ins.text,
        after: '(removed)',
        reason: `temporary ${ins.dest} is never used`,
      });
      continue;
    }
    if (definesTemp) live.delete(ins.dest);
    for (const o of operandsOf(ins)) {
      const p = parseOperand(o);
      if (p.kind === 'temp') live.add(p.name);
    }
    kept.push(ins);
  }
  return kept.reverse();
}

// Remove stores to a balance that is overwritten before anyone reads it.
function removeDeadStores(instructions, log) {
  const overwritten = new Set(); // accounts whose current value will be overwritten before a read
  const kept = [];
  for (let i = instructions.length - 1; i >= 0; i -= 1) {
    const ins = instructions[i];
    if (ins.op === 'store') {
      const account = parseOperand(ins.dest).account;
      if (overwritten.has(account)) {
        log.push({
          technique: 'Dead code elimination',
          line: ins.line,
          before: ins.text,
          after: '(removed)',
          reason: `${ins.dest} is overwritten before it is read`,
        });
        continue;
      }
      overwritten.add(account);
    }
    // Any read of a balance makes the earlier store necessary
    for (const o of operandsOf(ins)) {
      const p = parseOperand(o);
      if (p.kind === 'mem') overwritten.delete(p.account);
    }
    kept.push(ins);
  }
  return kept.reverse();
}

function eliminateDeadCode(instructions, log) {
  let current = instructions;
  for (;;) {
    const before = current.length;
    current = removeDeadTemps(current, log);
    current = removeDeadStores(current, log);
    if (current.length === before) return current;
  }
}

function optimize(instructions) {
  const log = [];
  let result = foldAndPropagate(instructions, log);
  result = eliminateDeadCode(result, log);
  return {
    instructions: result,
    text: result.map((i) => i.text).join('\n'),
    log,
  };
}

module.exports = { optimize, foldAndPropagate, eliminateDeadCode };
