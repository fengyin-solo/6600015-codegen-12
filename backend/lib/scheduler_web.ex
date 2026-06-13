defmodule SchedulerWeb.Endpoint do
  use Phoenix.Endpoint, otp_app: :scheduler

  plug Plug.Static, at: "/", from: :scheduler, gzip: false
  plug Plug.Parsers, parsers: [:json], pass: [], json_decoder: Jason
  plug SchedulerWeb.Router
end

defmodule SchedulerWeb.Router do
  use Phoenix.Router
  import Phoenix.Controller

  pipeline :api do
    plug :accepts, ["json"]
  end

  scope "/api", SchedulerWeb do
    pipe_through :api
    get "/tasks", TaskController, :index
    post "/tasks", TaskController, :create
    post "/tasks/:id/retry", TaskController, :retry
    post "/tasks/:id/cancel", TaskController, :cancel
    get "/stats", TaskController, :stats
    get "/nodes", TaskController, :nodes
    get "/expansions", ExpansionController, :index
    post "/expansions", ExpansionController, :create
    post "/expansions/:id/approve", ExpansionController, :approve
    post "/expansions/:id/reject", ExpansionController, :reject
    post "/expansions/:id/cancel", ExpansionController, :cancel
  end
end

defmodule SchedulerWeb.TaskController do
  use Phoenix.Controller, formats: [:json]

  def index(conn, _params) do
    tasks = Scheduler.TaskManager.list_tasks()
    json(conn, %{tasks: Enum.map(tasks, &Map.from_struct/1)})
  end

  def create(conn, %{"name" => name}) do
    task = Scheduler.TaskManager.add_task(name)
    json(conn, %{task: Map.from_struct(task)})
  end

  def retry(conn, %{"id" => id}) do
    Scheduler.TaskManager.retry_task(id)
    json(conn, %{status: "ok"})
  end

  def cancel(conn, %{"id" => id}) do
    Scheduler.TaskManager.cancel_task(id)
    json(conn, %{status: "ok"})
  end

  def stats(conn, _params) do
    json(conn, Scheduler.TaskManager.get_stats())
  end

  def nodes(conn, _params) do
    nodes = for i <- 1..5 do
      %{
        id: "node-#{i}",
        name: if(i == 1, do: "scheduler-main", else: "worker-#{i - 1}"),
        type: if(i == 1, do: "scheduler", else: "worker"),
        status: if(:rand.uniform() > 0.1, do: "online", else: "overloaded"),
        cpu: 20 + :rand.uniform() * 60,
        memory: 30 + :rand.uniform() * 50,
        tasks: :rand.uniform(8),
        uptime: 3600 + :rand.uniform(86400)
      }
    end
    json(conn, %{nodes: nodes})
  end
end

defmodule SchedulerWeb.ExpansionController do
  use Phoenix.Controller, formats: [:json]

  defp to_map(nil), do: nil
  defp to_map(%DateTime{} = dt), do: DateTime.to_unix(dt)
  defp to_map(%_{} = struct) do
    struct
    |> Map.from_struct()
    |> Map.new(fn {k, v} -> {k, to_map(v)} end)
  end
  defp to_map(v), do: v

  def index(conn, _params) do
    requests = Scheduler.ExpansionManager.list_requests()
    json(conn, %{requests: Enum.map(requests, &to_map/1)})
  end

  def create(conn, params) do
    request = Scheduler.ExpansionManager.create_request(params)
    json(conn, %{request: to_map(request)})
  end

  def approve(conn, %{"id" => id} = params) do
    notes = Map.get(params, "notes", "")
    Scheduler.ExpansionManager.approve_request(id, notes)
    json(conn, %{status: "ok"})
  end

  def reject(conn, %{"id" => id} = params) do
    notes = Map.get(params, "notes", "")
    Scheduler.ExpansionManager.reject_request(id, notes)
    json(conn, %{status: "ok"})
  end

  def cancel(conn, %{"id" => id}) do
    Scheduler.ExpansionManager.cancel_request(id)
    json(conn, %{status: "ok"})
  end
end

defmodule SchedulerWeb.ErrorJSON do
  def render(template, _assigns) do
    %{errors: %{detail: Phoenix.Controller.status_message_from_template(template)}}
  end
end
