import { createInterface, emitKeypressEvents } from 'node:readline';

export class Cancelled extends Error {
  constructor() {
    super('프로젝트 생성을 취소했습니다.');
  }
}

function inputLine(input, output, prompt, initial) {
  const previous = input.isRaw;
  const rl = createInterface({ input, output, terminal: true });
  return new Promise((resolve, reject) => {
    const cancel = (_, key) => {
      if (key?.name === 'escape') rl.close();
    };
    input.on('keypress', cancel);
    rl.once('SIGINT', () => rl.close());
    rl.once('close', () => {
      input.off('keypress', cancel);
      if (input.isRaw !== previous) input.setRawMode(previous);
      reject(new Cancelled());
    });
    rl.question(`${prompt}${initial ? ' (' + initial + ')' : ''} › `, value => {
      resolve(value.trim() || initial);
      rl.close();
    });
  });
}

function list(input, output, title, labels, initial, multiple) {
  const keys = Object.keys(labels);
  const selected = new Set(multiple ? initial : []);
  let position = Math.max(0, keys.indexOf(initial));
  const previous = input.isRaw;
  const draw = () => {
    const choices = keys.map((key, index) => {
      const checked = multiple ? (selected.has(key) ? '[x] ' : '[ ] ') : '';
      return `${index === position ? '›' : ' '} ${checked}${labels[key]}`;
    });
    output.write('\r\x1b[0J' + choices.join('\n'));
  };
  const hint = multiple
    ? '↑↓ 이동 · Space 선택 · Enter 확인'
    : '↑↓ 이동 · Enter 선택';
  output.write(`\n${title}  (${hint})\n`);
  emitKeypressEvents(input);
  input.setRawMode(true);
  input.resume();
  draw();
  return new Promise((resolve, reject) => {
    const close = () => {
      input.off('keypress', keypress);
      input.off('end', cancel);
      input.setRawMode(previous);
      input.pause();
      output.write('\n');
    };
    function cancel() {
      close();
      reject(new Cancelled());
    }
    function keypress(value, key) {
      if (!key) return;
      if (key.name === 'escape' || (key.ctrl && ['c', 'd'].includes(key.name)))
        return cancel();
      const current = keys[position];
      if (key.name === 'return' || key.name === 'enter') {
        close();
        resolve(multiple ? keys.filter(k => selected.has(k)) : current);
        return;
      }
      if (key.name === 'up')
        position = (position + keys.length - 1) % keys.length;
      else if (key.name === 'down') position = (position + 1) % keys.length;
      else if (key.name === 'space' && multiple) {
        if (selected.has(current)) selected.delete(current);
        else selected.add(current);
      } else if (/^[1-9]$/.test(value) && Number(value) <= keys.length)
        position = Number(value) - 1;
      else return;
      if (keys.length > 1) output.write(`\r\x1b[${keys.length - 1}A`);
      draw();
    }
    input.on('keypress', keypress);
    input.once('end', cancel);
  });
}

export function terminal(input = process.stdin, output = process.stdout) {
  return {
    write: message => output.write(message + '\n'),
    text: (label, initial = '') => inputLine(input, output, label, initial),
    select: (title, labels, initial) =>
      list(input, output, title, labels, initial, false),
    multi: (title, labels, initial = []) =>
      list(input, output, title, labels, initial, true),
  };
}
