// Ein Raum, wie ihn die Raumliste zeigt. Die Datenbank kennt nur die UUID, der Name
// steht nur hier im Code der Seite (Spezifikation 2, Entscheidungen).
export type Room = {
  id: string;
  name: string;
};

// Die feste Raumliste. Die UUIDs sind von Hand gewählt, damit man sie leicht lesen und
// in curl-Befehlen und Tests eintippen kann. Die Reihenfolge ist die der Raumliste links.
export const rooms: Room[] = [
  { id: '00000000-0000-4000-8000-000000000001', name: 'Allgemein' },
  { id: '00000000-0000-4000-8000-000000000002', name: 'Gaming' },
  { id: '00000000-0000-4000-8000-000000000003', name: 'Musik' },
  { id: '00000000-0000-4000-8000-000000000004', name: 'Arbeit' },
  { id: '00000000-0000-4000-8000-000000000005', name: 'Sport' },
  { id: '00000000-0000-4000-8000-000000000006', name: 'Filme' },
  { id: '00000000-0000-4000-8000-000000000007', name: 'Random' },
  { id: '00000000-0000-4000-8000-000000000008', name: 'Coding' },
];
