import { createRepository } from './repository.js';
export const TASK_STATUSES=['Pending','In Progress','Completed'];
export const TASK_PRIORITIES=['Low','Medium','High'];
export const Task=createRepository('tasks');
