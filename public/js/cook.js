// A helper on another processor core that works out materials for kit.js.
import { cook } from './grain.js';

onmessage = ({ data: [id, name, args, half] }) => { const made = cook(name, args, half); postMessage([id, made], made.map(([, d]) => d.buffer)); };
