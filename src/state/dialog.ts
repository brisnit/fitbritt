/** A queue of questions for the web app's dialogs. `action` missing means there's only an OK button. */
export interface Dialog { title: string; message?: string; action?: string; destructive?: boolean; cancel?: string }
interface Waiting extends Dialog { id: number; answer: (yes: boolean) => void }

let queue: readonly Waiting[] = [];
let count = 0;
const listeners = new Set<() => void>();
const change = (next: readonly Waiting[]) => { queue = next; listeners.forEach((l) => l()); };

export const ask = (d: Dialog): Promise<boolean> => new Promise((resolve) => {
  const id = ++count;
  change([...queue, { ...d, id, answer: (yes) => { change(queue.filter((x) => x.id !== id)); resolve(yes); } }]);
});
export const currentDialog = () => queue[0] ?? null;
export const subscribeDialog = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
