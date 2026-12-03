import { localDate } from "./contracts";

/** Shared initialization for the existing calendar editor; never saves an event. */
export function newEventDraft(selectedDate: string, task = false, hour = 9) {
    const end = new Date(`${selectedDate}T00:00:00`);
    end.setHours(hour + 1);
    return {
      editorKey: crypto.randomUUID(),
      id: "",
      task: String(task),
      title: "",
      description: "",
      note: "",
      startDate: `${selectedDate}T${String(hour).padStart(2, "0")}:00`,
      endDate: `${localDate(end)}T${String(end.getHours()).padStart(2, "0")}:00`,
      reminderTime: "0",
      notifyOwner: "true",
      allDay: "false",
      type: task ? "simple" : "work_visit",
      repeat: "",
      localization: "",
    };
}
