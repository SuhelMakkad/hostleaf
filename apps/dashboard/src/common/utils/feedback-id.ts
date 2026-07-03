import { customAlphabet } from 'nanoid';

// Same lowercase-alphanumeric alphabet and length as project ids so feedback
// ids look consistent across the schema (see project-id.ts for the rationale).
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
const FEEDBACK_ID_LENGTH = 12;

const nano = customAlphabet(ALPHABET, FEEDBACK_ID_LENGTH);

/** Generate a short feedback id. */
export const generateFeedbackId = (): string => nano();
