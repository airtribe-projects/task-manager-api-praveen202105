const tap = require("tap");
const supertest = require("supertest");
const app = require("../app");

const server = supertest(app);

tap.test("extended Task Manager API behavior", async (t) => {
  const initialResponse = await server.get("/tasks");
  t.equal(initialResponse.status, 200);
  t.ok(initialResponse.body.length > 0);
  t.ok(initialResponse.body.every((task) => task.priority === "medium"));

  const highPriorityResponse = await server.post("/tasks").send({
    title: "  Fix production bug  ",
    description: "  Resolve the checkout failure  ",
    completed: false,
    priority: "high",
  });
  t.equal(highPriorityResponse.status, 201);
  t.match(highPriorityResponse.body, {
    title: "Fix production bug",
    description: "Resolve the checkout failure",
    completed: false,
    priority: "high",
  });
  t.type(highPriorityResponse.body.id, "number");

  const defaultPriorityResponse = await server.post("/tasks").send({
    title: "Write release notes",
    description: "Summarize the release changes",
    completed: true,
  });
  t.equal(defaultPriorityResponse.status, 201);
  t.equal(defaultPriorityResponse.body.priority, "medium");
  t.ok(defaultPriorityResponse.body.id > highPriorityResponse.body.id);

  const invalidBodies = [
    { description: "Missing title", completed: false },
    { title: "   ", description: "Blank title", completed: false },
    { title: "Task", description: "   ", completed: false },
    { title: "Task", description: "Wrong boolean", completed: "false" },
    {
      title: "Task",
      description: "Unsupported priority",
      completed: false,
      priority: "urgent",
    },
    {
      title: "Task",
      description: "Null priority",
      completed: false,
      priority: null,
    },
  ];

  for (const body of invalidBodies) {
    const response = await server.post("/tasks").send(body);
    t.equal(response.status, 400);
    t.type(response.body.error, "string");
  }

  const invalidJsonResponse = await server
    .post("/tasks")
    .set("Content-Type", "application/json")
    .send('{"title":');
  t.equal(invalidJsonResponse.status, 400);
  t.equal(invalidJsonResponse.body.error, "Request body contains invalid JSON");

  const filteredResponse = await server.get(
    "/tasks?completed=false&priority=high",
  );
  t.equal(filteredResponse.status, 200);
  t.ok(
    filteredResponse.body.some(
      (task) => task.id === highPriorityResponse.body.id,
    ),
  );
  t.ok(
    filteredResponse.body.every(
      (task) => task.completed === false && task.priority === "high",
    ),
  );

  const prioritySortResponse = await server.get(
    "/tasks?sortBy=priority&order=desc",
  );
  t.equal(prioritySortResponse.status, 200);
  t.equal(prioritySortResponse.body[0].priority, "high");

  const titleSortResponse = await server.get("/tasks?sortBy=title&order=asc");
  const titles = titleSortResponse.body.map((task) => task.title);
  const sortedTitles = [...titles].sort((left, right) =>
    left.localeCompare(right, undefined, { sensitivity: "base" }),
  );
  t.same(titles, sortedTitles);

  const insertionOrderResponse = await server.get("/tasks");
  const insertionOrderIds = insertionOrderResponse.body.map((task) => task.id);
  const expectedInsertionOrder = [...insertionOrderIds].sort(
    (left, right) => left - right,
  );
  t.same(insertionOrderIds, expectedInsertionOrder);

  const invalidQueries = [
    "/tasks?completed=yes",
    "/tasks?priority=urgent",
    "/tasks?sortBy=createdAt",
    "/tasks?order=sideways",
  ];

  for (const path of invalidQueries) {
    const response = await server.get(path);
    t.equal(response.status, 400);
    t.type(response.body.error, "string");
  }

  const malformedIdResponse = await server.get("/tasks/not-a-number");
  t.equal(malformedIdResponse.status, 400);
  t.type(malformedIdResponse.body.error, "string");

  const missingIdResponse = await server.get("/tasks/99999");
  t.equal(missingIdResponse.status, 404);
  t.equal(missingIdResponse.body.error, "Task not found");

  const updateResponse = await server
    .put(`/tasks/${highPriorityResponse.body.id}`)
    .send({
      title: "Fix checkout bug",
      description: "The checkout failure has been resolved",
      completed: true,
    });
  t.equal(updateResponse.status, 200);
  t.match(updateResponse.body, {
    id: highPriorityResponse.body.id,
    title: "Fix checkout bug",
    completed: true,
    priority: "high",
  });

  const invalidUpdateResponse = await server
    .put(`/tasks/${highPriorityResponse.body.id}`)
    .send({ title: "Incomplete replacement", completed: true });
  t.equal(invalidUpdateResponse.status, 400);

  const unchangedTaskResponse = await server.get(
    `/tasks/${highPriorityResponse.body.id}`,
  );
  t.equal(unchangedTaskResponse.body.title, "Fix checkout bug");

  const deleteResponse = await server.delete(
    `/tasks/${highPriorityResponse.body.id}`,
  );
  t.equal(deleteResponse.status, 200);
  t.equal(deleteResponse.body.message, "Task deleted successfully");
  t.equal(deleteResponse.body.task.id, highPriorityResponse.body.id);

  const repeatedDeleteResponse = await server.delete(
    `/tasks/${highPriorityResponse.body.id}`,
  );
  t.equal(repeatedDeleteResponse.status, 404);

  const afterDeleteCreateResponse = await server.post("/tasks").send({
    title: "Prepare deployment",
    description: "Create the deployment checklist",
    completed: false,
    priority: "low",
  });
  t.equal(afterDeleteCreateResponse.status, 201);
  t.ok(afterDeleteCreateResponse.body.id > defaultPriorityResponse.body.id);

  const unknownRouteResponse = await server.get("/does-not-exist");
  t.equal(unknownRouteResponse.status, 404);
  t.equal(unknownRouteResponse.body.error, "Route not found");
});
