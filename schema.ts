export type Member = { id: number; name: string; role: "parent" | "kid"; color: string };
export type Chore = {
  id: number; title: string; memberId: number; days: string; points: number; timeOfDay: string; remind: number;
  category: string; notes: string; helper: number; paused: number; remindBefore: number; nudge: number;
};
export type ChoreLog = { id: number; choreId: number; date: string; doneBy: number | null };
export type Todo = {
  id: number; title: string; area: string; memberId: number | null; dueOn: string;
  repeat: string; done: number; doneOn: string; notes: string;
};
export type ShopItem = { id: number; list: string; name: string; qty: string; done: number; addedBy: number | null };
export type Activity = { id: number; at: string; who: string; text: string };

export const AREAS = ["Yard", "Kitchen", "Garage", "Bathrooms", "Bedrooms", "HVAC", "Exterior", "Vehicles", "Admin"] as const;
export const REPEATS = ["none", "weekly", "monthly", "quarterly", "yearly"] as const;
export const LISTS = ["Groceries", "Costco", "Hardware", "School & Kids"] as const;
export const MEMBER_COLORS = ["#2f6f5e", "#c2552d", "#3a6ea5", "#b0832a", "#7a4f9a", "#a63d52"];

export const CATEGORIES = ["Hygiene", "Self-organization", "Room & toys", "House help", "School", "Other"] as const;
export type Goal = { memberId: number; stars: number; reward: string };
export const TEMPLATES: { title: string; category: string; days: string; points: number; time: string; helper?: boolean; notes?: string }[] = [
  { title: "Brush teeth and wash face (morning)", category: "Hygiene", days: "0,1,2,3,4,5,6", points: 1, time: "07:20", notes: "Two minutes. Use the timer." },
  { title: "Brush teeth (night)", category: "Hygiene", days: "0,1,2,3,4,5,6", points: 1, time: "19:45" },
  { title: "Wash hands before meals", category: "Hygiene", days: "0,1,2,3,4,5,6", points: 1, time: "12:00" },
  { title: "Bath and pajamas", category: "Hygiene", days: "0,1,2,3,4,5,6", points: 2, time: "19:15" },
  { title: "Brush hair", category: "Hygiene", days: "0,1,2,3,4,5,6", points: 1, time: "07:25", helper: true },
  { title: "Get dressed", category: "Self-organization", days: "0,1,2,3,4,5,6", points: 1, time: "07:00" },
  { title: "Choose tomorrow's clothes", category: "Self-organization", days: "0,1,2,3,4,5,6", points: 1, time: "19:55", helper: true },
  { title: "Shoes and backpack by the door", category: "Self-organization", days: "0,1,2,3,4", points: 1, time: "07:45" },
  { title: "Pack school bag", category: "School", days: "0,1,2,3,4", points: 1, time: "19:00" },
  { title: "Homework and reading", category: "School", days: "0,1,2,3,4", points: 3, time: "16:30" },
  { title: "Make bed", category: "Room & toys", days: "0,1,2,3,4,5,6", points: 1, time: "07:35" },
  { title: "Toys back in their bins", category: "Room & toys", days: "0,1,2,3,4,5,6", points: 2, time: "17:00" },
  { title: "Dirty clothes in the hamper", category: "Room & toys", days: "0,1,2,3,4,5,6", points: 1, time: "19:15" },
  { title: "Room reset", category: "Room & toys", days: "5", points: 3, time: "15:00", helper: true },
  { title: "Help set the table", category: "House help", days: "0,1,2,3,4,5,6", points: 1, time: "18:00" },
  { title: "Clear own plate", category: "House help", days: "0,1,2,3,4,5,6", points: 1, time: "18:45" },
  { title: "Help with laundry", category: "House help", days: "5", points: 2, time: "10:00", helper: true },
  { title: "Water the plants", category: "House help", days: "5", points: 2, time: "09:30", helper: true },
  { title: "Take out trash and recycling", category: "House help", days: "1,3", points: 3, time: "18:30" },
  { title: "Wipe the table", category: "House help", days: "0,1,2,3,4,5,6", points: 1, time: "18:55", helper: true },
];

export type Reminder = { id: number; title: string; message: string; date: string; time: string; repeat: string; days: string; priority: number; active: number };
export const REMINDER_REPEATS = [
  ["none", "Once"], ["daily", "Every day"], ["weekdays", "Weekdays"], ["weekly", "Certain days each week"], ["monthly", "Monthly"], ["yearly", "Yearly"],
] as const;
