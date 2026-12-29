"use client";

import { useId, useState } from "react";
import { ChevronDown, ChevronUp, ListChecks } from "lucide-react";
import type { Context } from "../core/context";
import { t } from "../i18n";
import { TaskRow } from "../projects/TaskRow";
import { HomeAdd, HomeCard } from "./HomeCard";

const LIMIT = 3;

export function HomeTasks({ ctx }: { ctx: Context }) {
  const [expanded, expand] = useState(false);
  const id = useId();
  const tasks = ctx.tasks.filter((task) => task.status === "In progress");
  const canAdd = ctx.projects.some((p) => !p.archived);
  const Icon = expanded ? ChevronUp : ChevronDown;
  return (
    <HomeCard icon={ListChecks} title={t("Задачи в ход")}>
      <div id={id}>
        {(expanded ? tasks : tasks.slice(0, LIMIT)).map((task) => (
          <TaskRow key={task.project + ":" + task.id} t={task} ctx={ctx} showProject />
        ))}
      </div>
      {tasks.length > LIMIT && (
        <button
          type="button"
          className="home-card-add"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => expand(!expanded)}
        >
          <Icon size={18} aria-hidden="true" />
          {t(expanded ? "Виж по-малко" : "Виж повече")}
        </button>
      )}
      <HomeAdd
        click={() => (canAdd ? ctx.addTask(undefined, { status: "In progress" }) : ctx.addProject())}
      >
        {t(canAdd ? "Върху какво работиш сега?" : "Създай проект, за да добавиш задачи.")}
      </HomeAdd>
    </HomeCard>
  );
}
