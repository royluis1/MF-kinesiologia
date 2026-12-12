export type ClosureNotice = {
  date: string;
  reason: string;
  isExample: boolean;
};

export const closureNotices: ClosureNotice[] = [
  {
    date: "2026-12-15",
    reason: "Día sin actividad (dato de ejemplo)",
    isExample: true,
  },
];
