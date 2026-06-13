import { create } from 'zustand'
import type { Task, ClusterNode, MetricsSnapshot, TaskStatus, ExpansionRequest, ExpansionStatus } from '../types'

// Mock data generators
function mockNodes(): ClusterNode[] {
  return Array.from({ length: 5 }, (_, i) => ({
    id: `node-${i + 1}`,
    name: i === 0 ? 'scheduler-main' : `worker-${i}`,
    type: i === 0 ? 'scheduler' as const : 'worker' as const,
    status: Math.random() > 0.1 ? 'online' as const : 'overloaded' as const,
    cpu: 20 + Math.random() * 60,
    memory: 30 + Math.random() * 50,
    tasks: Math.floor(Math.random() * 8),
    uptime: 3600 + Math.floor(Math.random() * 86400),
  }))
}

function mockTasks(nodes: ClusterNode[]): Task[] {
  const names = ['data_sync', 'email_batch', 'report_gen', 'cache_warm', 'log_rotate', 'db_backup', 'index_rebuild', 'health_check']
  return Array.from({ length: 12 }, (_, i) => {
    const status: TaskStatus[] = ['pending', 'running', 'success', 'failed']
    const s = status[Math.floor(Math.random() * 4)]
    const node = nodes[Math.floor(Math.random() * nodes.length)]
    return {
      id: `task-${1000 + i}`,
      name: names[i % names.length],
      status: s,
      node: node.name,
      createdAt: Date.now() - Math.floor(Math.random() * 600000),
      startedAt: s !== 'pending' ? Date.now() - Math.floor(Math.random() * 300000) : undefined,
      completedAt: (s === 'success' || s === 'failed') ? Date.now() - Math.floor(Math.random() * 60000) : undefined,
      retries: s === 'failed' ? Math.floor(Math.random() * 3) : 0,
      maxRetries: 3,
      duration: s === 'success' ? 1000 + Math.floor(Math.random() * 30000) : undefined,
      logs: [`[INFO] Task ${names[i % names.length]} started`, `[INFO] Processing on ${node.name}`],
    }
  })
}

function mockExpansions(): ExpansionRequest[] {
  const statuses: ExpansionStatus[] = ['pending', 'approved', 'completed']
  const reasons = [
    '双十一促销活动，预计任务量增长300%',
    '晚间数据同步窗口，需要扩容处理积压任务',
    '月末报表生成，批量任务需要更多算力'
  ]
  const applicants = ['admin', 'ops', 'dev-team']

  return Array.from({ length: 3 }, (_, i) => {
    const status = statuses[i]
    const progress = status === 'pending' ? 0 : status === 'approved' ? 45 : 100
    return {
      id: `exp-${2001 + i}`,
      applicant: applicants[i],
      reason: reasons[i],
      nodeCount: i + 3,
      expectedTime: Date.now() + 3600000 * (i + 6),
      status,
      progress,
      createdAt: Date.now() - 3600000 * (i + 2),
      approvedAt: status !== 'pending' ? Date.now() - 3600000 * i : undefined,
      completedAt: status === 'completed' ? Date.now() - 1800000 : undefined,
      notes: status === 'pending' ? '' :
             status === 'approved' ? '已批准，请联系运维团队执行' : '扩容完成，新增节点已加入集群',
      currentNodes: 4 + i
    }
  })
}

const initialNodes = mockNodes()
const initialExpansions = mockExpansions()

interface TaskStore {
  tasks: Task[]
  nodes: ClusterNode[]
  metrics: MetricsSnapshot[]
  selectedTask: Task | null
  expansions: ExpansionRequest[]
  selectedExpansion: ExpansionRequest | null
  addTask: (name: string) => void
  retryTask: (id: string) => void
  cancelTask: (id: string) => void
  selectTask: (t: Task | null) => void
  refreshNodes: () => void
  addMetric: () => void
  addExpansion: (params: { applicant: string; reason: string; nodeCount: number; expectedTime: number }) => void
  approveExpansion: (id: string, notes?: string) => void
  rejectExpansion: (id: string, notes?: string) => void
  cancelExpansion: (id: string) => void
  selectExpansion: (e: ExpansionRequest | null) => void
  updateExpansionProgress: () => void
}

export const useTaskStore = create<TaskStore>((set, get) => ({
  tasks: mockTasks(initialNodes),
  nodes: initialNodes,
  expansions: initialExpansions,
  metrics: Array.from({ length: 20 }, (_, i) => ({
    time: Date.now() - (20 - i) * 5000,
    totalTasks: 100 + i * 2,
    runningTasks: 3 + Math.floor(Math.random() * 5),
    successRate: 85 + Math.random() * 14,
    avgLatency: 500 + Math.random() * 2000,
    nodeCount: 5,
  })),
  selectedTask: null,
  selectedExpansion: null,
  addTask: (name) => {
    const task: Task = {
      id: `task-${Date.now()}`,
      name, status: 'pending',
      node: get().nodes[Math.floor(Math.random() * get().nodes.length)].name,
      createdAt: Date.now(), retries: 0, maxRetries: 3, logs: [`[INFO] Task ${name} queued`],
    }
    set({ tasks: [task, ...get().tasks] })
  },
  retryTask: (id) => set({
    tasks: get().tasks.map(t => t.id === id ? { ...t, status: 'pending', retries: t.retries + 1, logs: [...t.logs, '[INFO] Retrying...'] } : t)
  }),
  cancelTask: (id) => set({
    tasks: get().tasks.map(t => t.id === id ? { ...t, status: 'failed' as TaskStatus, logs: [...t.logs, '[WARN] Cancelled by user'] } : t)
  }),
  selectTask: (t) => set({ selectedTask: t }),
  refreshNodes: () => set({ nodes: mockNodes() }),
  addMetric: () => {
    const m: MetricsSnapshot = {
      time: Date.now(),
      totalTasks: get().tasks.length,
      runningTasks: get().tasks.filter(t => t.status === 'running').length,
      successRate: (get().tasks.filter(t => t.status === 'success').length / Math.max(get().tasks.length, 1)) * 100,
      avgLatency: 500 + Math.random() * 2000,
      nodeCount: get().nodes.filter(n => n.status !== 'offline').length,
    }
    set({ metrics: [...get().metrics.slice(-30), m] })
  },
  addExpansion: (params) => {
    const req: ExpansionRequest = {
      id: `exp-${Date.now()}`,
      applicant: params.applicant,
      reason: params.reason,
      nodeCount: params.nodeCount,
      expectedTime: params.expectedTime,
      status: 'pending',
      progress: 0,
      createdAt: Date.now(),
      notes: '',
      currentNodes: get().nodes.length
    }
    set({ expansions: [req, ...get().expansions] })
  },
  approveExpansion: (id, notes = '') => set({
    expansions: get().expansions.map(e => e.id === id ? { ...e, status: 'approved' as ExpansionStatus, notes, approvedAt: Date.now(), progress: 10 } : e)
  }),
  rejectExpansion: (id, notes = '') => set({
    expansions: get().expansions.map(e => e.id === id ? { ...e, status: 'rejected' as ExpansionStatus, notes, progress: 0 } : e)
  }),
  cancelExpansion: (id) => set({
    expansions: get().expansions.map(e => e.id === id ? { ...e, status: 'cancelled' as ExpansionStatus, progress: 0 } : e)
  }),
  selectExpansion: (e) => set({ selectedExpansion: e }),
  updateExpansionProgress: () => set({
    expansions: get().expansions.map(e => {
      if (e.status === 'approved' && e.progress < 100) {
        const newProgress = Math.min(100, e.progress + Math.floor(Math.random() * 10) + 1)
        return {
          ...e,
          progress: newProgress,
          status: newProgress >= 100 ? 'completed' as ExpansionStatus : e.status,
          completedAt: newProgress >= 100 ? Date.now() : e.completedAt,
          notes: newProgress >= 100 ? '扩容完成，新增节点已加入集群' : e.notes
        }
      }
      return e
    })
  }),
}))
