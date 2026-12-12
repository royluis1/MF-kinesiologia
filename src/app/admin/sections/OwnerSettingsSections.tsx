import {
  deleteSeasonalCapacityAction,
  deleteWeeklyScheduleAction,
  saveCapacityAction,
  saveCategoryAction,
  saveOpeningTimeAction,
  savePlanAction,
  saveSeasonalCapacityAction,
  saveWeeklyScheduleAction,
} from "@/app/admin/owner-actions";
import { getPrismaClient } from "@/lib/prisma";
import type { AdminSectionSlug } from "@/lib/admin-permissions";
import styles from "../admin.module.css";

type SettingsSection = Extract<
  AdminSectionSlug,
  "horarios" | "cupos" | "categorias" | "planes"
>;

const days = [
  ["LUNES", "Lunes"],
  ["MARTES", "Martes"],
  ["MIERCOLES", "Miércoles"],
  ["JUEVES", "Jueves"],
  ["VIERNES", "Viernes"],
  ["SABADO", "Sábado"],
] as const;

const levels = [
  ["PRINCIPIANTE", "Principiante"],
  ["MEDIO", "Medio avanzado"],
  ["AVANZADO", "Avanzado"],
] as const;

function timeText(value: Date) {
  return `${String(value.getUTCHours()).padStart(2, "0")}:${String(
    value.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

function dateText(value: Date) {
  return value.toISOString().slice(0, 10);
}

function formatArea(area: string) {
  return area === "PILATES" ? "Pilates" : "Kinesiología";
}

function Feedback({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  return (
    <>
      {searchParams.error ? (
        <p className={styles.errorMessage} role="alert">{searchParams.error}</p>
      ) : null}
      {searchParams.ok ? (
        <p className={styles.successMessage} role="status">{searchParams.ok}</p>
      ) : null}
    </>
  );
}

export default async function OwnerSettingsSection({
  section,
  searchParams,
}: {
  section: SettingsSection;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const flash = {
    error: Array.isArray(params.error) ? params.error[0] : params.error,
    ok: Array.isArray(params.ok) ? params.ok[0] : params.ok,
  };
  const prisma = getPrismaClient();

  if (section === "horarios") {
    const [configuration, schedules] = await Promise.all([
      prisma.configuracion.findUnique({ where: { id: 1 } }),
      prisma.horarioSemanal.findMany({
        orderBy: [{ area: "asc" }, { dia: "asc" }, { horaInicio: "asc" }],
      }),
    ]);
    return (
      <section className={styles.stack}>
        <header>
          <p className={styles.eyebrow}>Solo para el dueño</p>
          <h1 className={styles.title}>Horarios semanales</h1>
          <p className={styles.muted}>
            Pilates requiere nivel. Kinesiología usa los horarios por bloques de 30 minutos.
          </p>
        </header>
        <Feedback searchParams={flash} />
        <form action={saveOpeningTimeAction} className={styles.card}>
          <h2>Apertura de la semana siguiente</h2>
          <p className={styles.muted}>
            Se habilita el sábado a esta hora. Dejá vacío para no abrir anticipadamente.
          </p>
          <label className={styles.field}>
            Hora de apertura
            <input
              defaultValue={
                configuration?.horaAperturaSemana
                  ? timeText(configuration.horaAperturaSemana)
                  : ""
              }
              name="horaAperturaSemana"
              type="time"
            />
          </label>
          <button className={styles.primaryButton} type="submit">Guardar apertura</button>
        </form>

        <form action={saveWeeklyScheduleAction} className={styles.card}>
          <h2>Agregar horario</h2>
          <input name="id" type="hidden" value="" />
          <ScheduleFields />
          <button className={styles.primaryButton} type="submit">Agregar horario</button>
        </form>

        <h2>Horarios cargados</h2>
        {schedules.map((schedule) => (
          <article className={styles.card} key={schedule.id}>
            <form action={saveWeeklyScheduleAction} className={styles.stack}>
              <input name="id" type="hidden" value={schedule.id} />
              <ScheduleFields
                area={schedule.area}
                dia={schedule.dia}
                horaInicio={timeText(schedule.horaInicio)}
                horaFin={timeText(schedule.horaFin)}
                nivel={schedule.nivel ?? ""}
              />
              <button className={styles.secondaryButton} type="submit">Guardar cambios</button>
            </form>
            <form action={deleteWeeklyScheduleAction}>
              <input name="id" type="hidden" value={schedule.id} />
              <button className={styles.secondaryButton} type="submit">Eliminar horario</button>
            </form>
          </article>
        ))}
        {!schedules.length ? <p className={styles.muted}>No hay horarios cargados.</p> : null}
      </section>
    );
  }

  if (section === "cupos") {
    const [configuration, ranges] = await Promise.all([
      prisma.configuracion.findUnique({ where: { id: 1 } }),
      prisma.cupoTemporada.findMany({ orderBy: { desde: "asc" } }),
    ]);
    return (
      <section className={styles.stack}>
        <header>
          <p className={styles.eyebrow}>Solo para el dueño</p>
          <h1 className={styles.title}>Cupos y límites</h1>
        </header>
        <Feedback searchParams={flash} />
        <form action={saveCapacityAction} className={styles.card}>
          <h2>Configuración general</h2>
          <div className={styles.formRow}>
            <label className={styles.field}>Cupo de Kinesiología por bloque
              <input defaultValue={configuration?.cupoTotalBloque ?? 10} min="1" name="cupoTotalBloque" required type="number" />
            </label>
            <label className={styles.field}>Camillas
              <input defaultValue={configuration?.camillas ?? 2} min="0" name="camillas" required type="number" />
            </label>
            <label className={styles.field}>Cupo de Pilates por turno
              <input defaultValue={configuration?.cupoPilates ?? 6} min="1" name="cupoPilates" required type="number" />
            </label>
            <label className={styles.field}>Límite para cancelar (horas)
              <input defaultValue={configuration?.horasLimiteCancelacion ?? 8} min="0" name="horasLimiteCancelacion" required type="number" />
            </label>
          </div>
          <button className={styles.primaryButton} type="submit">Guardar cupos</button>
        </form>
        <form action={saveSeasonalCapacityAction} className={styles.card}>
          <h2>Agregar cupo por temporada</h2>
          <div className={styles.formRow}>
            <label className={styles.field}>Desde<input name="desde" required type="date" /></label>
            <label className={styles.field}>Hasta<input name="hasta" required type="date" /></label>
            <label className={styles.field}>Cupo por bloque
              <input min="1" name="cupoTotalBloque" required type="number" />
            </label>
          </div>
          <button className={styles.primaryButton} type="submit">Agregar temporada</button>
        </form>
        <section className={styles.card}>
          <h2>Temporadas configuradas</h2>
          {ranges.length ? (
            <ul className={styles.patientResults}>
              {ranges.map((range) => (
                <li className={styles.patientResult} key={range.id}>
                  <strong>{dateText(range.desde)} a {dateText(range.hasta)} · {range.cupoTotalBloque} lugares</strong>
                  <form action={deleteSeasonalCapacityAction}>
                    <input name="id" type="hidden" value={range.id} />
                    <button className={styles.secondaryButton} type="submit">Eliminar</button>
                  </form>
                </li>
              ))}
            </ul>
          ) : <p className={styles.muted}>No hay temporadas especiales.</p>}
        </section>
      </section>
    );
  }

  if (section === "categorias") {
    const categories = await prisma.categoria.findMany({
      orderBy: [{ area: "asc" }, { nombre: "asc" }],
    });
    return (
      <section className={styles.stack}>
        <header>
          <p className={styles.eyebrow}>Solo para el dueño</p>
          <h1 className={styles.title}>Categorías</h1>
          <p className={styles.muted}>La duración se expresa en bloques de 30 minutos.</p>
        </header>
        <Feedback searchParams={flash} />
        {categories.map((category) => (
          <form action={saveCategoryAction} className={styles.card} key={category.id}>
            <h2>{category.nombre} · {formatArea(category.area)}</h2>
            <input name="id" type="hidden" value={category.id} />
            <div className={styles.formRow}>
              <label className={styles.field}>¿Usa camilla?
                <select defaultValue={category.usaCamilla === null ? "" : String(category.usaCamilla)} name="usaCamilla" required>
                  <option value="" disabled>Elegí una opción</option>
                  <option value="true">Sí</option>
                  <option value="false">No</option>
                </select>
              </label>
              <label className={styles.field}>Duración
                <select defaultValue={category.duracionBloques ? String(category.duracionBloques * 30) : ""} name="duracionMinutos" required>
                  <option value="" disabled>Elegí duración</option>
                  <option value="30">30 minutos</option>
                  <option value="60">60 minutos</option>
                </select>
              </label>
            </div>
            <button className={styles.primaryButton} type="submit">Guardar categoría</button>
          </form>
        ))}
      </section>
    );
  }

  const plans = await prisma.planPack.findMany({
    orderBy: [{ area: "asc" }, { nombre: "asc" }],
  });
  return (
    <section className={styles.stack}>
      <header>
        <p className={styles.eyebrow}>Solo para el dueño</p>
        <h1 className={styles.title}>Planes mensuales</h1>
        <p className={styles.muted}>
          “Clases por mes” es el total de clases del pack, que vence a los 30 días de la compra.
        </p>
      </header>
      <Feedback searchParams={flash} />
      <PlanForm />
      {plans.map((plan) => (
        <PlanForm
          key={plan.id}
          id={plan.id}
          nombre={plan.nombre}
          area={plan.area}
          clasesTotales={plan.clasesTotales}
          clasesPorSemana={plan.clasesPorSemana}
        />
      ))}
    </section>
  );
}

function ScheduleFields({
  area = "KINESIOLOGIA",
  dia = "LUNES",
  horaInicio = "09:00",
  horaFin = "10:00",
  nivel = "",
}: {
  area?: string;
  dia?: string;
  horaInicio?: string;
  horaFin?: string;
  nivel?: string;
}) {
  return (
    <div className={styles.formRow}>
      <label className={styles.field}>Área
        <select defaultValue={area} name="area">
          <option value="KINESIOLOGIA">Kinesiología</option>
          <option value="PILATES">Pilates</option>
        </select>
      </label>
      <label className={styles.field}>Día
        <select defaultValue={dia} name="dia">
          {days.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className={styles.field}>Desde<input defaultValue={horaInicio} name="horaInicio" required type="time" /></label>
      <label className={styles.field}>Hasta<input defaultValue={horaFin} name="horaFin" required type="time" /></label>
      <label className={styles.field}>Nivel (Pilates)
        <select defaultValue={nivel} name="nivel">
          <option value="">No corresponde</option>
          {levels.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
    </div>
  );
}

function PlanForm({
  id = "",
  nombre = "",
  area = "KINESIOLOGIA",
  clasesTotales = 8,
  clasesPorSemana = 2,
}: {
  id?: string;
  nombre?: string;
  area?: string;
  clasesTotales?: number;
  clasesPorSemana?: number;
}) {
  return (
    <form action={savePlanAction} className={styles.card}>
      <h2>{id ? `Editar plan: ${nombre}` : "Crear plan"}</h2>
      <input name="id" type="hidden" value={id} />
      <div className={styles.formRow}>
        <label className={styles.field}>Nombre<input defaultValue={nombre} maxLength={120} name="nombre" required /></label>
        <label className={styles.field}>Área
          <select defaultValue={area} name="area">
            <option value="KINESIOLOGIA">Kinesiología</option>
            <option value="PILATES">Pilates</option>
          </select>
        </label>
        <label className={styles.field}>Clases por mes<input defaultValue={clasesTotales} min="1" name="clasesTotales" required type="number" /></label>
        <label className={styles.field}>Clases por semana<input defaultValue={clasesPorSemana} min="1" name="clasesPorSemana" required type="number" /></label>
      </div>
      <button className={styles.primaryButton} type="submit">{id ? "Guardar plan" : "Crear plan"}</button>
    </form>
  );
}
