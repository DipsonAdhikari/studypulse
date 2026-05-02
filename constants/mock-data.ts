export type Task = {
  id: string;
  title: string;
  subject: string;
  due: string;
  priority: 'High' | 'Medium' | 'Low';
  completed: boolean;
};

export type Subject = {
  id: string;
  name: string;
  teacher: string;
  color: string;
  progress: number;
  nextSession: string;
  weeklyGoalHours: number;
  studiedHours: number;
};

export type StudySession = {
  id: string;
  subject: string;
  minutes: number;
  day: string;
};

export const tasks: Task[] = [
  {
    id: 'task-1',
    title: 'Finish calculus problem set',
    subject: 'Mathematics',
    due: 'Today, 5:00 PM',
    priority: 'High',
    completed: false,
  },
  {
    id: 'task-2',
    title: 'Read chapter 7 notes',
    subject: 'Biology',
    due: 'Tomorrow',
    priority: 'Medium',
    completed: false,
  },
  {
    id: 'task-3',
    title: 'Outline history essay',
    subject: 'World History',
    due: 'Friday',
    priority: 'Medium',
    completed: false,
  },
  {
    id: 'task-4',
    title: 'Review Spanish verbs',
    subject: 'Spanish',
    due: 'Done',
    priority: 'Low',
    completed: true,
  },
];

export const subjects: Subject[] = [
  {
    id: 'subject-1',
    name: 'Mathematics',
    teacher: 'Ms. Carter',
    color: '#2563EB',
    progress: 72,
    nextSession: 'Today, 3:30 PM',
    weeklyGoalHours: 6,
    studiedHours: 4.5,
  },
  {
    id: 'subject-2',
    name: 'Biology',
    teacher: 'Dr. Nguyen',
    color: '#16A34A',
    progress: 58,
    nextSession: 'Tomorrow, 10:00 AM',
    weeklyGoalHours: 5,
    studiedHours: 2.75,
  },
  {
    id: 'subject-3',
    name: 'World History',
    teacher: 'Mr. Evans',
    color: '#DB2777',
    progress: 44,
    nextSession: 'Wednesday, 6:00 PM',
    weeklyGoalHours: 4,
    studiedHours: 1.5,
  },
  {
    id: 'subject-4',
    name: 'Spanish',
    teacher: 'Mrs. Alvarez',
    color: '#F59E0B',
    progress: 81,
    nextSession: 'Thursday, 4:15 PM',
    weeklyGoalHours: 3,
    studiedHours: 2.25,
  },
];

export const sessions: StudySession[] = [
  { id: 'session-1', subject: 'Mathematics', minutes: 55, day: 'Mon' },
  { id: 'session-2', subject: 'Biology', minutes: 35, day: 'Tue' },
  { id: 'session-3', subject: 'Spanish', minutes: 25, day: 'Wed' },
  { id: 'session-4', subject: 'Mathematics', minutes: 50, day: 'Thu' },
  { id: 'session-5', subject: 'World History', minutes: 40, day: 'Fri' },
];

export const weeklyFocus = [
  { day: 'Mon', minutes: 55 },
  { day: 'Tue', minutes: 35 },
  { day: 'Wed', minutes: 25 },
  { day: 'Thu', minutes: 50 },
  { day: 'Fri', minutes: 40 },
  { day: 'Sat', minutes: 0 },
  { day: 'Sun', minutes: 0 },
];
