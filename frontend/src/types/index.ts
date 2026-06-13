export type TaskStatus = 'pending' | 'running' | 'success' | 'failed' | 'retry'
export type NodeType = 'scheduler' | 'worker'

export interface Task {
  id: string
  name: string
  status: TaskStatus
  node: string
  createdAt: number
  startedAt?: number
  completedAt?: number
  retries: number
  maxRetries: number
  duration?: number
  logs: string[]
}

export interface ClusterNode {
  id: string
  name: string
  type: NodeType
  status: 'online' | 'offline' | 'overloaded'
  cpu: number
  memory: number
  tasks: number
  uptime: number
}

export interface MetricsSnapshot {
  time: number
  totalTasks: number
  runningTasks: number
  successRate: number
  avgLatency: number
  nodeCount: number
}

export type ExpansionStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed' | 'in_progress'

export interface ExpansionRequest {
  id: string
  applicant: string
  reason: string
  nodeCount: number
  expectedTime: number
  status: ExpansionStatus
  progress: number
  createdAt: number
  approvedAt?: number
  completedAt?: number
  notes: string
  currentNodes: number
}
