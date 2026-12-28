import { Check, ChevronLeft, Ellipsis, Pencil } from "lucide-react";
import { Contours } from "../ui/Contours";

export type Translate = (text: string) => string;

const paths = [
  { name: "Астрономия", next: "Фазите на Луната", tone: "teal", total: 11, done: 8, variant: 1 },
  { name: "Испански език", next: "Първите сто думи", tone: "violet", total: 14, done: 0, variant: 0 },
  { name: "Фотография", next: "Светлина по залез", tone: "orange", total: 7, done: 2, variant: 2 },
  { name: "Готварство", next: "Пет основни соса", tone: "blue", total: 7, done: 0, variant: 3 },
  { name: "Градина на балкона", next: "Билки в саксия", tone: "pink", total: 1, done: 0, variant: 0 },
];
const sum = (key: "total" | "done") => String(paths.reduce((n, path) => n + path[key], 0));

export function LearningPreview({ t }: { t: Translate }) {
  return (
    <div className="pv-learning">
      <div className="pv-head">
        <div>
          <p className="pv-title">{t("Обучение")}</p>
          <p>
            {t("{done} от {total} теми са изкачени")
              .replace("{done}", sum("done"))
              .replace("{total}", sum("total"))}
          </p>
        </div>
        <span className="pv-button">{t("Нова пътека")}</span>
      </div>
      <div className="pv-paths">
        {paths.map(({ name, next, tone, total, done, variant }) => (
          <div key={name} className={"pv-card " + tone} data-started={done > 0}>
            <b>{t(name)}</b>
            <Ellipsis size={14} aria-hidden="true" />
            <p>
              <em>{Math.round((done / total) * 100)}%</em>{" "}
              {t(total === 1 ? "{done} от {total} тема" : "{done} от {total} теми")
                .replace("{done}", String(done))
                .replace("{total}", String(total))}
            </p>
            <div className="pv-next">
              <i>{t(done ? "Продължи" : "Започни")}</i>
              <b>{t(next)}</b>
            </div>
            <Contours variant={variant} total={total} done={done} route />
          </div>
        ))}
        <div className="pv-card pv-new">{t("Нова учебна пътека")}</div>
      </div>
    </div>
  );
}

export function NotePreview({ t }: { t: Translate }) {
  return (
    <div className="pv-note">
      <div className="pv-head">
        <p className="pv-title">
          <ChevronLeft size={15} aria-hidden="true" />
          {t("Фазите на Луната")}
        </p>
        <p className="pv-tags">
          {t("Свързана с")}
          <span className="pv-tag">{t("Лаб за Луната")}</span>
          <span className="pv-tag">{t("Астрономия")}</span>
          <span className="pv-tag">{t("Упражнение, 2 от 3")}</span>
        </p>
      </div>
      <div className="pv-note-body">
        <div className="pv-contents">
          <b>{t("Съдържание")}</b>
          <span>{t("Защо Луната се променя?")}</span>
          <span>{t("Един месец")}</span>
        </div>
        <article className="pv-card">
          <span className="pv-edit">
            <Pencil size={12} aria-hidden="true" />
            {t("Редактирай")}
          </span>
          <p className="pv-subtitle">{t("Защо Луната се променя?")}</p>
          <p>
            {t("Луната не свети сама. Виждаме")} <b>{t("само частта, която Слънцето осветява")}</b>
            {t(", и тя се сменя, докато Луната обикаля Земята.")}
          </p>
          <p className="pv-subtitle">{t("Един месец")}</p>
          <table>
            <thead>
              <tr>
                {[0, 7, 15].map((day) => (
                  <th key={day} scope="col">
                    {t("Ден {n}").replace("{n}", String(day))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{t("Тъмна")}</td>
                <td>{t("Половин")}</td>
                <td>{t("Пълна")}</td>
              </tr>
            </tbody>
          </table>
          <p>
            <b>{t("Осветена отдясно значи, че расте.")}</b> {t("Така е в Северното полукълбо.")}
          </p>
          <p>{t("От едно новолуние до следващото минават около 29,5 дни. Утре ще проверя от балкона.")}</p>
        </article>
      </div>
    </div>
  );
}

const columns = [
  {
    name: "За правене",
    tone: "slate",
    tasks: [
      { name: "Подреди снимките по дни", steps: [0, 4] },
      { name: "Отпечатай календара", steps: [0, 2] },
    ],
  },
  {
    name: "В ход",
    tone: "orange",
    tasks: [{ name: "Снимай Луната всяка вечер", steps: [9, 29] }, { name: "Надпиши осемте фази" }],
  },
  {
    name: "Готови",
    tone: "teal",
    done: true,
    tasks: [
      { name: "Избери място за снимане", steps: [3, 3] },
      { name: "Запиши фазите за месеца", steps: [2, 2] },
    ],
  },
];

export function ProjectPreview({ t }: { t: Translate }) {
  return (
    <div className="pv-project">
      <div className="pv-card pv-summary">
        <p className="pv-title">{t("Календар на Луната")}</p>
        <span className="pv-tag teal">{t("Активен")}</span>
        <p>{t("Стенен календар с мои снимки на Луната, по една за всяка вечер.")}</p>
        <div className="pv-progress">
          <i />
          <b>{t("{done} от {total}").replace("{done}", "2").replace("{total}", "6")}</b>
        </div>
      </div>
      <div className="pv-head">
        <p className="pv-subtitle">{t("Задачи")}</p>
        <span className="pv-button">{t("Нова задача")}</span>
      </div>
      <div className="pv-columns">
        {columns.map(({ name, tone, tasks, done }) => (
          <div key={name} className={"pv-card " + tone}>
            <b className="pv-stage">{t(name)}</b>
            {tasks.map((task) => (
              <div key={task.name} className="pv-task" data-done={done}>
                <i>{done && <Check size={11} strokeWidth={3.5} aria-hidden="true" />}</i>
                <span>
                  <b>{t(task.name)}</b>
                  <small>
                    {task.steps
                      ? t("Чеклист {done} от {total}")
                          .replace("{done}", String(task.steps[0]))
                          .replace("{total}", String(task.steps[1]))
                      : t("От бележката „Фазите на Луната“")}
                  </small>
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="pv-card pv-linked">
        <b>{t("Свързани записи")}</b>
        <p className="pv-tags">
          <span className="pv-tag">{t("Тема: Астрономия")}</span>
          <span className="pv-tag teal">{t("Лаб за Луната")}</span>
          <span className="pv-tag orange">{t("Бележка: Фазите на Луната")}</span>
        </p>
      </div>
    </div>
  );
}
