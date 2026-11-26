'use strict';

/**
 * Phase 4: Intermediate code generation (Three-Address Code).
 *
 * Instruction forms (op: text):
 *   new_account : new_account ACC101
 *   store       : balance[ACC101] = <operand>
 *   copy        : t1 = <operand>
 *   add         : t1 = <operand> + <operand>
 *   sub         : t1 = <operand> - <operand>
 *   print       : print <operand>
 *
 * An operand is a constant (2000), a temporary (t1) or a memory
 * reference to an account balance (balance[ACC101]).
 *
 * Example:
 *   deposit ACC101, 2000;   =>   t1 = balance[ACC101] + 2000
 *                                balance[ACC101] = t1
 */

const { toCents, fromCents } = require('../utils/money');

const memRef = (account) => `balance[${account}]`;

function parseOperand(text) {
  let m = /^balance\[([A-Z][A-Z0-9]*)\]$/.exec(text);
  if (m) return { kind: 'mem', account: m[1] };
  m = /^t\d+$/.exec(text);
  if (m) return { kind: 'temp', name: text };
  if (/^\d+(\.\d{1,2})?$/.test(text)) return { kind: 'const', value: text };
  throw new Error(`Invalid TAC operand: ${text}`);
}

function formatInstruction(ins) {
  switch (ins.op) {
    case 'new_account':
      return `new_account ${ins.arg1}`;
    case 'store':
    case 'copy':
      return `${ins.dest} = ${ins.arg1}`;
    case 'add':
      return `${ins.dest} = ${ins.arg1} + ${ins.arg2}`;
    case 'sub':
      return `${ins.dest} = ${ins.arg1} - ${ins.arg2}`;
    case 'print':
      return `print ${ins.arg1}`;
    default:
      throw new Error(`Unknown TAC op: ${ins.op}`);
  }
}

/** Build an instruction object; `text` is always derived from the fields. */
function makeInstruction({ op, dest, arg1, arg2, line }) {
  const ins = { op, dest, arg1, arg2, line };
  ins.text = formatInstruction(ins);
  return ins;
}

// new_account carries a bare account name, not an operand
const operandsOf = (ins) =>
  ins.op === 'new_account' ? [] : [ins.arg1, ins.arg2].filter((o) => o !== undefined);

function generateTac(ast) {
  const instructions = [];
  let tempCounter = 0;
  const newTemp = () => `t${(tempCounter += 1)}`;
  const emit = (fields) => instructions.push(makeInstruction(fields));

  for (const node of ast.body) {
    const mem = memRef(node.account);
    switch (node.type) {
      case 'AccountStatement':
        emit({ op: 'new_account', arg1: node.account, line: node.line });
        emit({ op: 'store', dest: mem, arg1: node.amount, line: node.line });
        break;
      case 'DepositStatement': {
        const t = newTemp();
        emit({ op: 'add', dest: t, arg1: mem, arg2: node.amount, line: node.line });
        emit({ op: 'store', dest: mem, arg1: t, line: node.line });
        break;
      }
      case 'WithdrawStatement': {
        const t = newTemp();
        emit({ op: 'sub', dest: t, arg1: mem, arg2: node.amount, line: node.line });
        emit({ op: 'store', dest: mem, arg1: t, line: node.line });
        break;
      }
      case 'BalanceStatement': {
        const t = newTemp();
        emit({ op: 'copy', dest: t, arg1: mem, line: node.line });
        emit({ op: 'print', arg1: t, line: node.line });
        break;
      }
      default:
        throw new Error(`Unknown AST node type: ${node.type}`);
    }
  }

  return { instructions, text: instructions.map((i) => i.text).join('\n') };
}

/**
 * A tiny interpreter for TAC. It does NOT touch the database; it exists to
 * prove that optimized code behaves like the original (used by tests and by
 * the compiler's self-check).
 */
function interpretTac(instructions, initialBalances = {}) {
  const memory = new Map();
  const temps = new Map();
  const output = [];

  for (const [account, balance] of Object.entries(initialBalances)) {
    memory.set(account, toCents(String(balance)));
  }

  function value(operand) {
    const p = parseOperand(operand);
    if (p.kind === 'const') return toCents(p.value);
    if (p.kind === 'temp') {
      if (!temps.has(p.name)) throw new Error(`Temporary ${p.name} used before assignment`);
      return temps.get(p.name);
    }
    if (!memory.has(p.account)) throw new Error(`Account ${p.account} does not exist`);
    return memory.get(p.account);
  }

  for (const ins of instructions) {
    switch (ins.op) {
      case 'new_account':
        if (memory.has(ins.arg1)) throw new Error(`Account ${ins.arg1} already exists`);
        memory.set(ins.arg1, 0);
        break;
      case 'store':
        memory.set(parseOperand(ins.dest).account, value(ins.arg1));
        break;
      case 'copy':
        temps.set(ins.dest, value(ins.arg1));
        break;
      case 'add':
        temps.set(ins.dest, value(ins.arg1) + value(ins.arg2));
        break;
      case 'sub':
        temps.set(ins.dest, value(ins.arg1) - value(ins.arg2));
        break;
      case 'print':
        output.push(fromCents(value(ins.arg1)));
        break;
      default:
        throw new Error(`Unknown TAC op: ${ins.op}`);
    }
  }

  const balances = {};
  for (const [account, cents] of memory) balances[account] = fromCents(cents);
  return { balances, output };
}

module.exports = {
  generateTac,
  interpretTac,
  makeInstruction,
  formatInstruction,
  parseOperand,
  operandsOf,
  memRef,
};
