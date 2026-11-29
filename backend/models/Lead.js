import { createRepository } from './repository.js';
export const LEAD_STATUSES=['New','Qualified','Proposal','Won','Lost'];
export const LEAD_PRIORITIES=['Low','Medium','High'];
export const Lead=createRepository('leads');
