defmodule Scheduler.ExpansionManager do
  use GenServer

  defmodule ExpansionRequest do
    defstruct [
      :id, :applicant, :reason, :node_count, :expected_time,
      :status, :progress, :created_at, :approved_at, :completed_at,
      :notes, :current_nodes
    ]
  end

  def start_link(_opts) do
    GenServer.start_link(__MODULE__, %{}, name: __MODULE__)
  end

  def list_requests, do: GenServer.call(__MODULE__, :list_requests)
  def create_request(params), do: GenServer.call(__MODULE__, {:create, params})
  def approve_request(id, notes \\ ""), do: GenServer.call(__MODULE__, {:approve, id, notes})
  def reject_request(id, notes \\ ""), do: GenServer.call(__MODULE__, {:reject, id, notes})
  def cancel_request(id), do: GenServer.call(__MODULE__, {:cancel, id})

  @impl true
  def init(_) do
    requests = for i <- 1..3 do
      status = Enum.at(~w[pending approved completed]a, i - 1)
      progress = case status do
        :pending -> 0
        :approved -> 45
        :completed -> 100
      end
      %ExpansionRequest{
        id: "exp-#{2000 + i}",
        applicant: Enum.at(~w[admin ops dev-team], i - 1),
        reason: Enum.at([
          "双十一促销活动，预计任务量增长300%",
          "晚间数据同步窗口，需要扩容处理积压任务",
          "月末报表生成，批量任务需要更多算力"
        ], i - 1),
        node_count: i + 2,
        expected_time: DateTime.utc_now() |> DateTime.add(3600 * (i + 6), :second),
        status: status,
        progress: progress,
        created_at: DateTime.utc_now() |> DateTime.add(-3600 * (i + 2), :second),
        approved_at: if status != :pending, do: DateTime.utc_now() |> DateTime.add(-3600 * i, :second),
        completed_at: if status == :completed, do: DateTime.utc_now() |> DateTime.add(-1800, :second),
        notes: case status do
          :pending -> ""
          :approved -> "已批准，请联系运维团队执行"
          :completed -> "扩容完成，新增节点已加入集群"
        end,
        current_nodes: 4 + i
      }
    end
    {:ok, %{requests: requests, counter: 2004}}
  end

  @impl true
  def handle_call(:list_requests, _from, state) do
    sorted = Enum.sort_by(state.requests, & &1.created_at, {:desc, DateTime})
    {:reply, sorted, state}
  end

  @impl true
  def handle_call({:create, params}, _from, state) do
    counter = state.counter + 1
    request = %ExpansionRequest{
      id: "exp-#{counter}",
      applicant: Map.get(params, "applicant", "unknown"),
      reason: Map.get(params, "reason", ""),
      node_count: Map.get(params, "node_count", 1),
      expected_time: case Map.get(params, "expected_time") do
        nil -> DateTime.utc_now() |> DateTime.add(7200, :second)
        ts when is_integer(ts) -> DateTime.from_unix!(ts)
        ts -> case DateTime.from_iso8601(ts) do
          {:ok, dt, _} -> dt
          _ -> DateTime.utc_now() |> DateTime.add(7200, :second)
        end
      end,
      status: :pending,
      progress: 0,
      created_at: DateTime.utc_now(),
      approved_at: nil,
      completed_at: nil,
      notes: "",
      current_nodes: 5
    }
    {:reply, request, %{state | requests: [request | state.requests], counter: counter}}
  end

  @impl true
  def handle_call({:approve, id, notes}, _from, state) do
    requests = Enum.map(state.requests, fn
      %{id: ^id, status: :pending} = r ->
        %{r | status: :approved, notes: notes, approved_at: DateTime.utc_now(), progress: 10}
      r -> r
    end)
    {:reply, :ok, %{state | requests: requests}}
  end

  @impl true
  def handle_call({:reject, id, notes}, _from, state) do
    requests = Enum.map(state.requests, fn
      %{id: ^id} = r ->
        %{r | status: :rejected, notes: notes, progress: 0}
      r -> r
    end)
    {:reply, :ok, %{state | requests: requests}}
  end

  @impl true
  def handle_call({:cancel, id}, _from, state) do
    requests = Enum.map(state.requests, fn
      %{id: ^id} = r ->
        %{r | status: :cancelled, progress: 0}
      r -> r
    end)
    {:reply, :ok, %{state | requests: requests}}
  end
end
