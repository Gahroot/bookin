// One import per live demo. Each module owns its own file(s) under src/demos/<slug>*.
import frontDesk from './front-desk.js';
import voiceReceptionist from './voice-receptionist.js';
import askTheBusiness from './ask-the-business.js';
import meetingMemory from './meeting-memory.js';
import creditDesk from './credit-desk.js';

export const DEMOS = Object.fromEntries([frontDesk, voiceReceptionist, askTheBusiness, meetingMemory, creditDesk].map((d) => [d.slug, d]));
