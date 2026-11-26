'use strict';

/**
 * Phase 6: Target code generation.
 *
 * Produces instructions for a SIMULATED register machine. This is an
 * illustrative target architecture, NOT native machine code, and it is
 * never executed by the operating system or the database.
 *
 *   NEWACC acc            create an account
 *   LOAD   Rn, balance[A] load a balance into a register
 *   MOV    Rn, src        load a constant or copy a register
 *   ADD    Rn, src        Rn = Rn + src (src: constant or register)
 *   SUB    Rn, src        Rn = Rn - src
 *   STORE  balance[A], Rn write a register to a balance
 *   PRINT  src            output a register or constant
 *
 * Registers are allocated from a pool and released after their last use.
 */

const { parseOperand, operandsOf } = require('./tac');

const SIMULATED_ARCH_NOTE =
  '; SIMULATED register machine code (illustrative target, not native machine code)';

function generateTarget(instructions) {
  // Last instruction index that reads each temporary
  const lastUse = new Map();
  instructions.forEach((ins, i) => {
    for (const o of operandsOf(ins)) {
      const p = parseOperand(o);
      if (p.kind === 'temp') lastUse.set(p.name, i);
    }
  });

  const regOf = new Map(); // temp -> register number
  const inUse = new Set();
  const lines = [];

  const alloc = () => {
    let n = 1;
    while (inUse.has(n)) n += 1;
    inUse.add(n);
    return n;
  };
  const emit = (text) => lines.push(text);

  instructions.forEach((ins, i) => {
    const scratch = []; // registers needed only for this instruction

    const tempReg = (name) => {
      if (!regOf.has(name)) throw new Error(`Temporary ${name} has no register`);
      return `R${regOf.get(name)}`;
    };

    // Put an operand into register `rd`
    const loadInto = (rd, operand) => {
      const p = parseOperand(operand);
      if (p.kind === 'mem') emit(`LOAD R${rd}, balance[${p.account}]`);
      else if (p.kind === 'const') emit(`MOV R${rd}, ${p.value}`);
      else if (`R${rd}` !== tempReg(p.name)) emit(`MOV R${rd}, ${tempReg(p.name)}`);
    };

    // Get an operand as a register, using a scratch register when needed
    const asRegister = (operand) => {
      const p = parseOperand(operand);
      if (p.kind === 'temp') return tempReg(p.name);
      const r = alloc();
      scratch.push(r);
      loadInto(r, operand);
      return `R${r}`;
    };

    switch (ins.op) {
      case 'new_account':
        emit(`NEWACC ${ins.arg1}`);
        break;

      case 'store': {
        const account = parseOperand(ins.dest).account;
        emit(`STORE balance[${account}], ${asRegister(ins.arg1)}`);
        break;
      }

      case 'copy': {
        const rd = alloc();
        regOf.set(ins.dest, rd);
        loadInto(rd, ins.arg1);
        break;
      }

      case 'add':
      case 'sub': {
        const rd = alloc();
        regOf.set(ins.dest, rd);
        loadInto(rd, ins.arg1);
        const mnemonic = ins.op === 'add' ? 'ADD' : 'SUB';
        const p2 = parseOperand(ins.arg2);
        const src = p2.kind === 'const' ? p2.value : asRegister(ins.arg2);
        emit(`${mnemonic} R${rd}, ${src}`);
        break;
      }

      case 'print': {
        const p = parseOperand(ins.arg1);
        emit(`PRINT ${p.kind === 'const' ? p.value : asRegister(ins.arg1)}`);
        break;
      }

      default:
        throw new Error(`Unknown TAC op: ${ins.op}`);
    }

    // Release scratch registers, temps used for the last time, and unused results
    scratch.forEach((r) => inUse.delete(r));
    for (const o of operandsOf(ins)) {
      const p = parseOperand(o);
      if (p.kind === 'temp' && lastUse.get(p.name) === i) inUse.delete(regOf.get(p.name));
    }
    if (ins.dest && parseOperand(ins.dest).kind === 'temp' && !lastUse.has(ins.dest)) {
      inUse.delete(regOf.get(ins.dest));
    }
  });

  return {
    instructions: lines,
    text: [SIMULATED_ARCH_NOTE, ...lines].join('\n'),
  };
}

module.exports = { generateTarget, SIMULATED_ARCH_NOTE };
