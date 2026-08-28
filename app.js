const express = require("express");
const { tasks: seedTasks } = require("./task.json");

const app = express();
const priorityValues = ["low", "medium", "high"];
const sortableFields = [
  "id",
  "title",
  "description",
  "completed",
  "priority",
];
const priorityRank = { low: 1, medium: 2, high: 3 };

// The assignment requires in-memory storage. The JSON file is only used to
// seed the application when the process starts.
const tasks = seedTasks.map((task) => ({
  ...task,
  priority: priorityValues.includes(task.priority) ? task.priority : "medium",
}));
let nextTaskId =
  tasks.reduce((maxId, task) => Math.max(maxId, task.id), 0) + 1;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

function parseTaskId(rawId) {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }

  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validateTask(body, defaultPriority = "medium") {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object" };
  }

  if (typeof body.title !== "string" || body.title.trim() === "") {
    return { error: "Title is required and must be a non-empty string" };
  }

  if (
    typeof body.description !== "string" ||
    body.description.trim() === ""
  ) {
    return {
      error: "Description is required and must be a non-empty string",
    };
  }

  if (typeof body.completed !== "boolean") {
    return { error: "Completed is required and must be a boolean" };
  }

  const priority = Object.prototype.hasOwnProperty.call(body, "priority")
    ? body.priority
    : defaultPriority;
  if (!priorityValues.includes(priority)) {
    return { error: "Priority must be one of: low, medium, high" };
  }

  return {
    value: {
      title: body.title.trim(),
      description: body.description.trim(),
      completed: body.completed,
      priority,
    },
  };
}

function compareTasks(left, right, field) {
  if (field === "priority") {
    return priorityRank[left.priority] - priorityRank[right.priority];
  }

  if (field === "completed") {
    return Number(left.completed) - Number(right.completed);
  }

  if (typeof left[field] === "string") {
    return left[field].localeCompare(right[field], undefined, {
      sensitivity: "base",
    });
  }

  return left[field] - right[field];
}

app.get("/tasks", (req, res) => {
  const { completed, priority, sortBy, order = "asc" } = req.query;

  if (completed !== undefined && !["true", "false"].includes(completed)) {
    return res
      .status(400)
      .json({ error: "Completed filter must be true or false" });
  }

  if (priority !== undefined && !priorityValues.includes(priority)) {
    return res
      .status(400)
      .json({ error: "Priority filter must be one of: low, medium, high" });
  }

  if (sortBy !== undefined && !sortableFields.includes(sortBy)) {
    return res.status(400).json({
      error: `sortBy must be one of: ${sortableFields.join(", ")}`,
    });
  }

  if (!["asc", "desc"].includes(order)) {
    return res.status(400).json({ error: "Order must be asc or desc" });
  }

  let result = [...tasks];

  if (completed !== undefined) {
    const completedValue = completed === "true";
    result = result.filter((task) => task.completed === completedValue);
  }

  if (priority !== undefined) {
    result = result.filter((task) => task.priority === priority);
  }

  const sortField = sortBy ?? (req.query.order !== undefined ? "id" : null);
  if (sortField) {
    const direction = order === "desc" ? -1 : 1;
    result.sort(
      (left, right) => compareTasks(left, right, sortField) * direction,
    );
  }

  return res.status(200).json(result);
});

app.get("/tasks/:id", (req, res) => {
  const id = parseTaskId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Task id must be a positive integer" });
  }

  const task = tasks.find((item) => item.id === id);
  if (!task) {
    return res.status(404).json({ error: "Task not found" });
  }

  return res.status(200).json(task);
});

app.post("/tasks", (req, res) => {
  const validation = validateTask(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  const newTask = { id: nextTaskId, ...validation.value };
  nextTaskId += 1;
  tasks.push(newTask);

  return res.status(201).json(newTask);
});

app.put("/tasks/:id", (req, res) => {
  const id = parseTaskId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Task id must be a positive integer" });
  }

  const taskIndex = tasks.findIndex((task) => task.id === id);
  if (taskIndex === -1) {
    return res.status(404).json({ error: "Task not found" });
  }

  const validation = validateTask(req.body, tasks[taskIndex].priority);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  const updatedTask = { id, ...validation.value };
  tasks[taskIndex] = updatedTask;

  return res.status(200).json(updatedTask);
});

app.delete("/tasks/:id", (req, res) => {
  const id = parseTaskId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Task id must be a positive integer" });
  }

  const taskIndex = tasks.findIndex((task) => task.id === id);
  if (taskIndex === -1) {
    return res.status(404).json({ error: "Task not found" });
  }

  const [deletedTask] = tasks.splice(taskIndex, 1);
  return res.status(200).json({
    message: "Task deleted successfully",
    task: deletedTask,
  });
});

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ error: "Request body contains invalid JSON" });
  }

  console.error(error);
  return res.status(500).json({ error: "Internal server error" });
});

if (require.main === module) {
  const configuredPort = Number.parseInt(process.env.PORT, 10);
  const port =
    Number.isInteger(configuredPort) && configuredPort > 0
      ? configuredPort
      : 3000;

  app.listen(port, () => {
    console.log(`Server is listening on ${port}`);
  });
}

module.exports = app;
