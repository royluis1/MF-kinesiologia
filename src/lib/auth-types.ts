export type UserRole = "PACIENTE" | "SECRETARIA" | "DUENO";
export type StaffRole = Exclude<UserRole, "PACIENTE">;
