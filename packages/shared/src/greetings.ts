/** Narodeniny / meniny v kalendári: len krstné meno, druh a družstvo (bez veku). */
export interface GreetingInput {
  date: string; // YYYY-MM-DD
  kind: 'BIRTHDAY' | 'NAMEDAY';
  firstName: string;
  teamName: string | null;
}

/** Jedna osoba v danom dni — rovnaké meno a druh sa zlúčia, družstvá sa zoznamujú („Adam · U13 A, U8, MUŽI“). */
export interface GreetingPerson {
  kind: 'BIRTHDAY' | 'NAMEDAY';
  firstName: string;
  teams: string[];
}

export interface GreetingDay {
  date: string;
  people: GreetingPerson[];
}

/**
 * Zoskupí narodeniny a meniny po dňoch (vzostupne podľa dátumu); v rámci dňa zlúči rovnaké meno + druh
 * a odstráni opakované družstvo.
 */
export function groupGreetingsByDay(greetings: GreetingInput[]): GreetingDay[] {
  const days = new Map<string, Map<string, GreetingPerson>>();
  for (const g of greetings) {
    const day = days.get(g.date) ?? new Map<string, GreetingPerson>();
    const key = `${g.kind}|${g.firstName.toLowerCase()}`;
    const person = day.get(key) ?? { kind: g.kind, firstName: g.firstName, teams: [] };
    if (g.teamName && !person.teams.includes(g.teamName)) person.teams.push(g.teamName);
    day.set(key, person);
    days.set(g.date, day);
  }
  return [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, people]) => ({ date, people: [...people.values()] }));
}

/** Dnešný dátum (YYYY-MM-DD) v pásme Bratislavy — na zvýraznenie dnešnej karty. */
export function todayIsoBratislava(now: Date = new Date()): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bratislava', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return p; // en-CA = YYYY-MM-DD
}
